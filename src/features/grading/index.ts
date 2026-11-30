import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/lib/db";
import { assignment, consent, feedback, submission, test, testAttempt, type FeedbackBody } from "@/lib/db/schema";
import { getObject } from "@/lib/storage";
import { describeError, externalAiConfigured } from "@/features/ai/llm";
import { getSttProvider, withDuration, type SpeechMetrics } from "@/features/ai/stt";
import { clampCriterion, overallFromCriteria } from "./bands";
import { finalizeAttemptIfComplete, ieltsParts, speakingPrompt } from "./attempt";
import { gradeSpeaking, gradeWriting, type GradeResult } from "./engine";
import { CONSENT_VERSION } from "@/config/platform";
import { getLang } from "@/features/i18n/lang";

/**
 * ПУБЛИЧНЫЙ ИНТЕРФЕЙС AI-ПРОВЕРКИ. Другие модули вызывают только эти функции.
 * Реализация — в этой папке (владелец: модуль grading).
 *
 * Правило: AI пишет черновик (feedback.status = "draft"), ученик видит оценку
 * только после того, как преподаватель её опубликует (publishFeedback).
 * Для пробных тестов без преподавателя (B2C) AI-оценка публикуется сразу
 * с пометкой «оценочный балл».
 *
 * Провайдер AI — OpenAI по умолчанию (AI_PROVIDER, src/features/ai/provider.ts).
 * Без ключей всё работает в демо-режиме (model "demo").
 */

export { generateLessonPlan } from "./lesson-plan";
export { gradeSpeaking, gradeWriting, type GradeResult, type SpeakingInput, type WritingTaskType } from "./engine";
/** Язык разборов ученика (pref:lang). */
export { getLang } from "@/features/i18n/lang";

/**
 * Запустить работу после ответа (after() из next/server). Вне запроса
 * (скрипт, тест) after() бросает исключение — тогда просто ждём результат.
 */
async function runLater(job: () => Promise<void>) {
  try {
    after(job);
  } catch {
    await job();
  }
}

/**
 * Закон РК о ПД (ст. 16): эссе и голос уходят во внешние AI-сервисы за рубежом
 * только с согласием ученика «cross_border_ai». В демо-режиме (ключей нет)
 * данные никуда не уходят, и согласие не требуется. Что считается «внешним AI» —
 * одна функция externalAiConfigured (любой провайдер: OpenAI, Anthropic, STT).
 */
export async function assertAiConsent(userId: string, needsAudio: boolean) {
  if (!externalAiConfigured(needsAudio ? "audio" : "text")) return;
  const ok = await db.query.consent.findFirst({
    // Только согласие на действующую версию текста и не отозванное.
    where: and(
      eq(consent.userId, userId),
      eq(consent.kind, "cross_border_ai"),
      eq(consent.textVersion, CONSENT_VERSION),
      isNull(consent.revokedAt),
    ),
  });
  if (!ok) throw new Error("Нет согласия ученика на AI-проверку — проверьте работу вручную");
}

/**
 * Распознать аудио ответа. null — провайдер не подключён (демо).
 * Вызывающий обязан сначала вызвать assertAiConsent(userId, true) — или
 * использовать gradeSpeakingAnswer, который делает всё сразу.
 */
export async function transcribe(audioKey: string, durationSec?: number) {
  const stt = getSttProvider();
  if (!stt) return { transcript: null as string | null, metrics: { durationSec } as SpeechMetrics };
  const { data, contentType } = await getObject(audioKey);
  const t = withDuration(await stt.transcribe(new Uint8Array(data), contentType), durationSec);
  return { transcript: t.text, metrics: t.metrics };
}

/**
 * body — то, что увидит ученик (преподаватель может переписать при публикации);
 * aiBody — исходный ответ AI, его больше никто не меняет: по нему считается
 * точность AI против оценок преподавателей (accuracy.ts).
 */
async function saveResult(feedbackId: string, result: GradeResult, status: "draft" | "published") {
  await db
    .update(feedback)
    .set({
      status,
      body: result.body,
      aiBody: result.body,
      lang: result.lang,
      model: result.model,
      error: null,
      ...(status === "published" ? { publishedAt: new Date() } : {}),
    })
    .where(eq(feedback.id, feedbackId));
}

async function saveFailure(feedbackId: string, e: unknown) {
  console.error("[grading] feedback", feedbackId, e);
  await db.update(feedback).set({ status: "failed", error: describeError(e) }).where(eq(feedback.id, feedbackId));
}

/* ── Домашка ─────────────────────────────────────────────────────── */

/** Поставить в очередь AI-черновик для сданной домашки (Writing или Speaking). */
export async function requestSubmissionDraft(submissionId: string): Promise<void> {
  const row = await db
    .select({ sub: submission, kind: assignment.kind, instructions: assignment.instructions })
    .from(submission)
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(eq(submission.id, submissionId))
    .then((r) => r[0]);
  if (!row) throw new Error(`grading: submission ${submissionId} not found`);
  const { sub, kind } = row;
  if (kind !== "writing_task1" && kind !== "writing_task2" && kind !== "speaking") {
    throw new Error(`grading: assignment kind "${kind}" is not AI-gradable`);
  }

  // Разбор пишется на языке ученика (pref:lang).
  const lang = await getLang(sub.studentId);
  const [fb] = await db
    .insert(feedback)
    .values({ schoolId: sub.schoolId, submissionId: sub.id, source: "ai", status: "pending", target: null, lang })
    .returning({ id: feedback.id });

  await runLater(async () => {
    try {
      // В AI уходят только текст задания и ответ ученика.
      const prompt = row.instructions ?? "";
      await assertAiConsent(sub.studentId, kind === "speaking");
      let result: GradeResult;
      if (kind === "speaking") {
        if (!sub.audioKey) throw new Error("Нет аудиозаписи ответа");
        const { transcript, metrics } = await transcribe(sub.audioKey);
        result = await gradeSpeaking({ prompt, transcript, metrics, lang });
      } else {
        if (!sub.text?.trim()) throw new Error("Нет текста работы (файл без текста AI не проверяет)");
        result = await gradeWriting({ task: kind === "writing_task1" ? "task1" : "task2", prompt, text: sub.text, lang });
      }
      await saveResult(fb.id, result, "draft");
      // Уже проверенную преподавателем работу назад в «черновик AI» не откатываем.
      await db
        .update(submission)
        .set({ status: "ai_drafted" })
        .where(and(eq(submission.id, sub.id), eq(submission.status, "submitted")));
    } catch (e) {
      await saveFailure(fb.id, e);
    }
  });
}

/* ── Пробные экзамены ────────────────────────────────────────────── */

/** Оценить Writing/Speaking в завершённой попытке пробного теста. */
export async function requestAttemptGrading(attemptId: string): Promise<void> {
  const attempt = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  if (!attempt) throw new Error(`grading: attempt ${attemptId} not found`);
  const t = await db.query.test.findFirst({ where: eq(test.id, attempt.testId), columns: { content: true } });
  const parts = ieltsParts(t?.content);
  const answers = attempt.answers ?? {};
  const lang = await getLang(attempt.userId);

  type Job = { target: string; run: () => Promise<GradeResult> };
  const jobs: Job[] = [];
  for (const [taskId, task] of parts.writing) {
    const essay = answers[taskId];
    if (typeof essay !== "string" || !essay.trim()) continue;
    jobs.push({ target: `writing.${taskId}`, run: () => gradeWriting({ task: task.kind, prompt: task.prompt, text: essay, lang }) });
  }
  for (const [partId, part] of parts.speaking) {
    const a = answers[partId] as { audioKey?: string; durationSec?: number } | undefined;
    if (!a?.audioKey) continue;
    const audioKey = a.audioKey;
    jobs.push({
      target: `speaking.${partId}`,
      run: async () => {
        const { transcript, metrics } = await transcribe(audioKey, a.durationSec);
        return gradeSpeaking({ prompt: speakingPrompt(part), part: part.part, transcript, metrics, lang });
      },
    });
  }

  if (!jobs.length) {
    if (attempt.status === "submitted") await finalizeAttemptIfComplete(attemptId, { allowEmpty: true });
    return;
  }

  // Повторный вызов не дублирует: пропускаем задания, у которых уже есть живая AI-оценка.
  const existing = await db
    .select({ target: feedback.target })
    .from(feedback)
    .where(
      and(
        eq(feedback.attemptId, attemptId),
        eq(feedback.source, "ai"),
        inArray(feedback.status, ["pending", "draft", "published"]),
      ),
    );
  const done = new Set(existing.map((r) => r.target));
  const todo = jobs.filter((j) => !done.has(j.target));
  if (!todo.length) return;

  const inserted = await db
    .insert(feedback)
    .values(todo.map((j) => ({ attemptId, schoolId: attempt.schoolId, source: "ai" as const, status: "pending" as const, target: j.target, lang })))
    .returning({ id: feedback.id, target: feedback.target });

  // B2C (без школы) — AI-оценка видна сразу как «оценочный балл»; в школе — черновик для преподавателя.
  const status = attempt.schoolId ? "draft" : "published";
  await runLater(async () => {
    await Promise.all(
      todo.map(async (j) => {
        const fb = inserted.find((r) => r.target === j.target)!;
        try {
          await assertAiConsent(attempt.userId, j.target.startsWith("speaking."));
          await saveResult(fb.id, await j.run(), status);
        } catch (e) {
          await saveFailure(fb.id, e);
        }
      }),
    );
    if (status === "published") await finalizeAttemptIfComplete(attemptId);
  });
}

/* ── Публикация преподавателем ───────────────────────────────────── */

/** Итог всегда выводится из критериев (правила округления IELTS), даже если преподаватель правил баллы. */
function normalizeBody(body: FeedbackBody): FeedbackBody {
  const criteria = Object.fromEntries(Object.entries(body.criteria ?? {}).map(([k, v]) => [k, clampCriterion(Number(v))]));
  return { ...body, criteria, overall: Object.keys(criteria).length ? overallFromCriteria(criteria) : body.overall };
}

/**
 * Опубликовать (отредактированную) оценку. Права проверяет вызывающий.
 * aiBody НЕ трогаем: это исходный черновик AI для расчёта точности.
 */
export async function publishFeedback(input: { feedbackId: string; body: FeedbackBody; reviewerId: string }): Promise<void> {
  const [fb] = await db
    .update(feedback)
    .set({ body: normalizeBody(input.body), status: "published", reviewerId: input.reviewerId, publishedAt: new Date(), error: null })
    .where(eq(feedback.id, input.feedbackId))
    .returning({ submissionId: feedback.submissionId, attemptId: feedback.attemptId });
  if (!fb) throw new Error(`grading: feedback ${input.feedbackId} not found`);
  if (fb.submissionId) {
    await db.update(submission).set({ status: "reviewed" }).where(eq(submission.id, fb.submissionId));
  }
  if (fb.attemptId) await finalizeAttemptIfComplete(fb.attemptId);
}

/* ── Разовая проверка Speaking (Telegram, ежедневный вопрос) ─────── */

/**
 * Проверить один голосовой ответ вне домашки и пробника: согласие → распознавание →
 * разбор на языке ученика. Ничего не сохраняет — вызывающий сам решает, куда писать.
 * Бросает ошибку, если нет согласия на передачу в зарубежный AI (закон РК о ПД).
 */
export async function gradeSpeakingAnswer(input: {
  userId: string;
  audioKey: string;
  prompt: string;
  part?: 1 | 2 | 3;
  durationSec?: number;
}): Promise<GradeResult & { transcript: string | null }> {
  await assertAiConsent(input.userId, true);
  const [lang, { transcript, metrics }] = await Promise.all([getLang(input.userId), transcribe(input.audioKey, input.durationSec)]);
  const result = await gradeSpeaking({ prompt: input.prompt, part: input.part, transcript, metrics, lang });
  return { ...result, transcript };
}

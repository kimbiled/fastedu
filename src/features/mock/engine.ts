import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/lib/db";
import { feedback, submission, test, testAttempt } from "@/lib/db/schema";
import type { IeltsContent, SatContent, TestContent } from "@/content/tests/types";
import { requestAttemptGrading } from "@/features/grading";
import {
  clientStage,
  examSection,
  GRACE_SEC,
  isSat,
  isSectioned,
  moduleKeyForRoute,
  satModule,
  sectionsOf,
  stageAnswerKeys,
  stageMinutes,
  stageQuestions,
  stagesFor,
} from "./content";
import {
  ieltsBand,
  ieltsOverall,
  satRoute,
  satSectionScore,
  scoreQuestions,
  sectionedResult,
  speakingBand,
  writingBand,
} from "./scoring";
import type { AttemptState, SpeakingAnswer, StageKey, StageState } from "./types";

/**
 * Движок попытки. Сервер — единственный источник времени: начало и дедлайн
 * каждого этапа хранятся в test_attempt.state, ответы после дедлайна (+GRACE_SEC)
 * отклоняются, просроченный этап закрывается при любом обращении к попытке.
 */

export type AttemptRow = typeof testAttempt.$inferSelect;
export type TestRowT = typeof test.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export class MockError extends Error {}

export const getTest = (id: string) => db.query.test.findFirst({ where: eq(test.id, id) });

export function readState(row: AttemptRow): AttemptState {
  const s = row.state as Partial<AttemptState>;
  return { v: 1, stages: s.stages ?? [], current: s.current ?? 0, ...s } as AttemptState;
}

/* ── Создание ───────────────────────────────────────────────────── */

export async function createAttempt(opts: {
  test: TestRowT;
  userId: string;
  schoolId: string | null;
  sections: string[];
  assignmentId?: string;
  /**
   * Платный тест без плана школы: списать пробник (test_credit) в той же транзакции,
   * что и создание попытки. Возвращает id кредита или null — тогда попытка не создаётся.
   * Возврат к уже начатой попытке по домашке кредит не списывает.
   */
  chargeCredit?: (tx: Tx) => Promise<string | null>;
}) {
  const all = sectionsOf(opts.test.content);
  const sections = all.filter((s) => opts.sections.includes(s));
  if (!sections.length) throw new MockError("Не выбран раздел");
  const state: AttemptState = { v: 1, stages: stagesFor(opts.test.content, sections), current: 0 };
  const values = { testId: opts.test.id, userId: opts.userId, schoolId: opts.schoolId, sections, state, answers: {} };
  const charge = async (tx: Tx) => {
    if (!opts.chargeCredit) return;
    const creditId = await opts.chargeCredit(tx);
    if (!creditId) throw new MockError(NO_CREDIT);
    state.creditId = creditId;
  };
  const assignmentId = opts.assignmentId;
  if (!assignmentId) {
    return db.transaction(async (tx) => {
      await charge(tx);
      const [row] = await tx.insert(testAttempt).values(values).returning({ id: testAttempt.id });
      return row.id;
    });
  }
  // Домашка-тест: одна попытка на (задание, ученик). Повторный старт возвращает уже
  // существующую — иначе «пробные» попытки раскрывали бы ответы до настоящей.
  state.assignmentId = assignmentId;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`attempt:${opts.userId}:${assignmentId}`}))`);
    const [prev] = await tx
      .select({ id: testAttempt.id })
      .from(testAttempt)
      .where(and(eq(testAttempt.userId, opts.userId), sql`${testAttempt.state}->>'assignmentId' = ${assignmentId}`))
      .orderBy(asc(testAttempt.startedAt))
      .limit(1);
    if (prev) return prev.id;
    await charge(tx);
    const [row] = await tx.insert(testAttempt).values(values).returning({ id: testAttempt.id });
    return row.id;
  });
}

/** Текст ошибки, когда пробник не найден (по нему actions.ts решает, куда вернуть ученика). */
export const NO_CREDIT = "Нет доступного пробника для этого теста";

/* ── Закрытие этапа и подсчёт ──────────────────────────────────── */

function computeResults(content: TestContent, state: AttemptState, answers: Record<string, unknown>) {
  const results = { ...(state.results ?? {}) };
  if (isSectioned(content)) {
    for (const st of state.stages) {
      if (!st.endedAt) continue;
      results[st.key] = sectionedResult(examSection(content, st.key), answers);
    }
  } else if (isSat(content)) {
    for (const sec of ["rw", "math"] as const) {
      const m1 = state.stages.find((s) => s.key === `${sec}.m1`);
      const m2 = state.stages.find((s) => s.key === `${sec}.m2`);
      if (!m1?.endedAt) continue;
      const r1 = scoreQuestions(satModule(content, m1).questions, answers);
      const route = satRoute(r1.correct, r1.total, content[sec].hardThreshold);
      results[sec] = { correct: r1.correct, total: r1.total, route, m1: r1 };
      if (m2?.endedAt && m2.module) {
        const r2 = scoreQuestions(satModule(content, m2).questions, answers);
        results[sec] = {
          correct: r1.correct + r2.correct,
          total: r1.total + r2.total,
          route,
          m1: r1,
          m2: r2,
          scaled: satSectionScore(route, r1, r2),
        };
      }
    }
  } else {
    for (const sec of ["listening", "reading"] as const) {
      const st = state.stages.find((s) => s.key === sec);
      if (!st?.endedAt) continue;
      const r = scoreQuestions(stageQuestions(content, st), answers);
      const b = ieltsBand(sec, content.exam, r.correct, r.total);
      results[sec] = { ...r, ...b };
    }
  }
  return results;
}

function scoresFrom(
  content: TestContent,
  results: AttemptState["results"],
  prev?: Record<string, number> | null,
  stages: StageState[] = [],
) {
  const scores: Record<string, number> = { ...(prev ?? {}) };
  if (isSectioned(content)) {
    // Сырые баллы раздела (NUET — без пересчёта в 0–120: таблица не публикуется)
    for (const st of stages) {
      const r = results?.[st.key];
      if (r) scores[st.key] = r.correct;
    }
    if (stages.length > 1 && stages.every((st) => results?.[st.key]))
      scores.total = Math.round(stages.reduce((n, st) => n + (results?.[st.key]?.correct ?? 0), 0) * 100) / 100;
  } else if (isSat(content)) {
    if (results?.rw?.scaled) scores.rw = results.rw.scaled;
    if (results?.math?.scaled) scores.math = results.math.scaled;
    if (scores.rw && scores.math) scores.total = scores.rw + scores.math;
  } else {
    if (results?.listening?.band !== undefined) scores.listening = results.listening.band;
    if (results?.reading?.band !== undefined) scores.reading = results.reading.band;
    const o = ieltsOverall(scores);
    if (o !== null) scores.overall = o;
  }
  return scores;
}

/** Закрывает текущий этап (внутри транзакции с блокировкой строки). */
function closeCurrent(row: AttemptRow, content: TestContent, state: AttemptState, now: Date, timedOut: boolean) {
  const st = state.stages[state.current];
  if (!st) return;
  st.endedAt = now.toISOString();
  if (!st.startedAt) st.startedAt = st.endedAt;
  if (timedOut) st.timedOut = true;
  const answers = row.answers as Record<string, unknown>;

  // SAT: после модуля 1 выбираем лёгкий или сложный модуль 2
  if (isSat(content) && st.key.endsWith(".m1")) {
    const sec = st.key.split(".")[0] as "rw" | "math";
    const r1 = scoreQuestions(content[sec].module1.questions, answers);
    const next = state.stages.find((s) => s.key === `${sec}.m2`);
    if (next) next.module = moduleKeyForRoute(satRoute(r1.correct, r1.total, content[sec].hardThreshold));
  }
  state.current += 1;
  state.results = computeResults(content, state, answers);
}

const isDone = (s: AttemptState) => s.current >= s.stages.length;

async function lockAttempt(tx: Tx, id: string) {
  const [row] = await tx.select().from(testAttempt).where(eq(testAttempt.id, id)).for("update");
  return row;
}

/** Применяет изменения и, если всё сдано, завершает попытку. Возвращает true при завершении. */
async function persist(tx: Tx, row: AttemptRow, content: TestContent, state: AttemptState, now: Date) {
  const done = isDone(state);
  await tx
    .update(testAttempt)
    .set({
      state,
      scores: scoresFrom(content, state.results, row.scores, state.stages),
      ...(done ? { status: "submitted" as const, submittedAt: now } : {}),
    })
    .where(eq(testAttempt.id, row.id));
  return done && row.status === "in_progress";
}

/** Побочные эффекты сдачи: домашка и AI-проверка. Никогда не ломают сдачу. */
async function afterSubmit(row: AttemptRow, state: AttemptState) {
  if (state.assignmentId && row.schoolId) {
    try {
      await db
        .insert(submission)
        .values({
          assignmentId: state.assignmentId,
          studentId: row.userId,
          schoolId: row.schoolId,
          attemptId: row.id,
          status: "submitted",
        })
        .onConflictDoUpdate({
          target: [submission.assignmentId, submission.studentId],
          set: { attemptId: row.id, status: "submitted", submittedAt: new Date() },
        });
    } catch (e) {
      console.error("[mock] submission upsert failed", e);
    }
  }
  if (row.sections.some((s) => s === "writing" || s === "speaking")) {
    after(async () => {
      try {
        await requestAttemptGrading(row.id);
      } catch (e) {
        console.warn("[mock] requestAttemptGrading:", e instanceof Error ? e.message : e);
      }
    });
  }
}

/**
 * Закрывает просроченный этап (дедлайн + GRACE_SEC прошли). Вызывается
 * при каждом открытии попытки и в каждом действии — так время соблюдается,
 * даже если ученик закрыл вкладку.
 */
export async function reconcile(attemptId: string) {
  const res = await db.transaction(async (tx) => {
    const row = await lockAttempt(tx, attemptId);
    if (!row || row.status !== "in_progress") return null;
    const state = readState(row);
    const st = state.stages[state.current];
    const now = new Date();
    if (!st?.deadline || now.getTime() <= Date.parse(st.deadline) + GRACE_SEC * 1000) {
      if (isDone(state)) {
        const t = await getTestTx(tx, row.testId);
        return (await persist(tx, row, t.content, state, now)) ? { row, state } : null;
      }
      return null;
    }
    const t = await getTestTx(tx, row.testId);
    closeCurrent(row, t.content, state, now, true);
    return (await persist(tx, row, t.content, state, now)) ? { row, state } : null;
  });
  if (res) await afterSubmit(res.row, res.state);
}

async function getTestTx(tx: Tx, id: string) {
  const t = await tx.query.test.findFirst({ where: eq(test.id, id) });
  if (!t) throw new MockError("Тест не найден");
  return t;
}

/* ── Действия ученика (проверка владельца — в actions.ts / route) ── */

async function withOwnAttempt<T>(
  attemptId: string,
  userId: string,
  fn: (tx: Tx, row: AttemptRow, content: TestContent, state: AttemptState, now: Date) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    const row = await lockAttempt(tx, attemptId);
    if (!row || row.userId !== userId) throw new MockError("Попытка не найдена");
    if (row.status !== "in_progress") throw new MockError("Попытка уже сдана");
    const t = await getTestTx(tx, row.testId);
    return fn(tx, row, t.content, readState(row), new Date());
  });
}

function currentStage(state: AttemptState, key: string): StageState {
  const st = state.stages[state.current];
  if (!st || st.key !== key) throw new MockError("Этот раздел уже закрыт");
  return st;
}

function withinTime(st: StageState, now: Date) {
  return Boolean(st.deadline) && now.getTime() <= Date.parse(st.deadline!) + GRACE_SEC * 1000;
}

export async function beginStage(attemptId: string, userId: string, key: StageKey) {
  await reconcile(attemptId);
  return withOwnAttempt(attemptId, userId, async (tx, row, content, state, now) => {
    const st = currentStage(state, key);
    if (!st.startedAt) {
      st.startedAt = now.toISOString();
      st.deadline = new Date(now.getTime() + stageMinutes(content, st) * 60_000).toISOString();
      await tx.update(testAttempt).set({ state }).where(eq(testAttempt.id, row.id));
    }
    return { deadline: st.deadline!, serverNow: now.toISOString(), content: clientStage(content, st) };
  });
}

const MAX_TEXT = 20_000;
const MAX_SHORT = 300;

/** Проверка формы ответа: только ключи этого этапа и только допустимые значения. */
function cleanPatch(content: TestContent, st: StageState, patch: unknown): Record<string, string | string[]> {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new MockError("Неверный формат ответа");
  const allowed = stageAnswerKeys(content, st);
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const type = allowed.get(k);
    if (!type) throw new MockError(`Неизвестный вопрос ${k}`);
    if (type === "multi_choice" || type === "match_pairs") {
      if (!Array.isArray(v) || v.length > 26 || v.some((x) => typeof x !== "string" || x.length > MAX_SHORT))
        throw new MockError("Неверный ответ");
      out[k] = v as string[];
    } else {
      if (typeof v !== "string" || v.length > (type === "writing" ? MAX_TEXT : MAX_SHORT)) throw new MockError("Неверный ответ");
      out[k] = v;
    }
  }
  return out;
}

async function mergeAnswers(tx: Tx, id: string, patch: Record<string, unknown>) {
  if (!Object.keys(patch).length) return;
  await tx
    .update(testAttempt)
    .set({ answers: sql`${testAttempt.answers} || ${JSON.stringify(patch)}::jsonb` })
    .where(eq(testAttempt.id, id));
}

export async function saveAnswers(attemptId: string, userId: string, key: StageKey, patch: unknown) {
  await reconcile(attemptId);
  return withOwnAttempt(attemptId, userId, async (tx, row, content, state, now) => {
    const st = currentStage(state, key);
    if (!st.startedAt) throw new MockError("Раздел ещё не начат");
    if (!withinTime(st, now)) throw new MockError("Время раздела истекло");
    await mergeAnswers(tx, row.id, cleanPatch(content, st, patch));
    return now.toISOString();
  });
}

/** Ученик завершает этап (досрочно или по таймеру). Последний этап сдаёт попытку. */
export async function finishStage(attemptId: string, userId: string, key: StageKey, patch: unknown) {
  await reconcile(attemptId);
  const res = await withOwnAttempt(attemptId, userId, async (tx, row, content, state, now) => {
    const st = currentStage(state, key);
    if (st.startedAt && withinTime(st, now) && patch) {
      const clean = cleanPatch(content, st, patch);
      await mergeAnswers(tx, row.id, clean);
      row.answers = { ...(row.answers as Record<string, unknown>), ...clean };
    }
    const timedOut = Boolean(st.deadline) && now.getTime() > Date.parse(st.deadline!);
    closeCurrent(row, content, state, now, timedOut);
    const submitted = await persist(tx, row, content, state, now);
    return { submitted, row, state };
  }).catch((e) => {
    // Этап уже закрыт сервером (таймер) — для клиента это не ошибка.
    if (e instanceof MockError && e.message === "Этот раздел уже закрыт") return null;
    if (e instanceof MockError && e.message === "Попытка уже сдана") return null;
    throw e;
  });
  if (res?.submitted) await afterSubmit(res.row, res.state);
}

export async function markAudioPlayed(attemptId: string, userId: string, partId: string) {
  return withOwnAttempt(attemptId, userId, async (tx, row, content, state) => {
    currentStage(state, "listening");
    const ids = ((content as IeltsContent).listening?.parts ?? []).map((p) => p.id);
    if (!ids.includes(partId)) throw new MockError("Нет такой части");
    state.audioPlayed = [...new Set([...(state.audioPlayed ?? []), partId])];
    await tx.update(testAttempt).set({ state }).where(eq(testAttempt.id, row.id));
  });
}

/** Сохранение записи Speaking (вызывается из route после загрузки файла). */
export async function saveSpeaking(attemptId: string, userId: string, partId: string, answer: SpeakingAnswer) {
  await reconcile(attemptId);
  return withOwnAttempt(attemptId, userId, async (tx, row, content, state, now) => {
    const st = currentStage(state, "speaking");
    if (!st.startedAt) throw new MockError("Раздел ещё не начат");
    if (!withinTime(st, now)) throw new MockError("Время раздела истекло");
    const ids = ((content as IeltsContent).speaking?.parts ?? []).map((p) => p.id);
    if (!ids.includes(partId)) throw new MockError("Нет такой части");
    await mergeAnswers(tx, row.id, { [partId]: answer });
  });
}

/** Проверка до загрузки файла: можно ли сейчас принимать запись этой части. */
export async function assertSpeakingOpen(attemptId: string, userId: string, partId: string) {
  await reconcile(attemptId);
  const row = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  if (!row || row.userId !== userId) throw new MockError("Попытка не найдена");
  if (row.status !== "in_progress") throw new MockError("Попытка уже сдана");
  const state = readState(row);
  const st = currentStage(state, "speaking");
  if (!st.startedAt || !withinTime(st, new Date())) throw new MockError("Время раздела истекло");
  const t = await getTest(row.testId);
  const ids = ((t?.content as IeltsContent | undefined)?.speaking?.parts ?? []).map((p) => p.id);
  if (!ids.includes(partId)) throw new MockError("Нет такой части");
  return row;
}

/* ── Writing/Speaking: оценки из feedback ─────────────────────── */

export type FeedbackRowT = typeof feedback.$inferSelect;

export async function attemptFeedback(attemptId: string) {
  return db.query.feedback.findMany({
    where: eq(feedback.attemptId, attemptId),
    orderBy: [desc(feedback.createdAt)],
  });
}

/**
 * Лучшая запись для цели: опубликованная (преподаватель важнее AI), затем — для
 * сотрудников — самый свежий черновик. Ученик видит только опубликованное.
 */
export function pickFeedback(rows: FeedbackRowT[], target: string, staff: boolean) {
  const mine = rows.filter((r) => r.target === target);
  const pub = mine.filter((r) => r.status === "published");
  const best = pub.find((r) => r.source === "teacher") ?? pub[0];
  if (best) return best;
  return staff ? mine.find((r) => r.status === "draft") ?? null : null;
}

/** Пересчитывает Writing/Speaking/Overall по опубликованным оценкам. Идемпотентно. */
export async function syncProductiveScores(row: AttemptRow, content: TestContent, rows: FeedbackRowT[]) {
  if (isSat(content) || isSectioned(content) || row.status === "in_progress") return row.scores;
  const ic = content as IeltsContent;
  const scores: Record<string, number> = { ...(row.scores ?? {}) };
  let complete = true;
  if (row.sections.includes("writing")) {
    const tasks = ic.writing?.tasks ?? [];
    const band = (kind: "task1" | "task2") => {
      const t = tasks.find((x) => x.kind === kind);
      if (!t) return undefined;
      const f = pickFeedback(rows, `writing.${t.id}`, false);
      if (!f?.body) complete = false;
      return f?.body?.overall;
    };
    const w = writingBand(band("task1"), band("task2"));
    if (w !== null && complete) scores.writing = w;
  }
  if (row.sections.includes("speaking")) {
    const parts = ic.speaking?.parts ?? [];
    const bands: number[] = [];
    for (const p of parts) {
      const f = pickFeedback(rows, `speaking.${p.id}`, false);
      if (f?.body) bands.push(f.body.overall);
    }
    // Допускаем и одну общую оценку "speaking"
    const whole = pickFeedback(rows, "speaking", false);
    if (whole?.body) scores.speaking = whole.body.overall;
    else if (bands.length === parts.length && bands.length) scores.speaking = speakingBand(bands)!;
    else complete = false;
  }
  const o = ieltsOverall(scores);
  if (o !== null) scores.overall = o;
  const changed = JSON.stringify(scores) !== JSON.stringify(row.scores ?? {});
  const graded = complete && row.status === "submitted";
  if (changed || graded) {
    await db
      .update(testAttempt)
      .set({ scores, ...(graded ? { status: "graded" as const } : {}) })
      .where(and(eq(testAttempt.id, row.id), sql`${testAttempt.status} <> 'in_progress'`));
  }
  return scores;
}

export type { SatContent };

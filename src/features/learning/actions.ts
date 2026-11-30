"use server";

import { and, eq, lte, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { reviewItem, school, studentGoal, type Exam } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { ADMINS, requireSchoolAccess } from "@/lib/tenant";
import { choiceLetter, displayKey, marksFor, scoreQuestion } from "@/features/mock/scoring";
import { EXAM_SCALE, validateTarget } from "./forecast";
import { nextBox } from "./leitner";
import { indexQuestions } from "./questions";
import { reviewItemFor } from "./queries";

/**
 * Server actions учебной петли. Доступны прямым POST — каждое действие
 * заново проверяет вход и место: slug — кабинет школы (только ученик),
 * пустой slug — B2C-тренажёр на корневом домене.
 */

export type GoalState = { ok?: boolean; error?: string; message?: string } | null;

async function who(slug: string) {
  if (slug) {
    const a = await requireSchoolAccess(slug, ["student"]);
    return { userId: a.user.id, schoolId: a.school.id as string | null };
  }
  const s = await requireUser("/login?next=/mock/practice");
  return { userId: s.user.id, schoolId: null };
}

const todayKz = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);

export async function setGoalAction(slug: string, _prev: GoalState, fd: FormData): Promise<GoalState> {
  const { userId } = await who(slug);
  const exam = String(fd.get("exam") ?? "") as Exam;
  if (!(exam in EXAM_SCALE)) return { error: "Выберите экзамен" };
  const target = Number(String(fd.get("target") ?? "").replace(",", "."));
  const bad = validateTarget(exam, target);
  if (bad) return { error: bad };
  const rawDate = String(fd.get("examDate") ?? "").trim();
  let examDate: string | null = null;
  if (rawDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate))) return { error: "Дата экзамена — в формате ГГГГ-ММ-ДД" };
    if (rawDate < todayKz()) return { error: "Дата экзамена уже прошла" };
    if (rawDate > `${new Date().getUTCFullYear() + 3}-12-31`) return { error: "Дата экзамена — не дальше трёх лет" };
    examDate = rawDate;
  }
  await db
    .insert(studentGoal)
    .values({ userId, exam, target, examDate })
    .onConflictDoUpdate({ target: studentGoal.userId, set: { exam, target, examDate, updatedAt: new Date() } });
  refresh();
  return { ok: true, message: "Цель сохранена" };
}

export async function clearGoalAction(slug: string): Promise<GoalState> {
  const { userId } = await who(slug);
  await db.delete(studentGoal).where(eq(studentGoal.userId, userId));
  refresh();
  return { ok: true, message: "Цель удалена" };
}

/* ── Повторение ошибки ───────────────────────────────────────────── */

export type ReviewResult =
  | {
      ok: true;
      /** right — верно; partial — часть баллов; wrong — неверно */
      result: "right" | "partial" | "wrong";
      yourAnswer: string;
      key: string;
      explanation?: string;
      videoUrl?: string;
      transcript?: string;
      box: number;
      dueAt: string;
      /** Через сколько дней вернётся */
      inDays: number;
      mastered: boolean;
    }
  | { ok: false; error: string };

function cleanAnswer(v: unknown): string | string[] | null {
  if (typeof v === "string") return v.length <= 200 ? v : null;
  if (Array.isArray(v) && v.length <= 10 && v.every((x) => typeof x === "string" && x.length <= 20)) return v as string[];
  return null;
}

export async function answerReviewAction(slug: string, itemId: string, raw: unknown): Promise<ReviewResult> {
  const { userId, schoolId } = await who(slug);
  if (typeof itemId !== "string" || itemId.length > 64) return { ok: false, error: "Карточка не найдена" };
  const answer = cleanAnswer(raw);
  if (answer === null) return { ok: false, error: "Ответ не распознан" };
  if (!(Array.isArray(answer) ? answer.some((x) => x.trim()) : answer.trim())) return { ok: false, error: "Сначала ответьте на вопрос" };

  const item = await reviewItemFor(userId, schoolId, itemId);
  if (!item) return { ok: false, error: "Карточка не найдена" };
  // Тест школы — только в её кабинете.
  if (item.testSchoolId && item.testSchoolId !== schoolId) return { ok: false, error: "Карточка не найдена" };
  if (item.masteredAt) return { ok: false, error: "Этот вопрос уже освоен" };
  const now = new Date();
  if (item.dueAt.getTime() > now.getTime()) return { ok: false, error: "Этот вопрос ещё рано повторять — он вернётся в свой срок" };

  const ctx = indexQuestions(item.content).get(item.questionId);
  if (!ctx) return { ok: false, error: "Вопрос убран из теста" };
  const q = ctx.q;
  const got = scoreQuestion(q, answer);
  const max = marksFor(q);
  const correct = got === max;
  const next = nextBox(item.box, correct, now);

  // Условие на коробку и срок: двойное нажатие не продвинет карточку дважды.
  const updated = await db
    .update(reviewItem)
    .set({ box: next.box, dueAt: next.dueAt, masteredAt: next.masteredAt, lastResult: next.lastResult, reviews: sql`${reviewItem.reviews} + 1` })
    .where(and(eq(reviewItem.id, item.id), eq(reviewItem.userId, userId), eq(reviewItem.box, item.box), lte(reviewItem.dueAt, now)))
    .returning({ id: reviewItem.id });
  if (!updated.length) return { ok: false, error: "Ответ уже засчитан — обновите страницу" };

  return {
    ok: true,
    result: correct ? "right" : got > 0 ? "partial" : "wrong",
    yourAnswer: showAnswer(q, answer),
    key: keyWithText(q),
    explanation: q.explain.explanation,
    videoUrl: q.explain.videoUrl || undefined,
    transcript: ctx.container?.transcript,
    box: next.box,
    dueAt: next.dueAt.toISOString(),
    inDays: Math.round((next.dueAt.getTime() - now.getTime()) / 864e5),
    mastered: !!next.masteredAt,
  };
}

type Q = Parameters<typeof displayKey>[0];

function keyWithText(q: Q): string {
  const k = displayKey(q);
  if ((q.type === "single_choice" || q.type === "matching") && /^[A-Z]$/.test(k)) {
    const opt = q.options[k.charCodeAt(0) - 65];
    return opt ? `${k} · ${opt}` : k;
  }
  return k;
}

function showAnswer(q: Q, v: string | string[]): string {
  if (q.type === "match_pairs") {
    const arr = Array.isArray(v) ? v : [v];
    return q.items.map((it, i) => `${it} → ${arr[i]?.trim() ? (choiceLetter(q.options, arr[i]) ?? arr[i]) : "—"}`).join("; ");
  }
  if (q.type === "single_choice" || q.type === "matching" || q.type === "multi_choice") {
    return (Array.isArray(v) ? v : [v])
      .map((x) => {
        const L = choiceLetter(q.options, x);
        const opt = L ? q.options[L.charCodeAt(0) - 65] : undefined;
        return L ? `${L}${opt && q.type !== "multi_choice" ? ` · ${opt}` : ""}` : String(x);
      })
      .join(", ");
  }
  return Array.isArray(v) ? v.join(", ") : v;
}

/* ── Участие школы в сравнении ───────────────────────────────────── */

export async function setShareBenchmarksAction(slug: string, _prev: GoalState, fd: FormData): Promise<GoalState> {
  const a = await requireSchoolAccess(slug, ADMINS);
  const on = fd.get("share") === "on";
  await db.update(school).set({ shareBenchmarks: on }).where(eq(school.id, a.school.id));
  refresh();
  return { ok: true, message: on ? "Школа участвует в анонимном сравнении" : "Школа не участвует в сравнении" };
}

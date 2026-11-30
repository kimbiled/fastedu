import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { assignment, reviewItem, studentGoal, test, testAttempt, type Exam, type FeedbackBody } from "@/lib/db/schema";
import type { TestContent } from "@/content/tests/types";
import { sectionTitle } from "@/features/mock/content";
import type { AttemptState, ClientQuestion, SectionResult } from "@/features/mock/types";
import { EXAM_SCALE, forecast, type Forecast, type ScorePoint } from "./forecast";
import { attemptQuestions, indexQuestions, toClientQuestion, wrongQuestionIds } from "./questions";

/**
 * Данные «учебной петли»: цель и прогноз, лента ошибок.
 *
 * Место (schoolId): кабинет школы — только попытки и проверки этой школы;
 * B2C-тренажёр (schoolId = null) — только попытки без школы. Вызывающий
 * код уже проверил доступ (requireSchoolAccess / requireUser / canViewStudent).
 */

type Place = string | null;
const placeCond = (schoolId: Place) => (schoolId ? eq(testAttempt.schoolId, schoolId) : isNull(testAttempt.schoolId));
const toDate = (v: unknown) => (v instanceof Date ? v : new Date(String(v)));
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/* ── Цель ────────────────────────────────────────────────────────── */

export async function getGoal(userId: string) {
  return (await db.query.studentGoal.findFirst({ where: eq(studentGoal.userId, userId) })) ?? null;
}

export type GoalRow = NonNullable<Awaited<ReturnType<typeof getGoal>>>;

const IELTS: Exam[] = ["ielts_academic", "ielts_general"];
const examFamily = (exam: Exam): Exam[] => (IELTS.includes(exam) ? IELTS : [exam]);

const IELTS_SECTIONS = [
  ["listening", "Listening"],
  ["reading", "Reading"],
  ["writing", "Writing"],
  ["speaking", "Speaking"],
] as const;

export type HistoryPoint = ScorePoint & { source: "mock" | "homework" };

/**
 * Оценённые работы для цели: пробники (общий балл; если пройдена часть
 * разделов IELTS — среднее их баллов) и, в школе, опубликованные проверки
 * домашних Writing/Speaking. SAT — только полные пробники (итог 400–1600).
 */
export async function scoreHistory(userId: string, schoolId: Place, exam: Exam) {
  const family = examFamily(exam);
  const ielts = IELTS.includes(exam);
  // NUET/ЕНТ: сырые баллы зависят от длины пробника, поэтому сравниваем долю баллов:
  // ЕНТ — в пересчёте на 50, NUET — в процентах (оценочно, официальная шкала не публикуется).
  const sectioned = exam === "nuet" || exam === "ent_english";
  const scaleTo = exam === "ent_english" ? 50 : 100;
  const attempts = await db
    .select({
      id: testAttempt.id,
      scores: testAttempt.scores,
      state: testAttempt.state,
      at: testAttempt.submittedAt,
      started: testAttempt.startedAt,
      title: test.title,
      content: test.content,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(
      and(
        eq(testAttempt.userId, userId),
        placeCond(schoolId),
        inArray(test.exam, family),
        sql`${testAttempt.status} <> 'in_progress'`,
        sql`${testAttempt.scores} is not null`,
      ),
    )
    .orderBy(asc(testAttempt.submittedAt))
    .limit(100);

  const points: HistoryPoint[] = [];
  const sections: { key: string; label: string; at: number; score: number }[] = [];
  let partialSat = 0;
  for (const a of attempts) {
    const s = a.scores ?? {};
    const at = (a.at ?? a.started).getTime();
    if (sectioned) {
      const st = a.state as Partial<AttemptState>;
      const res = (st.results ?? {}) as Record<string, SectionResult | undefined>;
      const keys = (st.stages ?? []).map((x) => x.key).filter((k) => res[k] && res[k]!.total > 0);
      if (!keys.length) continue;
      const got = keys.reduce((n, k) => n + res[k]!.correct, 0);
      const tot = keys.reduce((n, k) => n + res[k]!.total, 0);
      const names = keys.map((k) => sectionTitle(a.content, k));
      points.push({ at, score: Math.round((got / tot) * scaleTo * 10) / 10, label: `${a.title} · ${names.join(" + ")} · оценочно`, source: "mock" });
      keys.forEach((k, i) => sections.push({ key: k, label: names[i], at, score: (res[k]!.correct / res[k]!.total) * scaleTo }));
      continue;
    }
    if (ielts) {
      const got = IELTS_SECTIONS.filter(([k]) => isNum(s[k]));
      for (const [k, label] of got) sections.push({ key: k, label, at, score: s[k] });
      if (isNum(s.overall)) points.push({ at, score: s.overall, label: `${a.title} · общий балл`, source: "mock" });
      else if (got.length) {
        const mean = got.reduce((acc, [k]) => acc + s[k], 0) / got.length;
        points.push({ at, score: mean, label: `${a.title} · ${got.map(([, l]) => l).join(" + ")}`, source: "mock" });
      }
    } else if (isNum(s.total)) {
      points.push({ at, score: s.total, label: a.title, source: "mock" });
      for (const k of ["rw", "math"] as const) if (isNum(s[k])) sections.push({ key: k, label: k === "rw" ? "Reading and Writing" : "Math", at, score: s[k] });
    } else if (isNum(s.overall)) {
      points.push({ at, score: s.overall, label: a.title, source: "mock" });
    } else if (exam === "sat" && (isNum(s.rw) || isNum(s.math))) {
      partialSat++;
      for (const k of ["rw", "math"] as const) if (isNum(s[k])) sections.push({ key: k, label: k === "rw" ? "Reading and Writing" : "Math", at, score: s[k] });
    }
  }

  // Проверки домашки — шкала IELTS, только в школе и только опубликованные.
  const criteria: { at: number; criteria: Record<string, number> }[] = [];
  if (ielts && schoolId) {
    const rows = await db.execute<{ at: string; body: FeedbackBody; title: string; kind: string }>(sql`
      select coalesce(f.published_at, f.created_at) as at, f.body, a.title, a.kind
      from feedback f
      join submission s on s.id = f.submission_id
      join assignment a on a.id = s.assignment_id
      where f.school_id = ${schoolId} and s.school_id = ${schoolId} and s.student_id = ${userId}
        and f.status = 'published' and f.body is not null
        and a.kind in ('writing_task1', 'writing_task2', 'speaking')
      order by 1 asc
      limit 100
    `);
    for (const r of Array.from(rows)) {
      if (!isNum(r.body?.overall)) continue;
      const at = toDate(r.at).getTime();
      const what = r.kind === "speaking" ? "Speaking" : "Writing";
      points.push({ at, score: r.body.overall, label: `${what}: ${r.title}`, source: "homework" });
      sections.push({ key: r.kind === "speaking" ? "speaking" : "writing", label: what, at, score: r.body.overall });
      if (r.body.criteria) criteria.push({ at, criteria: r.body.criteria });
    }
  }
  points.sort((a, b) => a.at - b.at);
  return { points, sections, criteria, partialSat };
}

const CRITERION_RU: Record<string, string> = {
  TR: "Task Response",
  TA: "Task Achievement",
  CC: "Coherence and Cohesion",
  LR: "Lexical Resource",
  GRA: "Grammatical Range and Accuracy",
  FC: "Fluency and Coherence",
  P: "Pronunciation",
};

export type Weakness = { label: string; value: number; of: string };

/**
 * Что тянет вниз: самый слабый раздел (среднее трёх последних оценок раздела)
 * и самый слабый критерий в последних проверках. Называем, только если он один такой.
 */
function weakest(history: Awaited<ReturnType<typeof scoreHistory>>): Weakness[] {
  const out: Weakness[] = [];
  const bySection = new Map<string, { label: string; v: number[] }>();
  for (const s of history.sections) {
    const e = bySection.get(s.key) ?? { label: s.label, v: [] };
    e.v.push(s.score);
    bySection.set(s.key, e);
  }
  const secAvg = [...bySection.values()].map((e) => ({ label: e.label, value: avg(e.v.slice(-3)) }));
  const sec = uniqueMin(secAvg);
  if (sec && secAvg.length >= 2) out.push({ ...sec, of: "раздел" });

  const byCrit = new Map<string, number[]>();
  for (const c of history.criteria.slice(-3))
    for (const [k, v] of Object.entries(c.criteria)) if (isNum(v)) byCrit.set(k === "TA" ? "TR" : k, [...(byCrit.get(k === "TA" ? "TR" : k) ?? []), v]);
  const critAvg = [...byCrit.entries()].map(([k, v]) => ({ label: CRITERION_RU[k] ?? k, value: avg(v) }));
  const crit = uniqueMin(critAvg);
  if (crit && critAvg.length >= 2) out.push({ ...crit, of: "критерий" });
  return out;
}

const avg = (v: number[]) => Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100;
function uniqueMin<T extends { value: number }>(xs: T[]): T | null {
  if (!xs.length) return null;
  const min = Math.min(...xs.map((x) => x.value));
  const lows = xs.filter((x) => Math.abs(x.value - min) < 1e-9);
  return lows.length === 1 ? lows[0] : null;
}

export type GoalView = {
  goal: GoalRow | null;
  points: HistoryPoint[];
  forecast: Forecast | null;
  weakest: Weakness[];
  partialSat: number;
  now: number;
};

export async function goalView(userId: string, schoolId: Place, now = Date.now()): Promise<GoalView> {
  const goal = await getGoal(userId);
  if (!goal) return { goal: null, points: [], forecast: null, weakest: [], partialSat: 0, now };
  const history = await scoreHistory(userId, schoolId, goal.exam);
  // Баллы вне шкалы цели (другой формат) в прогноз не пускаем.
  const scale = EXAM_SCALE[goal.exam];
  const points = history.points.filter((p) => p.score >= 0 && p.score <= scale.max);
  return {
    goal,
    points,
    forecast: forecast(points, { exam: goal.exam, target: goal.target, examDate: goal.examDate }, now),
    weakest: weakest(history),
    partialSat: history.partialSat,
    now,
  };
}

/* ── Лента ошибок ────────────────────────────────────────────────── */

/**
 * Превращает ошибки и пропуски в сданных пробниках в карточки повторения.
 * Идемпотентно: вызывается лениво при открытии ленты/дашборда.
 *  — новая ошибка → карточка в коробке 0 (повторить сейчас);
 *  — та же ошибка в более поздней попытке → карточка снова в коробке 0;
 *  — повторный вызов для той же попытки ничего не меняет.
 * Попытки по домашке, разбор которых ещё закрыт сроком сдачи, пропускаются —
 * иначе лента раскрыла бы ответы до срока.
 */
export async function syncReviewItems(userId: string, schoolId: Place) {
  const attempts = await db
    .select({
      id: testAttempt.id,
      testId: testAttempt.testId,
      sections: testAttempt.sections,
      answers: testAttempt.answers,
      state: testAttempt.state,
      submittedAt: testAttempt.submittedAt,
      startedAt: testAttempt.startedAt,
      content: test.content,
    })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(and(eq(testAttempt.userId, userId), placeCond(schoolId), sql`${testAttempt.status} <> 'in_progress'`))
    .orderBy(asc(testAttempt.submittedAt))
    .limit(60);
  if (!attempts.length) return 0;

  // Сроки домашек, из которых запущены попытки.
  const asgIds = [...new Set(attempts.map((a) => (a.state as AttemptState).assignmentId).filter((x): x is string => typeof x === "string"))];
  const locked = new Set<string>();
  if (asgIds.length && schoolId) {
    const rows = await db
      .select({ id: assignment.id, dueAt: assignment.dueAt })
      .from(assignment)
      .where(and(inArray(assignment.id, asgIds), eq(assignment.schoolId, schoolId)));
    for (const r of rows) if (r.dueAt && r.dueAt.getTime() > Date.now()) locked.add(r.id);
  }

  const existing = await db
    .select({ id: reviewItem.id, testId: reviewItem.testId, questionId: reviewItem.questionId, source: reviewItem.sourceAttemptId, sourceAt: testAttempt.submittedAt })
    .from(reviewItem)
    .leftJoin(testAttempt, eq(testAttempt.id, reviewItem.sourceAttemptId))
    .where(eq(reviewItem.userId, userId));
  type Known = { id: string; source: string | null; sourceAt: Date | null; row?: typeof reviewItem.$inferInsert };
  const have = new Map<string, Known>(existing.map((e) => [`${e.testId}|${e.questionId}`, { id: e.id, source: e.source, sourceAt: e.sourceAt }]));

  const now = new Date();
  const inserts: (typeof reviewItem.$inferInsert)[] = [];
  const resets: { id: string; source: string }[] = [];
  for (const a of attempts) {
    const st = a.state as Partial<AttemptState>;
    if (st.assignmentId && locked.has(st.assignmentId)) continue;
    const at = (a.submittedAt ?? a.startedAt).getTime();
    let wrong: string[];
    try {
      wrong = wrongQuestionIds(attemptQuestions(a.content as TestContent, a.sections, st), a.answers ?? {});
    } catch {
      continue;
    }
    for (const qid of wrong) {
      const key = `${a.testId}|${qid}`;
      const prev = have.get(key);
      if (!prev) {
        const row = { userId, testId: a.testId, questionId: qid, sourceAttemptId: a.id, box: 0, dueAt: now };
        inserts.push(row);
        have.set(key, { id: "", source: a.id, sourceAt: a.submittedAt ?? a.startedAt, row });
      } else if (prev.source !== a.id && (!prev.sourceAt || prev.sourceAt.getTime() < at)) {
        // Та же ошибка в более поздней попытке: новая карточка — источник позже; старая — снова в коробку 0.
        if (prev.row) prev.row.sourceAttemptId = a.id;
        else resets.push({ id: prev.id, source: a.id });
        prev.source = a.id;
        prev.sourceAt = a.submittedAt ?? a.startedAt;
      }
    }
  }
  if (inserts.length) await db.insert(reviewItem).values(inserts).onConflictDoNothing();
  for (const r of resets) {
    await db
      .update(reviewItem)
      .set({ box: 0, dueAt: now, masteredAt: null, sourceAttemptId: r.source })
      .where(and(eq(reviewItem.id, r.id), eq(reviewItem.userId, userId)));
  }
  return inserts.length + resets.length;
}

/** Карточки ученика в этом месте (по попытке-источнику). */
async function itemsIn(userId: string, schoolId: Place) {
  return db
    .select({
      id: reviewItem.id,
      testId: reviewItem.testId,
      questionId: reviewItem.questionId,
      box: reviewItem.box,
      dueAt: reviewItem.dueAt,
      lastResult: reviewItem.lastResult,
      reviews: reviewItem.reviews,
      masteredAt: reviewItem.masteredAt,
    })
    .from(reviewItem)
    .innerJoin(testAttempt, eq(testAttempt.id, reviewItem.sourceAttemptId))
    .where(and(eq(reviewItem.userId, userId), placeCond(schoolId)))
    .orderBy(asc(reviewItem.dueAt));
}

/** Сколько карточек пора повторить — для дашборда. */
export async function dueCount(userId: string, schoolId: Place) {
  await syncReviewItems(userId, schoolId);
  const [r] = await db
    .select({
      due: sql<number>`count(*) filter (where ${reviewItem.masteredAt} is null and ${reviewItem.dueAt} <= now())::int`,
      active: sql<number>`count(*) filter (where ${reviewItem.masteredAt} is null)::int`,
      mastered: sql<number>`count(*) filter (where ${reviewItem.masteredAt} is not null)::int`,
      next: sql<string | null>`min(${reviewItem.dueAt}) filter (where ${reviewItem.masteredAt} is null and ${reviewItem.dueAt} > now())`,
    })
    .from(reviewItem)
    .innerJoin(testAttempt, eq(testAttempt.id, reviewItem.sourceAttemptId))
    .where(and(eq(reviewItem.userId, userId), placeCond(schoolId)));
  return { due: r?.due ?? 0, active: r?.active ?? 0, mastered: r?.mastered ?? 0, next: r?.next ? toDate(r.next) : null };
}

export type FeedCard = {
  id: string;
  box: number;
  reviews: number;
  lastResult: "wrong" | "right" | null;
  dueAt: string;
  testTitle: string;
  skillKey: string;
  skillLabel: string;
  sectionLabel: string;
  container?: { title: string; text?: string; audioUrl?: string };
  instructions?: string;
  question: ClientQuestion;
};

export type SkillGroup = { key: string; label: string; total: number; due: number; mastered: number };

/**
 * Лента: карточки к повторению (по сроку) + сводка по навыкам.
 * В браузер уходят только вопросы без ответов (toClientQuestion), тексты
 * пассажей и аудио — то же, что ученик видел во время теста.
 */
export async function reviewFeed(userId: string, schoolId: Place, opts: { skill?: string; limit?: number } = {}) {
  await syncReviewItems(userId, schoolId);
  const items = await itemsIn(userId, schoolId);
  const testIds = [...new Set(items.map((i) => i.testId))];
  const tests = testIds.length
    ? await db.select({ id: test.id, title: test.title, content: test.content, schoolId: test.schoolId }).from(test).where(inArray(test.id, testIds))
    : [];
  const index = new Map(tests.map((t) => [t.id, { title: t.title, q: indexQuestions(t.content) }]));

  const now = Date.now();
  const groups = new Map<string, SkillGroup>();
  const due: FeedCard[] = [];
  const upcoming: { id: string; skillLabel: string; testTitle: string; number: number; box: number; dueAt: Date }[] = [];
  for (const it of items) {
    const t = index.get(it.testId);
    const ctx = t?.q.get(it.questionId);
    if (!t || !ctx) continue; // вопрос удалён из теста
    const g = groups.get(ctx.skillKey) ?? { key: ctx.skillKey, label: ctx.skillLabel, total: 0, due: 0, mastered: 0 };
    g.total++;
    if (it.masteredAt) g.mastered++;
    const isDue = !it.masteredAt && it.dueAt.getTime() <= now;
    if (isDue) g.due++;
    groups.set(ctx.skillKey, g);
    if (it.masteredAt) continue;
    if (opts.skill && ctx.skillKey !== opts.skill) continue;
    if (isDue) {
      due.push({
        id: it.id,
        box: it.box,
        reviews: it.reviews,
        lastResult: it.lastResult,
        dueAt: it.dueAt.toISOString(),
        testTitle: t.title,
        skillKey: ctx.skillKey,
        skillLabel: ctx.skillLabel,
        sectionLabel: ctx.sectionLabel,
        container: ctx.container ? { title: ctx.container.title, text: ctx.container.text, audioUrl: ctx.container.audioUrl || undefined } : undefined,
        instructions: ctx.instructions,
        question: toClientQuestion(ctx.q),
      });
    } else upcoming.push({ id: it.id, skillLabel: ctx.skillLabel, testTitle: t.title, number: ctx.q.number, box: it.box, dueAt: it.dueAt });
  }
  // Подряд по навыку — «Соотнесение: 2 ошибки» решаются вместе; внутри — по номеру вопроса.
  const order = [...groups.values()].sort((a, b) => b.due - a.due || a.label.localeCompare(b.label)).map((g) => g.key);
  due.sort((a, b) => order.indexOf(a.skillKey) - order.indexOf(b.skillKey) || a.question.number - b.question.number);
  const limit = opts.limit ?? 20;
  return {
    due: due.slice(0, limit),
    dueTotal: due.length,
    upcoming: upcoming.slice(0, 30),
    upcomingTotal: upcoming.length,
    groups: [...groups.values()].sort((a, b) => b.total - b.mastered - (a.total - a.mastered) || a.label.localeCompare(b.label)),
    mastered: items.filter((i) => i.masteredAt).length,
  };
}

/** Карточка ученика по id — для проверки ответа. Место сверяется по попытке-источнику. */
export async function reviewItemFor(userId: string, schoolId: Place, itemId: string) {
  const [row] = await db
    .select({
      id: reviewItem.id,
      testId: reviewItem.testId,
      questionId: reviewItem.questionId,
      box: reviewItem.box,
      dueAt: reviewItem.dueAt,
      masteredAt: reviewItem.masteredAt,
      reviews: reviewItem.reviews,
      content: test.content,
      testSchoolId: test.schoolId,
    })
    .from(reviewItem)
    .innerJoin(testAttempt, eq(testAttempt.id, reviewItem.sourceAttemptId))
    .innerJoin(test, eq(test.id, reviewItem.testId))
    .where(and(eq(reviewItem.id, itemId), eq(reviewItem.userId, userId), placeCond(schoolId)))
    .limit(1);
  return row ?? null;
}

/** Ошибки по навыкам для чужого просмотра (преподаватель, родитель): только сводка, без вопросов. */
export async function mistakeGroups(userId: string, schoolId: string) {
  const feed = await reviewFeed(userId, schoolId, { limit: 0 });
  return { groups: feed.groups, due: feed.dueTotal, mastered: feed.mastered };
}


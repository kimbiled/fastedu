import "server-only";
import { and, eq, inArray, isNotNull, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { assignment, feedback, group, school, submission, test, testAttempt, user, type FeedbackBody } from "@/lib/db/schema";
import type { SchoolContext } from "@/lib/tenant";
import { isAdmin, teacherStudentIds } from "@/features/classroom/access";
import { providerOfModel, type AiProvider } from "@/features/ai/provider";
import { biggestDisagreements, computeAccuracy, sectionOf, type AccuracyReport, type ScorePair } from "./accuracy-metrics";

/**
 * Точность AI-проверки по реальным работам.
 *
 * Берём только пары, где есть с чем сравнивать:
 *   source = ai, status = published, aiBody (исходный черновик AI) и body (что
 *   опубликовал преподаватель) заполнены, reviewerId есть — человек открыл,
 *   при необходимости исправил и опубликовал.
 * Не берём: B2C-попытки (публикуются без преподавателя), демо-заглушку без ключа
 * (model "demo" — баллы из длины текста) и правило для пустой записи ("rule").
 * Демо-пары из scripts/seed-accuracy.ts (model "demo-seed") считаются отдельно
 * и всегда подписываются «Демо».
 *
 * feedback.model — «провайдер:модель» (openai:gpt-6.2-sol); старые записи — без префикса
 * (claude-sonnet-5-5). Провайдер определяет providerOfModel; byProvider в сводке — для
 * сравнения OpenAI и Anthropic на одних и тех же метриках, opts.provider — фильтр.
 */

export const DEMO_MODEL = "demo-seed";
const NOT_AI = ["demo", "rule"];

/** Метка группы для сравнения: провайдер или «demo» для демо-пар. */
export function providerLabel(model: string | null): AiProvider | "demo" | "other" {
  if (model === DEMO_MODEL) return "demo";
  return providerOfModel(model) ?? "other";
}

const reviewed = and(
  eq(feedback.source, "ai"),
  eq(feedback.status, "published"),
  isNotNull(feedback.aiBody),
  isNotNull(feedback.body),
  isNotNull(feedback.reviewerId),
  notInArray(feedback.model, NOT_AI),
);

type Row = {
  id: string;
  schoolId: string | null;
  model: string | null;
  submissionId: string | null;
  attemptId: string | null;
  target: string | null;
  publishedAt: Date | null;
  aiBody: FeedbackBody | null;
  body: FeedbackBody | null;
};

const cols = {
  id: feedback.id,
  schoolId: feedback.schoolId,
  model: feedback.model,
  submissionId: feedback.submissionId,
  attemptId: feedback.attemptId,
  target: feedback.target,
  publishedAt: feedback.publishedAt,
  aiBody: feedback.aiBody,
  body: feedback.body,
};

function toPair(r: Row): ScorePair & { row: Row } {
  const ai = r.aiBody!;
  const human = r.body!;
  return {
    id: r.id,
    section: sectionOf(ai.criteria),
    ai: { criteria: ai.criteria ?? {}, overall: ai.overall },
    human: { criteria: human.criteria ?? {}, overall: human.overall },
    row: r,
  };
}

export type AccuracySummary = {
  report: AccuracyReport;
  /** Сколько пар — демо (scripts/seed-accuracy.ts). */
  demo: number;
  /** Модели, которые писали черновики. */
  models: string[];
  /** Те же метрики отдельно по провайдеру (openai / anthropic / demo). */
  byProvider: { provider: AiProvider | "demo" | "other"; report: AccuracyReport }[];
  firstAt: Date | null;
  lastAt: Date | null;
};

function summarize(pairs: (ScorePair & { row: Row })[]): AccuracySummary {
  const dates = pairs.map((p) => p.row.publishedAt?.getTime()).filter((x): x is number => typeof x === "number");
  return {
    report: computeAccuracy(pairs),
    demo: pairs.filter((p) => p.row.model === DEMO_MODEL).length,
    models: [...new Set(pairs.map((p) => p.row.model ?? "—"))].sort(),
    byProvider: [...new Set(pairs.map((p) => providerLabel(p.row.model)))].sort().map((provider) => ({
      provider,
      report: computeAccuracy(pairs.filter((p) => providerLabel(p.row.model) === provider)),
    })),
    firstAt: dates.length ? new Date(Math.min(...dates)) : null,
    lastAt: dates.length ? new Date(Math.max(...dates)) : null,
  };
}

export type Disagreement = {
  feedbackId: string;
  title: string;
  kind: string;
  studentName: string;
  publishedAt: Date | null;
  demo: boolean;
  section: "writing" | "speaking";
  ai: { overall: number; criteria: Record<string, number> };
  human: { overall: number; criteria: Record<string, number> };
  overallDiff: number;
};

/** Точность AI в школе + самые большие расхождения, которые этот сотрудник может открыть. */
export async function schoolAccuracy(ctx: SchoolContext, opts: { limit?: number; provider?: AiProvider } = {}) {
  const rows = ((await db
    .select(cols)
    .from(feedback)
    .where(and(eq(feedback.schoolId, ctx.school.id), reviewed))) as Row[]).filter((r) => !opts.provider || providerLabel(r.model) === opts.provider);
  const pairs = rows.map(toPair);
  const summary = summarize(pairs);

  // Кандидаты на список расхождений: обогащаем названием работы и именем ученика.
  const top = biggestDisagreements(pairs, 60);
  const subIds = top.map((p) => p.row.submissionId).filter((x): x is string => Boolean(x));
  const attIds = top.map((p) => p.row.attemptId).filter((x): x is string => Boolean(x));
  const [subs, atts] = await Promise.all([
    subIds.length
      ? db
          .select({ id: submission.id, studentId: submission.studentId, title: assignment.title, kind: assignment.kind, teacherId: group.teacherId })
          .from(submission)
          .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
          .innerJoin(group, eq(group.id, assignment.groupId))
          .where(and(inArray(submission.id, subIds), eq(submission.schoolId, ctx.school.id), eq(group.schoolId, ctx.school.id)))
      : Promise.resolve([]),
    attIds.length
      ? db
          .select({ id: testAttempt.id, studentId: testAttempt.userId, title: test.title })
          .from(testAttempt)
          .innerJoin(test, eq(test.id, testAttempt.testId))
          .where(inArray(testAttempt.id, attIds))
      : Promise.resolve([]),
  ]);
  const subMap = new Map(subs.map((s) => [s.id, s]));
  const attMap = new Map(atts.map((a) => [a.id, a]));
  const admin = isAdmin(ctx.role);
  const mine = admin ? null : new Set(await teacherStudentIds(ctx));

  const visible: (Omit<Disagreement, "studentName"> & { studentId: string })[] = [];
  for (const p of top) {
    const r = p.row;
    let studentId: string | undefined;
    let title = "";
    let kind = "";
    if (r.submissionId) {
      const s = subMap.get(r.submissionId);
      if (!s || (!admin && s.teacherId !== ctx.user.id)) continue;
      studentId = s.studentId;
      title = s.title;
      kind = s.kind === "speaking" ? "Speaking" : s.kind === "writing_task1" ? "Writing Task 1" : "Writing Task 2";
    } else if (r.attemptId) {
      const a = attMap.get(r.attemptId);
      if (!a || (mine && !mine.has(a.studentId))) continue;
      studentId = a.studentId;
      title = a.title;
      kind = `Пробный тест · ${(r.target ?? "").startsWith("speaking") ? "Speaking" : "Writing"}`;
    }
    if (!studentId) continue;
    visible.push({
      feedbackId: r.id,
      studentId,
      title,
      kind,
      publishedAt: r.publishedAt,
      demo: r.model === DEMO_MODEL,
      section: p.section,
      ai: p.ai,
      human: p.human,
      overallDiff: p.diff.overall,
    });
    if (visible.length >= (opts.limit ?? 10)) break;
  }

  const names = visible.length
    ? await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, [...new Set(visible.map((v) => v.studentId))]))
    : [];
  const nameMap = new Map(names.map((n) => [n.id, n.name]));
  const disagreements: Disagreement[] = visible.map(({ studentId, ...v }) => ({ ...v, studentName: nameMap.get(studentId) ?? "—" }));

  return { ...summary, disagreements };
}

/**
 * Точность по всей платформе: только школы, согласившиеся на анонимные агрегаты
 * (school.shareBenchmarks). Ни имён, ни названий школ — только числа.
 * Демо-пары не входят, если явно не попросить (предпросмотр в разработке).
 */
export async function platformAccuracy(opts: { includeDemo?: boolean; provider?: AiProvider } = {}) {
  const all = (await db
    .select(cols)
    .from(feedback)
    .innerJoin(school, eq(school.id, feedback.schoolId))
    .where(and(reviewed, eq(school.shareBenchmarks, true), opts.includeDemo ? undefined : notInArray(feedback.model, [DEMO_MODEL])))) as Row[];
  const rows = all.filter((r) => !opts.provider || providerLabel(r.model) === opts.provider);
  const pairs = rows.map(toPair);
  return { ...summarize(pairs), schools: new Set(rows.map((r) => r.schoolId)).size };
}

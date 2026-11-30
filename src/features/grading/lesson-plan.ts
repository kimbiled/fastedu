import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { assignment, feedback, group, lesson, submission, type FeedbackBody } from "@/lib/db/schema";
import { aiEnabled, textCall } from "@/features/ai/llm";
import { LESSON_PLAN_SYSTEM } from "./rubric";

const PROGRAM_LABEL = { ielts: "IELTS-style exam preparation", sat: "SAT-style exam preparation", general: "General English" } as const;

const CRITERION_LABEL: Record<string, string> = {
  TA: "Task Achievement", TR: "Task Response", CC: "Coherence & Cohesion", LR: "Lexical Resource",
  GRA: "Grammar", FC: "Fluency & Coherence", P: "Pronunciation",
};

/**
 * Слабые места группы по последним опубликованным оценкам: только средние баллы по
 * критериям и число оценок. Свободный текст (замечания, цитаты) в AI не уходит —
 * в нём могут быть персональные данные учеников.
 */
async function groupWeaknesses(groupId: string) {
  const rows = await db
    .select({ body: feedback.body })
    .from(feedback)
    .innerJoin(submission, eq(submission.id, feedback.submissionId))
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(and(eq(assignment.groupId, groupId), eq(feedback.status, "published"), isNotNull(feedback.body)))
    .orderBy(desc(feedback.publishedAt))
    .limit(40);
  const bodies = rows.map((r) => r.body).filter((b): b is FeedbackBody => Boolean(b) && !b!.summary?.startsWith("Демо-режим"));

  const sums = new Map<string, { total: number; n: number }>();
  for (const b of bodies) {
    for (const [k, v] of Object.entries(b.criteria ?? {})) {
      // Только известные критерии и числа: ключи тоже не должны нести произвольный текст.
      if (!(k in CRITERION_LABEL) || typeof v !== "number" || !Number.isFinite(v)) continue;
      const s = sums.get(k) ?? { total: 0, n: 0 };
      sums.set(k, { total: s.total + v, n: s.n + 1 });
    }
  }
  const criteria = [...sums.entries()]
    .map(([k, s]) => ({ key: k, avg: Math.round((s.total / s.n) * 10) / 10, n: s.n }))
    .sort((a, b) => a.avg - b.avg);
  return { count: bodies.length, criteria };
}

function demoPlan(topic: string, minutes: number, weak: string[]) {
  const a = Math.round(minutes * 0.15);
  const b = Math.round(minutes * 0.3);
  const c = Math.round(minutes * 0.35);
  const d = minutes - a - b - c;
  return [
    "> Демо-режим: AI не подключён (нет OPENAI_API_KEY). Это шаблон плана — отредактируйте его.",
    "",
    "## Цель урока",
    `Тема: ${topic}.`,
    "",
    "## Ход урока",
    `1. Разминка — ${a} мин`,
    `2. Разбор образца и языка — ${b} мин`,
    `3. Практика — ${c} мин`,
    `4. Обратная связь и итог — ${d} мин`,
    "",
    weak.length ? `## Слабые места группы\n${weak.map((w) => `- ${w}`).join("\n")}` : "",
    "",
    "## Домашнее задание",
    "—",
  ].join("\n");
}

/** Markdown-план урока. Сохраняет вызывающий (lesson.plan). */
export async function generateLessonPlan(lessonId: string): Promise<string> {
  const row = await db
    .select({ lesson, group })
    .from(lesson)
    .innerJoin(group, eq(group.id, lesson.groupId))
    .where(eq(lesson.id, lessonId))
    .then((r) => r[0]);
  if (!row) throw new Error(`grading: lesson ${lessonId} not found`);
  const { lesson: l, group: g } = row;
  const topic = l.topic?.trim() || "тема не указана";
  const weak = await groupWeaknesses(g.id);
  const weakLines = weak.criteria.map((c) => `${CRITERION_LABEL[c.key] ?? c.key}: средний балл ${c.avg} (оценок: ${c.n})`);

  // Согласие учеников не нужно: в AI уходят только агрегаты (средние баллы), не ПД.
  if (!aiEnabled()) return demoPlan(topic, l.durationMin, weakLines);

  // Только учебные данные группы: программа, уровень, тема и числовые средние по критериям.
  // Без имён и без свободного текста отзывов.
  const user = [
    `Course: ${PROGRAM_LABEL[g.program] ?? g.program}.`,
    `Group level: ${g.level || "not specified"}.`,
    `Lesson topic: ${topic}.`,
    `Lesson duration: ${l.durationMin} minutes (online, small group).`,
    "",
    weak.count
      ? [
          `Average band per criterion over the last ${weak.count} reviewed assignments of this group (weakest first):`,
          ...weak.criteria.map((c) => `- ${CRITERION_LABEL[c.key]}: ${c.avg} (scores: ${c.n})`),
        ].join("\n")
      : "No reviewed assignments yet: plan for typical weaknesses at this level.",
  ].join("\n");

  const { text } = await textCall({ role: "cheap", system: LESSON_PLAN_SYSTEM, user, effort: "medium", maxTokens: 8000, cacheKey: "fast-lesson-plan" });
  return text;
}

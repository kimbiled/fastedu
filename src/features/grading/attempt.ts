import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { feedback, test, testAttempt, type FeedbackBody } from "@/lib/db/schema";
import type { IeltsContent, SpeakingPart, TestContent, WritingTask } from "@/content/tests/types";
import { overallBand, speakingBand, writingBand } from "./bands";

export function ieltsParts(content: TestContent | undefined) {
  const c = content && content.exam !== "sat" ? (content as IeltsContent) : undefined;
  return {
    writing: new Map<string, WritingTask>((c?.writing?.tasks ?? []).map((t) => [t.id, t])),
    speaking: new Map<string, SpeakingPart>((c?.speaking?.parts ?? []).map((p) => [p.id, p])),
  };
}

export function speakingPrompt(p: SpeakingPart): string {
  const lines = [`IELTS-style Speaking Part ${p.part}.`];
  if (p.cueCard) lines.push(`Cue card: ${p.cueCard.topic}`, ...p.cueCard.points.map((x) => `- ${x}`));
  if (p.questions.length) lines.push("Questions:", ...p.questions.map((q, i) => `${i + 1}. ${q}`));
  return lines.join("\n");
}

/**
 * Если по всем Writing/Speaking-заданиям попытки есть опубликованная оценка —
 * считает баллы разделов, overall и ставит status "graded".
 * Идемпотентна: безопасно вызывать после каждой публикации.
 */
export async function finalizeAttemptIfComplete(attemptId: string, opts: { allowEmpty?: boolean } = {}): Promise<boolean> {
  const attempt = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  if (!attempt || attempt.status === "in_progress") return false;
  const t = await db.query.test.findFirst({ where: eq(test.id, attempt.testId), columns: { content: true } });
  if (!t || t.content.exam === "sat") return false;
  const parts = ieltsParts(t.content);

  const rows = await db
    .select({ target: feedback.target, status: feedback.status, body: feedback.body, source: feedback.source })
    .from(feedback)
    .where(eq(feedback.attemptId, attemptId))
    .orderBy(desc(feedback.publishedAt), desc(feedback.createdAt));

  const targets = [...new Set(rows.map((r) => r.target).filter((x): x is string => /^(writing|speaking)\./.test(x ?? "")))];
  if (!targets.length && !opts.allowEmpty) return false;
  const latest = new Map<string, FeedbackBody>();
  for (const target of targets) {
    // Опубликованная оценка преподавателя важнее AI; иначе — самая свежая опубликованная.
    const pubs = rows.filter((r) => r.target === target && r.status === "published" && r.body);
    const pub = pubs.find((r) => r.source === "teacher") ?? pubs[0];
    if (!pub) return false; // ещё не всё опубликовано
    latest.set(target, pub.body!);
  }

  let task1: number | undefined;
  let task2: number | undefined;
  const speakingParts: number[] = [];
  for (const [target, body] of latest) {
    const [section, id] = [target.slice(0, target.indexOf(".")), target.slice(target.indexOf(".") + 1)];
    if (section === "writing") {
      const kind = parts.writing.get(id)?.kind ?? ("TA" in body.criteria ? "task1" : "task2");
      if (kind === "task1") task1 = body.overall;
      else task2 = body.overall;
    } else {
      speakingParts.push(body.overall);
    }
  }

  const scores: Record<string, number> = { ...(attempt.scores ?? {}) };
  const w = writingBand(task1, task2);
  const s = speakingBand(speakingParts);
  if (w != null) scores.writing = w;
  if (s != null) scores.speaking = s;
  const overall = overallBand(scores);
  if (overall != null) scores.overall = overall;

  await db
    .update(testAttempt)
    .set({ scores, status: "graded" })
    .where(and(eq(testAttempt.id, attemptId), ne(testAttempt.status, "in_progress")));
  return true;
}

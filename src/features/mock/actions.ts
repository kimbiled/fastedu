"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { testAttempt } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { getMembership } from "@/lib/tenant";
import { consumeCredit, getTestFor, rootCtx, schoolCtx, startAccess, validAssignment } from "./access";
import { sectionsOf, stageAnswerKeys } from "./content";
import {
  beginStage,
  createAttempt,
  finishStage,
  getTest,
  markAudioPlayed,
  MockError,
  NO_CREDIT,
  readState,
  saveAnswers,
} from "./engine";
import type { BeginResult, SaveResult, StageKey, StageResult } from "./types";

/**
 * Server actions тренажёра. Доступны прямым POST — поэтому каждое действие
 * заново проверяет сессию, владельца попытки и (в школе) членство.
 */

export async function startAttemptAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const testId = String(formData.get("testId") ?? "");
  const scope = String(formData.get("scope") ?? "full");
  const ctx = slug ? await schoolCtx(slug) : await rootCtx();
  const t = await getTestFor(ctx, testId);
  const all = sectionsOf(t.content);
  const sections = scope === "full" ? all : all.filter((s) => s === scope);
  const asg = await validAssignment(ctx, String(formData.get("assignment") ?? "") || undefined, t.id);
  // Платный тест без плана школы (B2C, ученик без группы) — только по пробнику (test_credit).
  const access = await startAccess(ctx, t);
  const refused = `${ctx.base}/${t.id}?credit=none${asg ? `&assignment=${asg.id}` : ""}`;
  if (!access.free && access.credits <= 0) redirect(refused);
  // По домашке — одна попытка на ученика: createAttempt вернёт уже существующую.
  let id: string;
  try {
    id = await createAttempt({
      test: t,
      userId: ctx.userId,
      schoolId: ctx.schoolId,
      sections,
      assignmentId: asg?.id,
      chargeCredit: access.free ? undefined : (tx) => consumeCredit(tx, ctx, t.exam),
    });
  } catch (e) {
    // Пробник успел уйти на параллельный старт
    if (e instanceof MockError && e.message === NO_CREDIT) redirect(refused);
    throw e;
  }
  redirect(`${ctx.base}/attempts/${id}`);
}

const STAGES = new Set<StageKey>(["listening", "reading", "writing", "speaking", "rw.m1", "rw.m2", "math.m1", "math.m2"]);

/** Сессия + членство в школе попытки (если попытка школьная). Владельца проверяет движок. */
async function actor(attemptId: string): Promise<string> {
  const session = await getSession();
  if (!session) throw new MockError("Войдите заново");
  if (typeof attemptId !== "string" || attemptId.length > 64) throw new MockError("Попытка не найдена");
  const row = await db.query.testAttempt.findFirst({
    where: eq(testAttempt.id, attemptId),
    columns: { userId: true, schoolId: true },
  });
  if (!row || row.userId !== session.user.id) throw new MockError("Попытка не найдена");
  if (row.schoolId && !(await getMembership(row.schoolId, session.user.id))) throw new MockError("Нет доступа");
  return session.user.id;
}

/** Ключ раздела NUET/ЕНТ из файла теста. Что он есть в этой попытке, проверяет движок (currentStage). */
const SECTION_KEY = /^[a-z][a-z0-9_]{0,31}$/;

function stageKey(k: unknown): StageKey {
  if (typeof k !== "string" || !(STAGES.has(k as StageKey) || SECTION_KEY.test(k))) throw new MockError("Неизвестный раздел");
  return k as StageKey;
}

const fail = (e: unknown) => {
  if (e instanceof MockError) return { ok: false as const, error: e.message };
  console.error("[mock]", e);
  return { ok: false as const, error: "Ошибка сервера. Попробуйте ещё раз." };
};

export async function beginStageAction(attemptId: string, key: string): Promise<BeginResult> {
  try {
    const uid = await actor(attemptId);
    const r = await beginStage(attemptId, uid, stageKey(key));
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

export async function saveAnswersAction(attemptId: string, key: string, patch: unknown): Promise<SaveResult> {
  try {
    const uid = await actor(attemptId);
    const savedAt = await saveAnswers(attemptId, uid, stageKey(key), patch);
    return { ok: true, savedAt };
  } catch (e) {
    return fail(e);
  }
}

export async function finishStageAction(attemptId: string, key: string, patch: unknown): Promise<StageResult> {
  try {
    const uid = await actor(attemptId);
    await finishStage(attemptId, uid, stageKey(key), patch);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function markAudioPlayedAction(attemptId: string, partId: string): Promise<StageResult> {
  try {
    const uid = await actor(attemptId);
    await markAudioPlayed(attemptId, uid, String(partId));
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Флажки «вернуться позже» текущего раздела. Хранятся в test_attempt.state.flags[раздел],
 * чтобы пережить перезагрузку. Только вопросы этого раздела, только пока раздел открыт.
 */
export async function saveFlagsAction(attemptId: string, key: string, flags: unknown): Promise<StageResult> {
  try {
    const uid = await actor(attemptId);
    const k = stageKey(key);
    if (!Array.isArray(flags) || flags.length > 200 || flags.some((f) => typeof f !== "string" || f.length > 64))
      throw new MockError("Неверный формат");
    await db.transaction(async (tx) => {
      const [row] = await tx.select().from(testAttempt).where(eq(testAttempt.id, attemptId)).for("update");
      if (!row || row.userId !== uid) throw new MockError("Попытка не найдена");
      if (row.status !== "in_progress") throw new MockError("Попытка уже сдана");
      const state = readState(row);
      const st = state.stages[state.current];
      if (!st || st.key !== k) throw new MockError("Этот раздел уже закрыт");
      const t = await getTest(row.testId);
      if (!t) throw new MockError("Тест не найден");
      const allowed = stageAnswerKeys(t.content, st);
      const clean = [...new Set(flags as string[])].filter((f) => allowed.has(f));
      const prev = (state as { flags?: Record<string, string[]> }).flags ?? {};
      const next = { ...state, flags: { ...prev, [k]: clean } };
      await tx.update(testAttempt).set({ state: next }).where(eq(testAttempt.id, row.id));
    });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

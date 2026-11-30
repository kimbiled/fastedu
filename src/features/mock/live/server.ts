import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { consent, testAttempt, user } from "@/lib/db/schema";
import { CONSENT_VERSION } from "@/config/platform";
import type { IeltsContent } from "@/content/tests/types";
import { getMembership } from "@/lib/tenant";
import { pruneQuota, releaseQuota, takeQuota } from "@/lib/user-state";
import { isMinor } from "@/features/auth/server";
import { createRealtimeCall, hangupRealtimeCall } from "@/features/ai/openai";
import { describeError, liveExaminerMode, realtimeConfig } from "@/features/ai/llm";
import { getTest, readState, reconcile } from "../engine";
import { GRACE_SEC } from "../content";
import type { AttemptState } from "../types";
import { examinerInstructions, realtimeSession, type LivePart, type Speaker } from "./script";

/**
 * Живой AI-экзаменатор: доступ, создание звонка OpenAI Realtime, лимиты и журнал.
 *
 * Поток: браузер → POST /api/mock/attempts/<id>/live (SDP-предложение) → здесь проверки →
 * POST https://api.openai.com/v1/realtime/calls (ключ только у сервера) → SDP-ответ браузеру.
 * call_id остаётся на сервере: по дедлайну сервер сам кладёт трубку (hangup).
 *
 * Состояние — test_attempt.state.live (колонку в схеме не добавляли):
 *   sessions  — звонки: когда начат, дедлайн, когда и почему закончен;
 *   transcript — реплики экзаменатора и (если включено) ученика по частям — контекст для преподавателя.
 */

export class LiveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const NOT_CONFIGURED = "Живой экзаменатор не подключён";

export type LiveSessionRec = {
  id: string;
  mode: "real" | "fake";
  callId?: string;
  startedAt: string;
  deadline: string;
  endedAt?: string;
  endReason?: string;
};
export type LiveLine = { part: 0 | 1 | 2 | 3; role: Speaker; text: string; at: string };
export type LiveAttemptState = { sessions: LiveSessionRec[]; transcript: LiveLine[] };

export function liveOf(state: AttemptState | Record<string, unknown>): LiveAttemptState {
  const l = (state as { live?: Partial<LiveAttemptState> }).live;
  return { sessions: Array.isArray(l?.sessions) ? l.sessions : [], transcript: Array.isArray(l?.transcript) ? l.transcript : [] };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Квота: N сессий в сутки по Алматы на ученика (user_state, ключ quota:live:YYYY-MM-DD). */
function quotaKey(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return `quota:live:${day}`;
}

async function hasConsent(userId: string, kind: "cross_border_ai" | "parent_for_minor") {
  const row = await db.query.consent.findFirst({
    where: and(eq(consent.userId, userId), eq(consent.kind, kind), eq(consent.textVersion, CONSENT_VERSION), isNull(consent.revokedAt)),
    columns: { id: true },
  });
  return Boolean(row);
}

/**
 * Закон РК о ПД: голос в реальном времени уходит в OpenAI (США) — нужно согласие
 * «cross_border_ai» действующей версии; ученику до 18 — ещё и согласие родителя.
 */
export async function liveConsentProblem(userId: string): Promise<string | null> {
  if (!(await hasConsent(userId, "cross_border_ai")))
    return "Нужно согласие на передачу записей в AI-сервисы за пределами РК. Без него — запись ответов по частям.";
  const u = await db.query.user.findFirst({ where: eq(user.id, userId), columns: { birthDate: true } });
  if (isMinor(u?.birthDate) && !(await hasConsent(userId, "parent_for_minor")))
    return "До 18 лет нужно согласие родителя. Пока — запись ответов по частям.";
  return null;
}

/** Те же правила, что у загрузки записи Speaking: своя попытка, идёт, раздел Speaking открыт и не просрочен. */
async function openSpeaking(attemptId: string, userId: string) {
  await reconcile(attemptId);
  const row = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  if (!row || row.userId !== userId) throw new LiveError("Попытка не найдена", 404);
  if (row.schoolId && !(await getMembership(row.schoolId, userId))) throw new LiveError("Нет доступа", 403);
  if (row.status !== "in_progress") throw new LiveError("Попытка уже сдана", 409);
  const state = readState(row);
  const st = state.stages[state.current];
  if (!st || st.key !== "speaking") throw new LiveError("Раздел Speaking сейчас не открыт", 409);
  if (!st.startedAt || !st.deadline) throw new LiveError("Раздел ещё не начат", 409);
  const stageEnds = Date.parse(st.deadline);
  if (Date.now() > stageEnds + GRACE_SEC * 1000) throw new LiveError("Время раздела истекло", 409);
  const t = await getTest(row.testId);
  const parts = ((t?.content as IeltsContent | undefined)?.speaking?.parts ?? []).map(
    (p): LivePart => ({ id: p.id, part: p.part, questions: p.questions, cueCard: p.cueCard, prepSeconds: p.prepSeconds, speakSeconds: p.speakSeconds }),
  );
  if (!parts.length) throw new LiveError("В тесте нет Speaking", 409);
  return { row, parts, stageEnds };
}

/* ── Принудительное завершение по дедлайну ───────────────────────── */

const g = globalThis as unknown as { __liveHangups?: Map<string, ReturnType<typeof setTimeout>> };
const timers = (g.__liveHangups ??= new Map());

async function hangup(callId: string) {
  timers.delete(callId);
  try {
    await hangupRealtimeCall(callId);
  } catch (e) {
    console.warn("[live] hangup", callId, describeError(e));
  }
}

/** Таймер в процессе сервера. Страховка от закрытой вкладки; при рестарте сервера — sweep(). */
function scheduleHangup(callId: string, at: number) {
  const prev = timers.get(callId);
  if (prev) clearTimeout(prev);
  const t = setTimeout(() => void hangup(callId), Math.max(0, at - Date.now()));
  (t as { unref?: () => void }).unref?.();
  timers.set(callId, t);
}

/** Положить трубку всем незавершённым звонкам попытки (новая сессия, «Завершить», просрочка). */
async function closeSessions(tx: Tx, attemptId: string, reason: string, onlyExpired = false) {
  const [row] = await tx.select().from(testAttempt).where(eq(testAttempt.id, attemptId)).for("update");
  if (!row) return;
  const state = readState(row);
  const live = liveOf(state);
  const now = Date.now();
  const toHang: string[] = [];
  let changed = false;
  for (const s of live.sessions) {
    if (s.endedAt) continue;
    if (onlyExpired && Date.parse(s.deadline) > now) continue;
    s.endedAt = new Date(now).toISOString();
    s.endReason = reason;
    if (s.callId) toHang.push(s.callId);
    changed = true;
  }
  if (changed) await tx.update(testAttempt).set({ state: { ...state, live } }).where(eq(testAttempt.id, row.id));
  return toHang;
}

/** Просроченные звонки попытки (например, после рестарта сервера, когда таймер потерян). */
export async function sweepExpired(attemptId: string) {
  const ids = (await db.transaction((tx) => closeSessions(tx, attemptId, "time", true))) ?? [];
  await Promise.all(ids.map(hangup));
}

/* ── Начать / завершить ──────────────────────────────────────────── */

export type StartResult =
  | { mode: "real"; sdp: string; deadline: string; sessionId: string }
  | { mode: "fake"; deadline: string; sessionId: string };

export async function startLive(attemptId: string, userId: string, offerSdp: string | null): Promise<StartResult> {
  const mode = liveExaminerMode();
  if (!mode) throw new LiveError(NOT_CONFIGURED, 503);
  const { parts, stageEnds } = await openSpeaking(attemptId, userId);
  const cfg = realtimeConfig();

  // Демо-сценарий без сети: голос никуда не уходит — согласие и квота не нужны.
  if (mode === "real") {
    const problem = await liveConsentProblem(userId);
    if (problem) throw new LiveError(problem, 403);
    if (!offerSdp || !offerSdp.startsWith("v=")) throw new LiveError("Нет SDP-предложения", 400);
  }

  const now = Date.now();
  const deadline = Math.min(now + cfg.maxMin * 60_000, stageEnds);
  if (deadline - now < 60_000) throw new LiveError("До конца раздела меньше минуты — запишите ответы по частям", 409);

  // Предыдущий звонок этой попытки (переподключение) — завершаем.
  const old = (await db.transaction((tx) => closeSessions(tx, attemptId, "replaced"))) ?? [];
  await Promise.all(old.map(hangup));

  const qKey = quotaKey();
  let answerSdp: string | null = null;
  let callId: string | null = null;
  if (mode === "real") {
    const q = await takeQuota(userId, qKey, cfg.dailyLimit);
    if (!q.ok) throw new LiveError(`Лимит живых экзаменов на сегодня исчерпан (${cfg.dailyLimit} в день). Запишите ответы по частям.`, 429);
    void pruneQuota(userId, "quota:live:", qKey).catch(() => {});
    try {
      const session = realtimeSession({
        model: cfg.model,
        voice: cfg.voice,
        transcribeModel: cfg.transcribeModel,
        instructions: examinerInstructions(parts, { maxMin: Math.round((deadline - now) / 60_000) }),
      });
      ({ answerSdp, callId } = await createRealtimeCall(offerSdp!, session));
    } catch (e) {
      await releaseQuota(userId, qKey).catch(() => {});
      console.error("[live] create call", describeError(e));
      throw new LiveError(`Не удалось подключить экзаменатора: ${describeError(e)}`, 502);
    }
    // +GRACE: прощальная фраза успевает прозвучать; клиент сам завершает по своему таймеру раньше.
    if (callId) scheduleHangup(callId, deadline + GRACE_SEC * 1000);
  }

  const rec: LiveSessionRec = {
    id: crypto.randomUUID(),
    mode,
    ...(callId ? { callId } : {}),
    startedAt: new Date(now).toISOString(),
    deadline: new Date(deadline).toISOString(),
  };
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(testAttempt).where(eq(testAttempt.id, attemptId)).for("update");
    if (!row) return;
    const state = readState(row);
    const live = liveOf(state);
    live.sessions = [...live.sessions, rec].slice(-20);
    await tx.update(testAttempt).set({ state: { ...state, live } }).where(eq(testAttempt.id, row.id));
  });

  return mode === "real"
    ? { mode, sdp: answerSdp!, deadline: rec.deadline, sessionId: rec.id }
    : { mode, deadline: rec.deadline, sessionId: rec.id };
}

/** Завершить сессию (кнопка «Завершить», конец теста, сбой связи). Права — как у старта, без проверки времени. */
export async function endLive(attemptId: string, userId: string, reason: string) {
  const row = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId), columns: { userId: true } });
  if (!row || row.userId !== userId) throw new LiveError("Попытка не найдена", 404);
  const ids = (await db.transaction((tx) => closeSessions(tx, attemptId, reason.slice(0, 40)))) ?? [];
  await Promise.all(ids.map(hangup));
}

/* ── Журнал разговора ───────────────────────────────────────────── */

const MAX_LINES = 400;
const MAX_TEXT = 2000;

/** Дописать реплики (браузер присылает пачками). Только пока раздел Speaking открыт. */
export async function appendTranscript(attemptId: string, userId: string, lines: unknown) {
  if (!Array.isArray(lines) || lines.length > 100) throw new LiveError("Неверный формат", 400);
  const clean: LiveLine[] = [];
  for (const l of lines as Record<string, unknown>[]) {
    const part = Number(l?.part);
    const role = l?.role;
    const text = typeof l?.text === "string" ? l.text.trim().slice(0, MAX_TEXT) : "";
    const at = typeof l?.at === "number" && Number.isFinite(l.at) ? new Date(l.at) : new Date();
    if (![0, 1, 2, 3].includes(part) || (role !== "examiner" && role !== "student") || !text) continue;
    clean.push({ part: part as LiveLine["part"], role, text, at: at.toISOString() });
  }
  if (!clean.length) return;
  await openSpeaking(attemptId, userId);
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(testAttempt).where(eq(testAttempt.id, attemptId)).for("update");
    if (!row || row.userId !== userId || row.status !== "in_progress") return;
    const state = readState(row);
    const live = liveOf(state);
    live.transcript = [...live.transcript, ...clean].slice(-MAX_LINES);
    await tx.update(testAttempt).set({ state: { ...state, live } }).where(eq(testAttempt.id, row.id));
  });
}

/** Реплики разговора по части (для преподавателя и результатов). Приветствие (part 0) — к Part 1. */
export function liveTranscriptFor(state: Record<string, unknown>, part: 1 | 2 | 3): LiveLine[] {
  return liveOf(state).transcript.filter((l) => (l.part === 0 ? 1 : l.part) === part);
}

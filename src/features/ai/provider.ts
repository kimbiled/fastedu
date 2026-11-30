import "server-only";
import { getSttProvider } from "./stt";

/**
 * Какой AI-провайдер проверяет работы и пишет планы уроков.
 *
 *   AI_PROVIDER=openai|anthropic — явный выбор (если ключа выбранного провайдера нет → демо-режим);
 *   иначе OPENAI_API_KEY → openai (основной AI платформы);
 *   иначе ANTHROPIC_API_KEY → anthropic (необязательный, для сравнения качества);
 *   иначе null — демо-режим, данные никуда не уходят.
 *
 * Env читается при каждом вызове (не кэшируется): scripts/grading-eval.ts переключает
 * провайдера флагом --provider до первого запроса.
 */

export type AiProvider = "openai" | "anthropic";

export const PROVIDERS: AiProvider[] = ["openai", "anthropic"];

const KEY_ENV: Record<AiProvider, string> = { openai: "OPENAI_API_KEY", anthropic: "ANTHROPIC_API_KEY" };

export function providerKeyEnv(p: AiProvider) {
  return KEY_ENV[p];
}

export function hasKey(p: AiProvider) {
  return Boolean(process.env[KEY_ENV[p]]?.trim());
}

let warned = false;

export function aiProvider(): AiProvider | null {
  const forced = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (forced === "openai" || forced === "anthropic") {
    if (hasKey(forced)) return forced;
    if (!warned) {
      warned = true;
      console.warn(`[ai] AI_PROVIDER=${forced}, но ${KEY_ENV[forced]} не задан — демо-режим`);
    }
    return null;
  }
  if (forced && forced !== "demo" && !warned) {
    warned = true;
    console.warn(`[ai] неизвестный AI_PROVIDER=${forced} — выбираю по ключам`);
  }
  if (forced === "demo") return null;
  if (hasKey("openai")) return "openai";
  if (hasKey("anthropic")) return "anthropic";
  return null;
}

/**
 * ЕДИНСТВЕННОЕ место, где решается, уйдут ли данные ученика во внешний AI за пределами РК
 * (закон РК о ПД, ст. 16 — нужно согласие «cross_border_ai»).
 *
 *   text  — текст эссе/расшифровки уходит в LLM-провайдера проверки;
 *   audio — запись голоса уходит в распознавание речи (и затем текст — в LLM);
 *   live  — голос в реальном времени уходит в OpenAI Realtime (живой экзаменатор).
 *
 * Планы уроков сюда не относятся: в них уходят только средние баллы группы (не ПД).
 */
export function externalAiConfigured(kind: "text" | "audio" | "live" = "text"): boolean {
  if (kind === "live") return hasKey("openai");
  if (aiProvider() !== null) return true;
  return kind === "audio" && getSttProvider() !== null;
}

/** Роли моделей: проверка, повтор при невалидном ответе, дешёвые задачи (план урока). */
export type ModelRole = "grading" | "gradingHard" | "cheap";

/**
 * Модели по умолчанию — проверено по https://developers.openai.com/api/docs/models и
 * https://developers.openai.com/api/docs/pricing (2026-11-26):
 *   gpt-6.2-sol   $2 / $10 за 1M токенов (вход / выход) — «модель на каждый день»;
 *   gpt-6.2-astra $8 / $40 — самая сильная, для повтора трудных случаев;
 *   gpt-6-luna    $0.10 / $0.50 — дешёвая для массовых задач.
 */
export function modelFor(provider: AiProvider, role: ModelRole): string {
  if (provider === "openai") {
    if (role === "grading") return process.env.OPENAI_GRADING_MODEL || "gpt-6.2-sol";
    if (role === "gradingHard") return process.env.OPENAI_GRADING_RETRY_MODEL || "gpt-6.2-astra";
    return process.env.OPENAI_LESSON_MODEL || "gpt-6-luna";
  }
  if (role === "grading") return process.env.GRADING_MODEL || "claude-sonnet-5-5";
  if (role === "gradingHard") return process.env.GRADING_HARD_MODEL || "claude-opus-5-5";
  return process.env.AI_CHEAP_MODEL || "claude-haiku-5-5";
}

/** "openai:gpt-6.2-sol" — так модель пишется в feedback.model. */
export function qualifiedModel(provider: AiProvider, model: string) {
  return `${provider}:${model}`;
}

/**
 * Провайдер по feedback.model. Старые записи без префикса: «claude-…» → anthropic, «gpt-…» → openai.
 * "demo", "rule", "demo-seed" — не AI → null.
 */
export function providerOfModel(model: string | null | undefined): AiProvider | null {
  if (!model) return null;
  const [head] = model.split(":", 1);
  if (model.includes(":") && (head === "openai" || head === "anthropic")) return head;
  if (/^claude-/.test(model)) return "anthropic";
  if (/^(gpt-|o\d)/.test(model)) return "openai";
  return null;
}

/* ── Живой экзаменатор (OpenAI Realtime) ─────────────────────────── */

/**
 * Модель и голос живого экзаменатора. Цены (https://developers.openai.com/api/docs/pricing, 2026-11-26),
 * за 1M аудиотокенов вход / выход: gpt-realtime-2.1 — $32 / $64; gpt-realtime-2.1-mini — $10 / $20.
 * По умолчанию полная модель: в пробных сессиях mini «думал вслух» («Let me think…») и задавал
 * несколько вопросов за раз; полная держала роль экзаменатора чисто.
 */
export function realtimeConfig() {
  const num = (v: string | undefined, d: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : d;
  };
  return {
    model: process.env.REALTIME_MODEL || "gpt-realtime-2.1",
    voice: process.env.REALTIME_VOICE || "marin",
    /** Расшифровка речи ученика для контекста преподавателю. "off" — выключить. */
    transcribeModel: process.env.REALTIME_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
    maxMin: num(process.env.REALTIME_MAX_MIN, 16, 3, 30),
    dailyLimit: Math.round(num(process.env.REALTIME_DAILY_LIMIT, 3, 1, 50)),
  };
}

/**
 * Как показывать живого экзаменатора:
 *   "real" — OPENAI_API_KEY и REALTIME_ENABLED=1;
 *   "fake" — REALTIME_FAKE=1 вне прода: сценарий без сети (для показа экрана и тестов);
 *   null   — выключен, обычная запись по частям.
 */
export function liveExaminerMode(): "real" | "fake" | null {
  if (process.env.REALTIME_FAKE === "1" && process.env.NODE_ENV !== "production") return "fake";
  if (process.env.REALTIME_ENABLED === "1" && hasKey("openai")) return "real";
  return null;
}

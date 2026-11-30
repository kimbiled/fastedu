import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";

/**
 * Клиент Claude (Anthropic) — НЕОБЯЗАТЕЛЬНЫЙ провайдер: основной AI платформы — OpenAI.
 * Модули платформы вызывают провайдер-нейтральные функции из ./llm (structuredCall,
 * textCall, describeError, aiEnabled) — они выбирают провайдера по AI_PROVIDER и ключам.
 * Экспорты ниже сохранены для обратной совместимости и для сравнения провайдеров
 * (scripts/grading-eval.ts --provider anthropic).
 *
 * Нет ANTHROPIC_API_KEY → getClaude() возвращает null.
 *
 * ПРИВАТНОСТЬ (закон РК о ПД, ст. 16): в модель уходит ТОЛЬКО текст задания
 * и текст/расшифровка ученика. Никаких имён, email, телефонов, названий школ.
 */

export const MODELS = {
  /** Проверка Writing/Speaking. */
  grading: process.env.GRADING_MODEL || "claude-sonnet-5-5",
  /** Повтор для трудных случаев: ответ не прошёл валидацию или отказ. */
  gradingHard: process.env.GRADING_HARD_MODEL || "claude-opus-5-5",
  /** Дешёвые задачи: план урока. */
  cheap: process.env.AI_CHEAP_MODEL || "claude-haiku-5-5",
} as const;

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

let cached: Anthropic | null | undefined;

export function getClaude(): Anthropic | null {
  if (cached !== undefined) return cached;
  cached = process.env.ANTHROPIC_API_KEY ? new Anthropic({ maxRetries: 3 }) : null;
  return cached;
}

/** Только Anthropic. Для «включён ли AI вообще» — aiEnabled() из ./llm. */
export function aiEnabled() {
  return getClaude() !== null;
}

/** Серверный fallback при отказе классификатора есть у Sonnet/Opus 5.5, но не у Haiku. */
function fallbackParams(model: string) {
  return /^claude-(sonnet|opus)-/.test(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : {};
}

export class AiOutputError extends Error {}

/**
 * Один запрос со структурированным ответом (JSON Schema из zod).
 * Статичный system-промпт (рубрика) кэшируется: он одинаков для всех работ.
 */
export async function structuredCall<S extends z.ZodType>(opts: {
  model: string;
  system: string;
  user: string;
  schema: S;
  effort?: Effort;
  maxTokens?: number;
}): Promise<{ data: z.infer<S>; model: string; usage: Anthropic.Beta.BetaUsage }> {
  const claude = getClaude();
  if (!claude) throw new Error("AI не подключён (нет ANTHROPIC_API_KEY)");
  const res = await claude.beta.messages.parse({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 16000,
    ...fallbackParams(opts.model),
    system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: opts.user }],
    output_config: { format: betaZodOutputFormat(opts.schema), effort: opts.effort ?? "high" },
  });
  if (res.stop_reason === "refusal") throw new AiOutputError("Модель отказалась отвечать (refusal)");
  if (res.stop_reason === "max_tokens") throw new AiOutputError("Ответ модели обрезан (max_tokens)");
  if (!res.parsed_output) throw new AiOutputError("Ответ модели не прошёл проверку схемы");
  return { data: res.parsed_output as z.infer<S>, model: res.model, usage: res.usage };
}

/** Обычный текстовый ответ (markdown). */
export async function textCall(opts: {
  model: string;
  system: string;
  user: string;
  effort?: Effort;
  maxTokens?: number;
}): Promise<{ text: string; model: string }> {
  const claude = getClaude();
  if (!claude) throw new Error("AI не подключён (нет ANTHROPIC_API_KEY)");
  const res = await claude.beta.messages.create({
    model: opts.model,
    max_tokens: opts.maxTokens ?? 16000,
    ...fallbackParams(opts.model),
    system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: opts.user }],
    output_config: { effort: opts.effort ?? "medium" },
  });
  if (res.stop_reason === "refusal") throw new AiOutputError("Модель отказалась отвечать (refusal)");
  const text = res.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim();
  if (!text) throw new AiOutputError("Пустой ответ модели");
  return { text, model: res.model };
}

/** Короткое описание ошибки для feedback.error (без стектрейса). */
export function describeError(e: unknown): string {
  if (e instanceof Anthropic.RateLimitError) return "Лимит запросов к AI, попробуйте позже";
  if (e instanceof Anthropic.AuthenticationError) return "Неверный ключ ANTHROPIC_API_KEY";
  if (e instanceof Anthropic.APIError) return `AI API ${e.status ?? ""}: ${e.message}`.slice(0, 500);
  if (e instanceof Error) return e.message.slice(0, 500);
  return String(e).slice(0, 500);
}

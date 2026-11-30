import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type * as z from "zod/v4";
import { AiOutputError, structuredCall as claudeStructured, textCall as claudeText, type Effort } from "./claude";
import { describeOpenAIError, OpenAIApiError, OpenAIOutputError, openaiStructured, openaiText, type OpenAIEffort } from "./openai";
import { aiProvider, modelFor, providerKeyEnv, qualifiedModel, type AiProvider, type ModelRole } from "./provider";

/**
 * Провайдер-нейтральный вызов LLM. Модули платформы (grading, lesson-plan, скрипты)
 * вызывают только это — какой провайдер ответит, решает src/features/ai/provider.ts.
 *
 * ПРИВАТНОСТЬ (закон РК о ПД, ст. 16): в модель уходит ТОЛЬКО текст задания и текст/расшифровка
 * ученика. Никаких имён, email, телефонов, названий школ. Перед отправкой работ ученика
 * вызывающий проверяет согласие (assertAiConsent в src/features/grading).
 *
 * Возвращаемая model — «провайдер:модель» (openai:gpt-6.2-sol), она пишется в feedback.model,
 * чтобы страница точности могла сравнивать провайдеров.
 */

export type { AiProvider, ModelRole } from "./provider";
export { aiProvider, externalAiConfigured, modelFor, providerOfModel, liveExaminerMode, realtimeConfig } from "./provider";
export type { Effort } from "./claude";

export function aiEnabled() {
  return aiProvider() !== null;
}

const EFFORTS = new Set<OpenAIEffort>(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);

/** OPENAI_GRADING_EFFORT — глубина рассуждения при проверке (reasoning.effort). Пусто — high. */
function gradingEffort(): OpenAIEffort | undefined {
  const v = process.env.OPENAI_GRADING_EFFORT?.trim() as OpenAIEffort | undefined;
  return v && EFFORTS.has(v) ? v : undefined;
}

function need(provider?: AiProvider | null): AiProvider {
  const p = provider ?? aiProvider();
  if (!p) throw new Error("AI не подключён (нет OPENAI_API_KEY)");
  return p;
}

type CallOpts = {
  /** Конкретная модель (без префикса). По умолчанию — модель роли. */
  model?: string;
  role?: ModelRole;
  /** Для скриптов сравнения; по умолчанию — aiProvider(). */
  provider?: AiProvider;
  system: string;
  user: string;
  effort?: Effort;
  maxTokens?: number;
  /** Ключ кэша промпта (OpenAI). Одинаковый для одной рубрики. */
  cacheKey?: string;
};

export async function structuredCall<S extends z.ZodType>(
  opts: CallOpts & { schema: S; schemaName?: string },
): Promise<{ data: z.infer<S>; model: string; provider: AiProvider }> {
  const provider = need(opts.provider);
  const model = opts.model ?? modelFor(provider, opts.role ?? "grading");
  if (provider === "openai") {
    const r = await openaiStructured({ ...opts, model, effort: gradingEffort() ?? opts.effort ?? "high" });
    return { data: r.data, model: qualifiedModel("openai", r.model || model), provider };
  }
  const r = await claudeStructured({ ...opts, model });
  return { data: r.data, model: qualifiedModel("anthropic", r.model || model), provider };
}

export async function textCall(opts: CallOpts): Promise<{ text: string; model: string; provider: AiProvider }> {
  const provider = need(opts.provider);
  const model = opts.model ?? modelFor(provider, opts.role ?? "cheap");
  if (provider === "openai") {
    const r = await openaiText({ ...opts, model, effort: opts.effort ?? "medium" });
    return { text: r.text, model: qualifiedModel("openai", r.model || model), provider };
  }
  const r = await claudeText({ ...opts, model });
  return { text: r.text, model: qualifiedModel("anthropic", r.model || model), provider };
}

/** Ошибка API (сеть, ключ, лимиты, 4xx/5xx) — сменой модели не лечится. */
export function isApiError(e: unknown) {
  return e instanceof OpenAIApiError || e instanceof Anthropic.APIError;
}

/** Модель ответила, но ответ негоден (отказ, обрезан, не по схеме) — можно повторить сильной моделью. */
export function isOutputError(e: unknown) {
  return e instanceof OpenAIOutputError || e instanceof AiOutputError;
}

/** Короткое описание ошибки по-русски для feedback.error (без стектрейса и ключей). */
export function describeError(e: unknown): string {
  if (e instanceof OpenAIApiError) return describeOpenAIError(e);
  if (e instanceof Anthropic.RateLimitError) return "Лимит запросов к Anthropic, попробуйте позже";
  if (e instanceof Anthropic.AuthenticationError) return `Неверный ключ ${providerKeyEnv("anthropic")}`;
  if (e instanceof Anthropic.APIError) return `Anthropic API ${e.status ?? ""}: ${e.message}`.slice(0, 500);
  if (e instanceof Error) return e.message.slice(0, 500);
  return String(e).slice(0, 500);
}

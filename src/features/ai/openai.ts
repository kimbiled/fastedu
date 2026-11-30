import "server-only";
import * as z from "zod";

/**
 * OpenAI через обычный fetch (без пакета `openai`: нам нужны 3 эндпоинта, а свой
 * тонкий клиент проще проверить и он не тянет зависимость).
 *
 *   Responses API:  POST https://api.openai.com/v1/responses
 *     https://developers.openai.com/api/reference/resources/responses/methods/create
 *     Структурированный ответ — text.format { type: "json_schema", strict: true }:
 *     https://developers.openai.com/api/docs/guides/structured-outputs
 *   Realtime (живой экзаменатор) — «единый интерфейс»: сервер отправляет SDP браузера и
 *     конфигурацию сессии в POST /v1/realtime/calls, браузер получает только SDP-ответ:
 *     https://developers.openai.com/api/docs/guides/realtime-webrtc
 *     Завершение звонка с сервера: POST /v1/realtime/calls/{call_id}/hangup
 *     https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/hangup
 *
 * Ключ OPENAI_API_KEY живёт только на сервере. store: false — ответы не хранятся у OpenAI
 * для повторного использования (по умолчанию Responses API их хранит).
 */

const BASE = "https://api.openai.com/v1";

export class OpenAIApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string | null,
    readonly type?: string | null,
  ) {
    super(message);
    this.name = "OpenAIApiError";
  }
}

/** Ответ модели есть, но не годится (отказ, обрезан, не прошёл схему) — лечится повтором на другой модели. */
export class OpenAIOutputError extends Error {}

function apiKey() {
  const k = process.env.OPENAI_API_KEY?.trim();
  if (!k) throw new OpenAIApiError(0, "AI не подключён (нет OPENAI_API_KEY)", "no_key");
  return k;
}

const RETRY_STATUS = new Set([408, 409, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function toApiError(res: Response): Promise<OpenAIApiError> {
  const raw = await res.text().catch(() => "");
  try {
    const j = JSON.parse(raw) as { error?: { message?: string; code?: string | null; type?: string | null } };
    if (j.error) return new OpenAIApiError(res.status, j.error.message ?? `HTTP ${res.status}`, j.error.code, j.error.type);
  } catch {
    /* не JSON */
  }
  return new OpenAIApiError(res.status, raw.slice(0, 300) || `HTTP ${res.status}`);
}

/**
 * fetch с повторами: 429 (кроме исчерпанного баланса), 5xx, сеть, таймаут.
 * Экспоненциальная пауза 1 → 2 → 4 с (или Retry-After, если он короче 20 с).
 */
async function request(path: string, init: RequestInit & { timeoutMs?: number; retries?: number }): Promise<Response> {
  const retries = init.retries ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${apiKey()}`, ...init.headers },
        signal: AbortSignal.timeout(init.timeoutMs ?? 120_000),
      });
      if (res.ok) return res;
      const err = await toApiError(res);
      // Нет денег на счёте — повтор не поможет.
      if (!RETRY_STATUS.has(res.status) || err.code === "insufficient_quota" || attempt === retries) throw err;
      lastErr = err;
      const ra = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(ra) && ra > 0 && ra < 20 ? ra * 1000 : 1000 * 2 ** attempt);
    } catch (e) {
      if (e instanceof OpenAIApiError) throw e;
      // Сеть / таймаут
      lastErr = e;
      if (attempt === retries) break;
      await sleep(1000 * 2 ** attempt);
    }
  }
  if (lastErr instanceof OpenAIApiError) throw lastErr;
  const name = lastErr instanceof Error ? lastErr.name : "";
  throw new OpenAIApiError(0, name === "TimeoutError" ? "Таймаут запроса к OpenAI" : "Нет связи с OpenAI", "network");
}

/* ── zod → JSON Schema для strict structured outputs ─────────────── */

type Json = Record<string, unknown>;

/**
 * Strict-режим требует: у каждого объекта additionalProperties: false и ВСЕ свойства в required
 * (необязательное поле делается nullable). zod v4 уже ставит additionalProperties: false.
 */
export function strictJsonSchema(schema: z.ZodType): Json {
  const js = z.toJSONSchema(schema, { target: "draft-7", io: "output" }) as Json;
  delete js.$schema;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const n = { ...(node as Json) };
    for (const k of Object.keys(n)) n[k] = walk(n[k]);
    if (n.type === "object" && n.properties && typeof n.properties === "object") {
      const props = n.properties as Json;
      const req = new Set((n.required as string[] | undefined) ?? []);
      for (const k of Object.keys(props)) if (!req.has(k)) props[k] = { anyOf: [props[k], { type: "null" }] };
      n.required = Object.keys(props);
      n.additionalProperties = false;
    }
    return n;
  };
  return walk(js) as Json;
}

/** null на месте необязательного поля → поле отсутствует (обратная сторона strictJsonSchema). */
function dropNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(dropNulls);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v as Json).filter(([, x]) => x !== null).map(([k, x]) => [k, dropNulls(x)]));
}

/* ── Responses API ───────────────────────────────────────────────── */

export type OpenAIEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

type ResponsesOut = {
  model: string;
  status: "completed" | "incomplete" | "failed" | "in_progress" | "cancelled" | "queued";
  incomplete_details?: { reason?: string } | null;
  error?: { message?: string; code?: string } | null;
  output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
  usage?: { input_tokens: number; output_tokens: number; input_tokens_details?: { cached_tokens?: number } };
};

export type OpenAIUsage = { inputTokens: number; outputTokens: number; cachedTokens: number };

async function responses(body: Json, timeoutMs?: number): Promise<{ text: string; model: string; usage: OpenAIUsage }> {
  const res = await request("/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ store: false, ...body }),
    timeoutMs,
  });
  const j = (await res.json()) as ResponsesOut;
  if (j.status === "incomplete") {
    const reason = j.incomplete_details?.reason ?? "unknown";
    throw new OpenAIOutputError(reason === "max_output_tokens" ? "Ответ модели обрезан (max_output_tokens)" : `Ответ модели не завершён (${reason})`);
  }
  if (j.status === "failed") throw new OpenAIApiError(500, j.error?.message ?? "Ответ модели завершился ошибкой", j.error?.code);
  const parts = (j.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
  const refusal = parts.find((p) => p.type === "refusal");
  if (refusal) throw new OpenAIOutputError(`Модель отказалась отвечать (refusal): ${(refusal.refusal ?? "").slice(0, 200)}`);
  const text = parts
    .filter((p) => p.type === "output_text")
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  return {
    text,
    model: j.model,
    usage: {
      inputTokens: j.usage?.input_tokens ?? 0,
      outputTokens: j.usage?.output_tokens ?? 0,
      cachedTokens: j.usage?.input_tokens_details?.cached_tokens ?? 0,
    },
  };
}

/**
 * Структурированный ответ. system → instructions (статичная рубрика; OpenAI кэширует
 * одинаковый префикс автоматически, prompt_cache_key группирует запросы одной рубрики).
 */
export async function openaiStructured<S extends z.ZodType>(opts: {
  model: string;
  system: string;
  user: string;
  schema: S;
  schemaName?: string;
  effort?: OpenAIEffort;
  maxTokens?: number;
  cacheKey?: string;
}): Promise<{ data: z.infer<S>; model: string; usage: OpenAIUsage }> {
  const out = await responses({
    model: opts.model,
    instructions: opts.system,
    input: opts.user,
    reasoning: { effort: opts.effort ?? "medium" },
    max_output_tokens: opts.maxTokens ?? 16000,
    ...(opts.cacheKey ? { prompt_cache_key: opts.cacheKey } : {}),
    text: { format: { type: "json_schema", name: opts.schemaName ?? "result", strict: true, schema: strictJsonSchema(opts.schema) } },
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(out.text);
  } catch {
    throw new OpenAIOutputError("Ответ модели не JSON");
  }
  const r = opts.schema.safeParse(dropNulls(parsed));
  if (!r.success) throw new OpenAIOutputError("Ответ модели не прошёл проверку схемы");
  return { data: r.data as z.infer<S>, model: out.model, usage: out.usage };
}

/** Обычный текстовый ответ (markdown). */
export async function openaiText(opts: {
  model: string;
  system: string;
  user: string;
  effort?: OpenAIEffort;
  maxTokens?: number;
  cacheKey?: string;
}): Promise<{ text: string; model: string; usage: OpenAIUsage }> {
  const out = await responses({
    model: opts.model,
    instructions: opts.system,
    input: opts.user,
    reasoning: { effort: opts.effort ?? "medium" },
    max_output_tokens: opts.maxTokens ?? 16000,
    ...(opts.cacheKey ? { prompt_cache_key: opts.cacheKey } : {}),
  });
  if (!out.text) throw new OpenAIOutputError("Пустой ответ модели");
  return out;
}

/* ── Realtime: звонок WebRTC через сервер ────────────────────────── */

/**
 * Создать звонок: SDP-предложение браузера + конфигурация сессии → SDP-ответ и call_id.
 * Браузер не получает ни ключ, ни эфемерный токен: только SDP. Медиа идёт напрямую
 * браузер ↔ OpenAI по WebRTC. call_id остаётся у нас, чтобы сервер мог положить трубку
 * по истечении лимита времени.
 */
export async function createRealtimeCall(offerSdp: string, session: Json): Promise<{ answerSdp: string; callId: string | null }> {
  const fd = new FormData();
  fd.set("sdp", offerSdp);
  fd.set("session", JSON.stringify(session));
  const res = await request("/realtime/calls", { method: "POST", body: fd, timeoutMs: 20_000, retries: 1 });
  const answerSdp = await res.text();
  const loc = res.headers.get("location") ?? "";
  const callId = loc.split("/").filter(Boolean).pop() ?? null;
  return { answerSdp, callId: callId && /^[A-Za-z0-9_-]{4,128}$/.test(callId) ? callId : null };
}

/** Положить трубку. 404 — звонка уже нет (это не ошибка). */
export async function hangupRealtimeCall(callId: string): Promise<boolean> {
  try {
    await request(`/realtime/calls/${encodeURIComponent(callId)}/hangup`, { method: "POST", timeoutMs: 10_000, retries: 1 });
    return true;
  } catch (e) {
    if (e instanceof OpenAIApiError && e.status === 404) return false;
    throw e;
  }
}

/* ── Ошибки по-русски ────────────────────────────────────────────── */

export function describeOpenAIError(e: OpenAIApiError): string {
  if (e.code === "no_key") return "AI не подключён (нет OPENAI_API_KEY)";
  if (e.code === "network") return e.message;
  if (e.status === 401) return "Неверный или отозванный ключ OPENAI_API_KEY";
  if (e.status === 403) return "У ключа OpenAI нет доступа к этой модели или проекту";
  if (e.code === "insufficient_quota") return "Закончился баланс или лимит расходов OpenAI — пополните счёт или поднимите лимит в настройках проекта";
  if (e.status === 429) return "Лимит запросов к OpenAI, попробуйте позже";
  if (e.status === 404) return `OpenAI: модель или ресурс не найдены (${e.message})`.slice(0, 500);
  if (e.status >= 500) return "Сервис OpenAI временно недоступен, попробуйте позже";
  return `OpenAI API ${e.status || ""}: ${e.message}`.slice(0, 500);
}

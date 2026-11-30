import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { Channel } from "@/lib/db/schema";

/**
 * Провайдеры исходящих сообщений. Все — обычный fetch, без SDK.
 *
 *   console   — разработка: печать в консоль сервера + строка в .data/outbox.jsonl
 *   telegram  — Bot API sendMessage (TELEGRAM_BOT_TOKEN)
 *   whatsapp  — WhatsApp Cloud API (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID)
 *
 * Закон РК о ПД: Telegram и Meta — зарубежные сервисы. Отправлять минимум:
 * имя (без фамилии), числа, короткий текст. Никаких эссе, телефонов, email.
 */

export type Template = {
  /** Имя шаблона в WhatsApp Manager (одобренный Meta). */
  name: string;
  /** Код языка шаблона: ru, kk. */
  lang: string;
  /** Параметры тела {{1}}, {{2}}, … — строки без переводов строк (требование Meta). */
  params: string[];
};

export type OutboundMessage = {
  channel: Channel;
  /** whatsapp/sms — телефон E.164 (+77011234567); telegram — chat_id. */
  to: string;
  text: string;
  link?: string;
  template?: Template;
};

export type SendResult = { ok: true; channel: Channel; externalId: string } | { ok: false; channel: Channel; error: string };

const isProd = () => process.env.NODE_ENV === "production";

export function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}
export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/**
 * Каким каналом реально уйдёт сообщение. Без ключей вне прода — console
 * (в журнале message_log так и записывается). В проде без ключей — ошибка, не тихая подмена.
 */
export function effectiveChannel(channel: Channel): Channel | null {
  if (channel === "console") return "console";
  const ok = channel === "telegram" ? telegramConfigured() : channel === "whatsapp" ? whatsappConfigured() : false;
  if (ok) return channel;
  return isProd() ? null : "console";
}

/** +77011234567 → +7701•••4567 (в логах и в журнале не светим номер целиком). */
export function maskAddress(to: string) {
  return /^\+?\d{8,}$/.test(to) ? `${to.slice(0, 5)}•••${to.slice(-4)}` : to;
}

const fullText = (m: OutboundMessage) => (m.link ? `${m.text}\n${m.link}` : m.text);

/* ── console ─────────────────────────────────────────────────────── */

const OUTBOX = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? ".data/uploads", "..", "outbox.jsonl");

async function sendConsole(m: OutboundMessage, intended: Channel): Promise<SendResult> {
  const externalId = `console-${crypto.randomUUID()}`;
  console.log(`\n[MSG ${intended}→console] to ${maskAddress(m.to)}\n${fullText(m)}\n`);
  try {
    await mkdir(path.dirname(OUTBOX), { recursive: true });
    await appendFile(
      OUTBOX,
      JSON.stringify({ at: new Date().toISOString(), intended, to: m.to, text: m.text, link: m.link, template: m.template, externalId }) + "\n",
    );
  } catch {
    /* outbox — только удобство разработки */
  }
  return { ok: true, channel: "console", externalId };
}

/* ── Telegram ────────────────────────────────────────────────────── */

const TG_API = "https://api.telegram.org";

export async function telegramApi<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN не задан");
  const res = await fetch(`${TG_API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
  if (!res.ok || !json?.ok) throw new Error(`Telegram ${method} ${res.status}: ${json?.description ?? "no body"}`.slice(0, 300));
  return json.result as T;
}

async function sendTelegram(m: OutboundMessage): Promise<SendResult> {
  try {
    const r = await telegramApi<{ message_id: number }>("sendMessage", {
      chat_id: m.to,
      text: fullText(m).slice(0, 4096),
      link_preview_options: { is_disabled: true },
    });
    return { ok: true, channel: "telegram", externalId: String(r.message_id) };
  } catch (e) {
    return { ok: false, channel: "telegram", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Скачать файл из Telegram (голосовое): getFile → /file/bot<token>/<path>. */
export async function telegramDownload(fileId: string, maxBytes: number): Promise<Uint8Array> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN не задан");
  const f = await telegramApi<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
  if (!f.file_path) throw new Error("Telegram getFile: нет file_path");
  if (f.file_size && f.file_size > maxBytes) throw new Error("Файл слишком большой");
  const res = await fetch(`${TG_API}/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Telegram file ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > maxBytes) throw new Error("Файл слишком большой");
  return buf;
}

/* ── WhatsApp Cloud API ──────────────────────────────────────────── */

/**
 * Сообщение, которое начинает бизнес (наш недельный отчёт), Meta разрешает ТОЛЬКО
 * по заранее одобренному шаблону (WhatsApp Manager → Message templates, категория Utility).
 * Свободный текст (type: "text") — только в течение 24 часов после сообщения от человека.
 * Параметры шаблона не могут содержать переводов строк, табуляции и 4+ пробелов подряд.
 */
const waParam = (s: string) => s.replace(/[\r\n\t]+/g, " · ").replace(/ {4,}/g, "   ").slice(0, 1000);

async function sendWhatsApp(m: OutboundMessage): Promise<SendResult> {
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  const url = `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const to = m.to.replace(/^\+/, "");
  const payload = m.template
    ? {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: m.template.name,
          language: { code: m.template.lang },
          components: [{ type: "body", parameters: m.template.params.map((p) => ({ type: "text", text: waParam(p) })) }],
        },
      }
    : { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body: fullText(m).slice(0, 4096), preview_url: false } };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as { messages?: { id: string }[]; error?: { message?: string; code?: number } } | null;
    if (!res.ok || !json?.messages?.[0]?.id) {
      return { ok: false, channel: "whatsapp", error: `WhatsApp ${res.status}: ${json?.error?.message ?? "no body"}`.slice(0, 300) };
    }
    return { ok: true, channel: "whatsapp", externalId: json.messages[0].id };
  } catch (e) {
    return { ok: false, channel: "whatsapp", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Отправить одно сообщение (без журнала). Журнал и идемпотентность — sendMessage в index.ts. */
export async function deliver(m: OutboundMessage): Promise<SendResult> {
  const ch = effectiveChannel(m.channel);
  if (!ch) return { ok: false, channel: m.channel, error: `Канал ${m.channel} не настроен (нет ключей в окружении)` };
  if (ch === "console") return sendConsole(m, m.channel);
  if (ch === "telegram") return sendTelegram(m);
  if (ch === "whatsapp") return sendWhatsApp(m);
  return { ok: false, channel: ch, error: `Канал ${ch} не поддерживается` };
}

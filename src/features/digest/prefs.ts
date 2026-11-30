import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userState, type Lang } from "@/lib/db/schema";

/**
 * Настройки сообщений в user_state:
 *   pref:lang   — "ru" | "kk" (язык сообщений и бота)
 *   pref:digest — явное согласие родителя на недельный отчёт в WhatsApp:
 *                 канал, номер, когда включил/выключил и на какую версию текста.
 * Чтение по userId — для cron и бота (вне сессии). Писать — только своё (server actions).
 */

/** Версия текста согласия на WhatsApp-рассылку. Меняете текст в DigestSettings — поднимайте. */
export const DIGEST_CONSENT_VERSION = "2026-11-digest-1";

export type DigestPref = {
  enabled: boolean;
  channel: "whatsapp";
  /** E.164: +77011234567 */
  phone: string;
  optedInAt: string | null;
  optedOutAt: string | null;
  consentVersion: string;
};

async function raw(userId: string, key: string) {
  const row = await db.query.userState.findFirst({
    where: and(eq(userState.userId, userId), eq(userState.key, key)),
    columns: { value: true },
  });
  return row?.value;
}

export async function readLang(userId: string): Promise<Lang> {
  const v = await raw(userId, "pref:lang");
  return v === "kk" ? "kk" : "ru";
}

export async function readDigestPref(userId: string): Promise<DigestPref | null> {
  const v = (await raw(userId, "pref:digest")) as Partial<DigestPref> | undefined;
  if (!v || typeof v !== "object") return null;
  return {
    enabled: v.enabled === true,
    channel: "whatsapp",
    phone: typeof v.phone === "string" ? v.phone : "",
    optedInAt: typeof v.optedInAt === "string" ? v.optedInAt : null,
    optedOutAt: typeof v.optedOutAt === "string" ? v.optedOutAt : null,
    consentVersion: typeof v.consentVersion === "string" ? v.consentVersion : "",
  };
}

/** Телефон для WhatsApp: E.164, 10–15 цифр. Казахстанские номера приводятся к +7XXXXXXXXXX. */
export function normalizeWaPhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) return `+7${d.slice(1)}`;
  if (d.length === 10 && /^[67]/.test(d)) return `+7${d}`;
  if (d.length >= 10 && d.length <= 15 && input.trim().startsWith("+")) return `+${d}`;
  if (d.length === 11 && d.startsWith("7")) return `+${d}`;
  return null;
}

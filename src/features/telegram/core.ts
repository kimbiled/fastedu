import "server-only";
import { createHash, randomInt } from "node:crypto";
import { and, asc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { consent, dailySpeaking, membership, school, telegramLink, type Lang } from "@/lib/db/schema";
import { sendMessage } from "@/lib/messaging";
import { externalAiConfigured } from "@/features/ai/llm";
import { localParts } from "@/features/classroom/time";
import { readLang } from "@/features/digest/prefs";
import { CONSENT_VERSION, rootUrl, schoolUrl } from "@/config/platform";
import { promptById, promptForDay, type DailyPrompt } from "@/content/speaking-daily";
import { BOT } from "./texts";

/* ── День по Казахстану ──────────────────────────────────────────── */

export function kzDay(d = new Date()) {
  const p = localParts(d);
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/* ── Код привязки ────────────────────────────────────────────────── */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // без 0/O, 1/I
export const LINK_CODE_TTL_MS = 15 * 60_000;

/** В базе хранится только хэш кода: утечка таблицы не даёт привязать чужой аккаунт. */
export const hashCode = (code: string) => createHash("sha256").update(`tg-link:${code.trim().toUpperCase()}`).digest("hex");

export async function issueLinkCode(userId: string) {
  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
  await db
    .insert(telegramLink)
    .values({ userId, linkCode: hashCode(code), linkCodeExpiresAt: expiresAt })
    .onConflictDoUpdate({ target: telegramLink.userId, set: { linkCode: hashCode(code), linkCodeExpiresAt: expiresAt } });
  return { code, expiresAt };
}

/** /start <код>: привязать чат. Код одноразовый; чат, привязанный к другому аккаунту, переходит на новый. */
export async function redeemLinkCode(code: string, chatId: string): Promise<{ userId: string } | null> {
  if (!/^[A-Za-z0-9]{6,12}$/.test(code)) return null;
  const h = hashCode(code);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(telegramLink)
      .set({ linkCode: null, linkCodeExpiresAt: null })
      .where(and(eq(telegramLink.linkCode, h), gt(telegramLink.linkCodeExpiresAt, new Date())))
      .returning({ userId: telegramLink.userId });
    if (!row) return null;
    await tx.update(telegramLink).set({ chatId: null }).where(eq(telegramLink.chatId, chatId));
    await tx.update(telegramLink).set({ chatId, linkedAt: new Date(), dailySpeaking: true }).where(eq(telegramLink.userId, row.userId));
    return row;
  });
}

export async function linkByChat(chatId: string) {
  return db.query.telegramLink.findFirst({ where: eq(telegramLink.chatId, chatId) });
}

/* ── Согласие на AI ──────────────────────────────────────────────── */

/**
 * Голос уходит во внешние сервисы (распознавание речи и LLM-проверка) только с согласием «cross_border_ai».
 * То же правило, что в src/features/grading (assertAiConsent): в демо-режиме
 * (ключей нет) данные никуда не уходят и согласие не требуется.
 */
export function aiIsExternal() {
  return externalAiConfigured("audio");
}

export async function hasAiConsent(userId: string) {
  const ok = await db.query.consent.findFirst({
    where: and(eq(consent.userId, userId), eq(consent.kind, "cross_border_ai"), eq(consent.textVersion, CONSENT_VERSION), isNull(consent.revokedAt)),
    columns: { id: true },
  });
  return Boolean(ok);
}

/** Куда вести за согласием: кабинет первой школы, где человек учится. */
export async function cabinetUrl(userId: string, path = "/settings/messages#telegram") {
  const [m] = await db
    .select({ slug: school.slug })
    .from(membership)
    .innerJoin(school, eq(school.id, membership.schoolId))
    .where(and(eq(membership.userId, userId), eq(membership.role, "student")))
    .orderBy(asc(membership.createdAt))
    .limit(1);
  return m ? schoolUrl(m.slug, path) : rootUrl("/mock");
}

/* ── Вопрос дня ──────────────────────────────────────────────────── */

/** Строка daily_speaking на день: создаёт с вопросом дня, если её нет. */
export async function ensureDay(userId: string, day: string): Promise<{ id: string; prompt: DailyPrompt; status: string }> {
  await db.insert(dailySpeaking).values({ userId, day, promptId: promptForDay(userId, day).id, status: "asked" }).onConflictDoNothing();
  const row = await db.query.dailySpeaking.findFirst({ where: and(eq(dailySpeaking.userId, userId), eq(dailySpeaking.day, day)) });
  if (!row) throw new Error("daily_speaking: row not created");
  return { id: row.id, prompt: promptById(row.promptId) ?? promptForDay(userId, day), status: row.status };
}

export const DAILY_KIND = "daily_speaking";

/**
 * Отправить вопрос дня один раз за день (message_log). force — по команде /question:
 * если cron уже отправил, присылаем вопрос ещё раз без новой записи в журнал.
 */
export async function sendDailyQuestion(userId: string, chatId: string, opts: { day?: string; force?: boolean; lang?: Lang } = {}) {
  const day = opts.day ?? kzDay();
  const [lang, row] = await Promise.all([opts.lang ? Promise.resolve(opts.lang) : readLang(userId), ensureDay(userId, day)]);
  const msg = { channel: "telegram" as const, to: chatId, text: BOT[lang].question(row.prompt) };
  const r = await sendMessage(msg, { userId, kind: DAILY_KIND, periodKey: day });
  if (!r.ok && "skipped" in r && opts.force) return sendMessage(msg);
  return r;
}

export type DailyRunResult = { day: string; linked: number; sent: number; alreadySent: number; failed: number; disabled: number };

/** Cron: каждому привязанному с dailySpeaking=true — один вопрос в день. */
export async function runDailySpeaking(now = new Date()): Promise<DailyRunResult> {
  const day = kzDay(now);
  const links = await db
    .select({ userId: telegramLink.userId, chatId: telegramLink.chatId })
    .from(telegramLink)
    .where(and(isNotNull(telegramLink.chatId), eq(telegramLink.dailySpeaking, true)));
  const out: DailyRunResult = { day, linked: links.length, sent: 0, alreadySent: 0, failed: 0, disabled: 0 };
  for (const l of links) {
    try {
      const r = await sendDailyQuestion(l.userId, l.chatId!, { day });
      if (r.ok) out.sent++;
      else if ("skipped" in r) out.alreadySent++;
      else {
        out.failed++;
        // Пользователь заблокировал бота — перестаём слать, пока он не вернётся (/start).
        if (/\b403\b|blocked by the user|chat not found/i.test(r.error)) {
          await db.update(telegramLink).set({ dailySpeaking: false }).where(eq(telegramLink.userId, l.userId));
          out.disabled++;
        }
      }
    } catch (e) {
      console.error("[daily-speaking]", l.userId, e);
      out.failed++;
    }
  }
  return out;
}

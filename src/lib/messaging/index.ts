import "server-only";
import { and, eq, inArray, lt, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { messageLog, type Channel } from "@/lib/db/schema";
import { deliver, effectiveChannel, type OutboundMessage, type SendResult } from "./providers";

/**
 * Исходящие сообщения платформы: недельный отчёт родителям (WhatsApp),
 * ежедневный Speaking (Telegram), ответы бота.
 *
 *   sendMessage(msg)          — просто отправить (ответы бота в чате)
 *   sendMessage(msg, logKey)  — отправить ОДИН раз за период: запись в message_log
 *                               с уникальностью (user, kind, period, channel).
 *                               Повторный запуск cron не дублирует; упавшие (failed),
 *                               пропущенные (skipped) и зависшие (queued > 15 мин) пробуются снова.
 *
 * Канал в журнале — тот, которым сообщение реально ушло: в разработке без ключей
 * это console (см. effectiveChannel).
 */

export type { OutboundMessage, SendResult, Template } from "./providers";
export { effectiveChannel, maskAddress, telegramConfigured, whatsappConfigured } from "./providers";

export type LogKey = {
  userId: string;
  schoolId?: string | null;
  /** weekly_digest | daily_speaking | … */
  kind: string;
  /** 2026-W48 | 2026-11-26 */
  periodKey: string;
};

export type SendOutcome =
  | (SendResult & { logId?: string })
  | { ok: false; skipped: true; channel: Channel; reason: "already_sent" | "in_progress" };

const STALE_MS = 15 * 60_000;

/** Занять слот (user, kind, period, channel). null — уже отправлено или отправляется. */
async function claim(key: LogKey, channel: Channel): Promise<{ id: string } | { busy: "already_sent" | "in_progress" }> {
  const [row] = await db
    .insert(messageLog)
    .values({ userId: key.userId, schoolId: key.schoolId ?? null, kind: key.kind, periodKey: key.periodKey, channel, status: "queued" })
    .onConflictDoNothing()
    .returning({ id: messageLog.id });
  if (row) return row;

  const where = and(
    eq(messageLog.userId, key.userId),
    eq(messageLog.kind, key.kind),
    eq(messageLog.periodKey, key.periodKey),
    eq(messageLog.channel, channel),
  );
  // Повтор только для упавших, пропущенных (данные могли появиться) и зависших;
  // условие в UPDATE — защита от гонки двух запусков.
  const [re] = await db
    .update(messageLog)
    .set({ status: "queued", error: null, createdAt: new Date() })
    .where(
      and(
        where,
        or(inArray(messageLog.status, ["failed", "skipped"]), and(eq(messageLog.status, "queued"), lt(messageLog.createdAt, new Date(Date.now() - STALE_MS)))),
      ),
    )
    .returning({ id: messageLog.id });
  if (re) return re;
  const ex = await db.query.messageLog.findFirst({ where, columns: { status: true } });
  return { busy: ex?.status === "queued" ? "in_progress" : "already_sent" };
}

export async function sendMessage(msg: OutboundMessage, log?: LogKey): Promise<SendOutcome> {
  if (!log) return deliver(msg);

  const channel = effectiveChannel(msg.channel) ?? msg.channel;
  const slot = await claim(log, channel);
  if ("busy" in slot) return { ok: false, skipped: true, channel, reason: slot.busy };

  const res = await deliver(msg);
  await db
    .update(messageLog)
    .set(
      res.ok
        ? { status: "sent", externalId: res.externalId, sentAt: new Date(), error: null }
        : { status: "failed", error: res.error.slice(0, 500) },
    )
    .where(eq(messageLog.id, slot.id));
  return { ...res, logId: slot.id };
}

/**
 * Отметить период как «пропущен» (нечего отправлять: нет данных за неделю).
 * Не перезаписывает уже отправленное.
 */
export async function logSkipped(log: LogKey, channel: Channel, reason: string) {
  const ch = effectiveChannel(channel) ?? channel;
  await db
    .insert(messageLog)
    .values({ userId: log.userId, schoolId: log.schoolId ?? null, kind: log.kind, periodKey: log.periodKey, channel: ch, status: "skipped", error: reason.slice(0, 500) })
    .onConflictDoNothing();
}

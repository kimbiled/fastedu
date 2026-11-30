import "server-only";
import { logSkipped, sendMessage, type OutboundMessage } from "@/lib/messaging";
import { buildDigest, digestRecipients, isoWeekKey, type Digest } from "./build";

/**
 * Недельная рассылка родителям. Вызывается cron'ом: POST /api/cron/weekly-digest.
 * Идемпотентна по ISO-неделе: message_log (parent, "weekly_digest", "2026-W48", channel).
 */

export const DIGEST_KIND = "weekly_digest";

/**
 * Шаблон WhatsApp (подать в WhatsApp Manager, категория Utility, языки ru и kk):
 *
 *   ru: «{{1}}.
 *        {{2}}
 *        Отчёт за месяц (PDF, 7 дней): {{3}}
 *        Отключить: кабинет школы → Сообщения.»
 *   kk: «{{1}}.
 *        {{2}}
 *        Айлық есеп (PDF, 7 күн): {{3}}
 *        Өшіру: мектеп кабинеті → Хабарламалар.»
 *
 * {{1}} — «<Школа>: итоги недели 23 нояб. – 29 нояб.», {{2}} — сводка по детям в одну строку,
 * {{3}} — ссылка(и) на PDF. Имя шаблона — WHATSAPP_TEMPLATE_DIGEST.
 */
export function digestMessage(d: Digest, to: string, channel: OutboundMessage["channel"] = "whatsapp"): OutboundMessage {
  return {
    channel,
    to,
    text: d.text,
    template: { name: process.env.WHATSAPP_TEMPLATE_DIGEST || "weekly_digest", lang: d.lang, params: [...d.templateParams] },
  };
}

export type DigestRunResult = {
  week: string;
  recipients: number;
  sent: number;
  skippedNoData: number;
  alreadySent: number;
  failed: { userId: string; error: string }[];
};

export async function runWeeklyDigest(now = new Date()): Promise<DigestRunResult> {
  const week = isoWeekKey(now);
  const ids = await digestRecipients();
  const out: DigestRunResult = { week, recipients: ids.length, sent: 0, skippedNoData: 0, alreadySent: 0, failed: [] };

  for (const parentId of ids) {
    try {
      const d = await buildDigest(parentId, now);
      const phone = d.pref?.phone;
      if (!d.pref?.enabled || !phone) continue;
      const log = { userId: parentId, schoolId: d.primarySchoolId, kind: DIGEST_KIND, periodKey: week };
      if (!d.children.length || !d.hasData) {
        await logSkipped(log, "whatsapp", d.children.length ? "Нет данных за неделю" : "Нет привязанных детей");
        out.skippedNoData++;
        continue;
      }
      const r = await sendMessage(digestMessage(d, phone), log);
      if (r.ok) out.sent++;
      else if ("skipped" in r) out.alreadySent++;
      else out.failed.push({ userId: parentId, error: r.error });
    } catch (e) {
      console.error("[digest]", parentId, e);
      out.failed.push({ userId: parentId, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}

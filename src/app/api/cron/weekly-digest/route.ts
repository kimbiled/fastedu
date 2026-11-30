import { checkCron } from "@/lib/messaging/secrets";
import { runWeeklyDigest } from "@/features/digest/run";

/**
 * Недельный отчёт родителям в WhatsApp. POST, Authorization: Bearer $CRON_SECRET.
 * Расписание: воскресенье 18:00 по Алматы (13:00 UTC). Повторный вызов в ту же
 * ISO-неделю не дублирует сообщения (message_log), упавшие — пробует снова.
 */
export const maxDuration = 300;

export async function POST(req: Request) {
  const auth = checkCron(req);
  if (!auth.ok) return new Response(auth.status === 503 ? "CRON_SECRET is not configured" : "Unauthorized", { status: auth.status });
  const result = await runWeeklyDigest();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

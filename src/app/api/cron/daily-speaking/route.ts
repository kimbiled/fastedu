import { checkCron } from "@/lib/messaging/secrets";
import { runDailySpeaking } from "@/features/telegram/core";

/**
 * Вопрос дня в Telegram каждому привязанному ученику с включённым «Speaking каждый день».
 * POST, Authorization: Bearer $CRON_SECRET. Расписание: каждый день 09:00 по Алматы (04:00 UTC).
 * Идемпотентно по дню (message_log, period = YYYY-MM-DD по времени Казахстана).
 */
export const maxDuration = 300;

export async function POST(req: Request) {
  const auth = checkCron(req);
  if (!auth.ok) return new Response(auth.status === 503 ? "CRON_SECRET is not configured" : "Unauthorized", { status: auth.status });
  const result = await runDailySpeaking();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

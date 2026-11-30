import { after } from "next/server";
import { checkTelegramWebhook } from "@/lib/messaging/secrets";
import { handleUpdate, type TgUpdate } from "@/features/telegram/bot";

/**
 * Вебхук Telegram-бота «Speaking каждый день».
 * Telegram подписывает запросы заголовком X-Telegram-Bot-Api-Secret-Token
 * (secret_token из setWebhook) — без него 401. Ответ 200 сразу; оценка голоса — в after().
 * Регистрация (setWebhook) — см. комментарий в .env.example.
 */
export const maxDuration = 120;

export async function POST(req: Request) {
  const auth = checkTelegramWebhook(req);
  if (!auth.ok) return new Response(null, { status: auth.status });

  const raw = await req.text();
  if (raw.length > 64_000) return new Response(null, { status: 413 });
  let update: TgUpdate;
  try {
    update = JSON.parse(raw) as TgUpdate;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof update?.update_id !== "number") return new Response(null, { status: 400 });

  try {
    await handleUpdate(update, (job) => after(job));
  } catch (e) {
    // 200, чтобы Telegram не повторял одно и то же сломанное обновление бесконечно.
    console.error("[telegram] update", update.update_id, e);
  }
  return new Response(null, { status: 200 });
}

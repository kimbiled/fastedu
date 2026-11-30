import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Секреты входящих вызовов: cron (Authorization: Bearer $CRON_SECRET) и вебхук Telegram
 * (X-Telegram-Bot-Api-Secret-Token: $TELEGRAM_WEBHOOK_SECRET).
 * В проде без секрета эндпоинт закрыт (503). В разработке — dev-значение, чтобы
 * проверять curl'ом без настройки: dev-cron-secret / dev-telegram-secret.
 */

function secret(name: "CRON_SECRET" | "TELEGRAM_WEBHOOK_SECRET", devDefault: string): string | null {
  const v = process.env[name];
  if (v) return v;
  return process.env.NODE_ENV === "production" ? null : devDefault;
}

/** Сравнение за постоянное время (хэши выравнивают длину). */
export function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export type Check = { ok: true } | { ok: false; status: 401 | 503 };

export function checkCron(req: Request): Check {
  const s = secret("CRON_SECRET", "dev-cron-secret");
  if (!s) return { ok: false, status: 503 };
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer (.+)$/.exec(h);
  return m && safeEqual(m[1], s) ? { ok: true } : { ok: false, status: 401 };
}

export function checkTelegramWebhook(req: Request): Check {
  const s = secret("TELEGRAM_WEBHOOK_SECRET", "dev-telegram-secret");
  if (!s) return { ok: false, status: 503 };
  const h = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  return h && safeEqual(h, s) ? { ok: true } : { ok: false, status: 401 };
}

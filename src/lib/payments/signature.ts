import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { webhookSecret } from "./config";

export const SIGNATURE_HEADER = "x-payment-signature";

/** HMAC-SHA256 тела уведомления, hex. */
export function signBody(rawBody: string): string | null {
  const secret = webhookSecret();
  if (!secret) return null;
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

/**
 * Проверка подписи уведомления.
 * TODO(kaspi): заменить на схему подписи из документации Kaspi Pay для мерчантов
 * (у Kaspi своя схема и список IP; сверять по договору). Пока — общий HMAC-секрет
 * PAYMENTS_WEBHOOK_SECRET, им же подписывает демо-оплата.
 */
export function verifySignature(rawBody: string, headers: Headers): boolean {
  const got = headers.get(SIGNATURE_HEADER) ?? "";
  const want = signBody(rawBody);
  if (!want || !/^[0-9a-f]{64}$/.test(got)) return false;
  return timingSafeEqual(Buffer.from(got, "hex"), Buffer.from(want, "hex"));
}

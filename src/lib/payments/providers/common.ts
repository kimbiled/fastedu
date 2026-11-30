import "server-only";
import { z } from "zod";
import { verifySignature } from "../signature";
import type { PaymentEvent } from "../types";

/**
 * Общий формат уведомления, которым пользуются демо-оплата и заглушки адаптеров:
 *   { "orderId": "...", "externalId": "...", "status": "paid" | "failed", "amountKzt": 4990 }
 * Подписан HMAC-SHA256 (заголовок x-payment-signature).
 */
const eventSchema = z.object({
  orderId: z.string().min(1).max(64),
  externalId: z.string().min(1).max(128),
  status: z.enum(["paid", "failed"]),
  amountKzt: z.number().int().nonnegative(),
});

export function parseSignedEvent(rawBody: string, headers: Headers): PaymentEvent | null {
  if (!verifySignature(rawBody, headers)) return null;
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return null;
  }
  const r = eventSchema.safeParse(json);
  return r.success ? r.data : null;
}

/** 4990 → «4 990 ₸» */
export const fmt = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n)}\u00a0₸`;

import "server-only";
import { eq } from "drizzle-orm";
import { PLATFORM_FEE_PCT } from "@/config/platform";
import { db } from "@/lib/db";
import { order } from "@/lib/db/schema";
import { fulfillOrder } from "@/features/commerce/fulfill";
import { getAdapter } from "./index";
import { paymentsDemo } from "./config";
import { SIGNATURE_HEADER, signBody } from "./signature";
import { splitRevenue } from "./split";
import type { PaymentEvent, ProviderId } from "./types";

export type SettleResult =
  | { ok: true; status: "paid" | "failed"; already: boolean }
  | { ok: false; reason: "not_found" | "amount_mismatch" | "provider_mismatch" | "refunded" };

/**
 * Единственное место, где заказ становится оплаченным. Идемпотентно:
 * повторное уведомление об уже оплаченном заказе ничего не меняет.
 * Строка заказа блокируется (FOR UPDATE), поэтому два одновременных
 * уведомления не выдадут доступ дважды.
 *
 * При оплате: раздел выручки (доля школы / комиссия платформы) считается
 * здесь по PLATFORM_FEE_PCT и записывается в заказ; затем выдаётся доступ
 * (fulfillOrder — кредит на пробник, членство в школе).
 */
export async function settlePayment(provider: ProviderId, ev: PaymentEvent): Promise<SettleResult> {
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(order).where(eq(order.id, ev.orderId)).for("update");
    if (!o) return { ok: false as const, reason: "not_found" as const };
    if (o.status === "paid") return { ok: true as const, status: "paid" as const, already: true };
    if (o.status === "refunded") return { ok: false as const, reason: "refunded" as const };
    // Ручная отметка может закрыть заказ любого способа; уведомление провайдера — только своего.
    if (provider !== "manual" && o.provider && o.provider !== provider) {
      return { ok: false as const, reason: "provider_mismatch" as const };
    }

    if (ev.status === "failed") {
      if (o.status === "pending") await tx.update(order).set({ status: "failed" }).where(eq(order.id, o.id));
      return { ok: true as const, status: "failed" as const, already: o.status === "failed" };
    }

    // Сумму берём из нашего заказа; уведомление с другой суммой не засчитываем.
    if (ev.amountKzt !== o.amountKzt) return { ok: false as const, reason: "amount_mismatch" as const };

    const split = splitRevenue(o.amountKzt, PLATFORM_FEE_PCT);
    const [paid] = await tx
      .update(order)
      .set({
        status: "paid",
        paidAt: new Date(),
        provider,
        externalId: ev.externalId,
        schoolShareKzt: split.schoolShareKzt,
        platformFeeKzt: split.platformFeeKzt,
      })
      .where(eq(order.id, o.id))
      .returning();
    await fulfillOrder(tx, paid);
    return { ok: true as const, status: "paid" as const, already: false };
  });
}

/**
 * Обработка уведомления провайдера: подпись → разбор → settlePayment.
 * Этот же путь проходит демо-оплата (payDemo), поэтому в разработке проверяется
 * ровно тот код, который будет принимать настоящие уведомления.
 */
export async function handleWebhook(providerId: string, rawBody: string, headers: Headers) {
  const adapter = getAdapter(providerId);
  if (!adapter || adapter.id === "manual") return { status: 404, body: { error: "unknown_provider" } };
  const ev = await adapter.parseWebhook(rawBody, headers);
  if (!ev) return { status: 400, body: { error: "bad_signature_or_payload" } };
  const r = await settlePayment(adapter.id, ev);
  if (!r.ok) {
    console.warn("[payments] webhook refused", providerId, ev.orderId, r.reason);
    return { status: r.reason === "not_found" ? 404 : 409, body: { error: r.reason } };
  }
  return { status: 200, body: { ok: true, status: r.status, already: r.already } };
}

/**
 * Демо-оплата: собирает и подписывает такое же уведомление, какое пришлёт провайдер,
 * и отдаёт его в handleWebhook. Только в демо-режиме (вне прода или PAYMENTS_DEMO=1).
 */
export async function simulatePayment(orderId: string) {
  if (!paymentsDemo()) return { status: 403, body: { error: "demo_disabled" } };
  const o = await db.query.order.findFirst({ where: eq(order.id, orderId) });
  if (!o || !o.provider) return { status: 404, body: { error: "not_found" } };
  const rawBody = JSON.stringify({
    orderId: o.id,
    externalId: `demo-${crypto.randomUUID()}`,
    status: "paid",
    amountKzt: o.amountKzt,
  });
  const sig = signBody(rawBody);
  if (!sig) return { status: 500, body: { error: "no_secret" } };
  return handleWebhook(o.provider, rawBody, new Headers({ [SIGNATURE_HEADER]: sig, "content-type": "application/json" }));
}

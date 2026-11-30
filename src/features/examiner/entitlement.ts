import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { examinerSlot, order } from "@/lib/db/schema";
import { SPEAKING_PRODUCTS } from "@/features/commerce/products";

/** Статусы слота, в которых право на Speaking считается израсходованным. */
export const CONSUMING = ["booked", "done", "no_show"] as const;

type Reader = Pick<typeof db, "select">;

/**
 * Права ученика на живой Speaking в школе: оплаченные заказы с витрины
 * «пробник + Speaking» и права, выданные школой. Право израсходовано, если
 * по заказу есть слот в статусе booked/done/no_show (отмена освобождает право).
 */
export async function speakingEntitlements(schoolId: string, userId: string, tx: Reader = db) {
  const orders = await tx
    .select({ id: order.id, product: order.product, paidAt: order.paidAt })
    .from(order)
    .where(and(eq(order.schoolId, schoolId), eq(order.userId, userId), eq(order.status, "paid"), inArray(order.product, SPEAKING_PRODUCTS)));
  if (!orders.length) return { total: 0, free: [] as string[] };
  const used = await tx
    .select({ orderId: examinerSlot.orderId })
    .from(examinerSlot)
    .where(and(inArray(examinerSlot.orderId, orders.map((o) => o.id)), inArray(examinerSlot.status, [...CONSUMING])));
  const usedIds = new Set(used.map((u) => u.orderId));
  return { total: orders.length, free: orders.filter((o) => !usedIds.has(o.id)).map((o) => o.id) };
}

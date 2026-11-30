import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { membership, mockOffer, order, test, testCredit } from "@/lib/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type OrderRow = typeof order.$inferSelect;

/**
 * Выдача доступа по оплаченному заказу. Вызывается только из settlePayment
 * (в той же транзакции, после перевода заказа в paid), поэтому выполняется один раз.
 * Повторный вызов всё равно безопасен: членство — ON CONFLICT DO NOTHING,
 * кредит — только если по этому заказу его ещё нет.
 *
 *  - покупатель становится учеником школы (без группы); если он уже состоит
 *    в школе в другой роли, роль не меняется;
 *  - пробник с витрины → test_credit на экзамен этого теста, привязанный к школе.
 *  - право на живой Speaking отдельно не пишется: оно и есть этот оплаченный заказ.
 */
export async function fulfillOrder(tx: Tx, o: OrderRow) {
  if (!o.userId || !o.schoolId) {
    console.warn("[commerce] paid order without user/school", o.id);
    return;
  }
  await tx.insert(membership).values({ schoolId: o.schoolId, userId: o.userId, role: "student" }).onConflictDoNothing();

  if (!o.offerId) return;
  const [offer] = await tx
    .select({ testId: mockOffer.testId, exam: test.exam })
    .from(mockOffer)
    .innerJoin(test, eq(test.id, mockOffer.testId))
    .where(eq(mockOffer.id, o.offerId));
  if (!offer) {
    console.warn("[commerce] offer missing for paid order", o.id);
    return;
  }
  const existing = await tx.query.testCredit.findFirst({ where: eq(testCredit.orderId, o.id), columns: { id: true } });
  if (!existing) {
    await tx.insert(testCredit).values({
      userId: o.userId,
      schoolId: o.schoolId,
      exam: offer.exam,
      remaining: 1,
      orderId: o.id,
    });
  }
}

import "server-only";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { mockOffer, order, test, user } from "@/lib/db/schema";

/** Тесты, которые школа может продавать: общий банк платформы + свои. */
export async function sellableTests(schoolId: string) {
  return db
    .select({ id: test.id, title: test.title, exam: test.exam, own: sql<boolean>`${test.schoolId} is not null` })
    .from(test)
    .where(and(eq(test.published, true), or(isNull(test.schoolId), eq(test.schoolId, schoolId))))
    .orderBy(test.exam, test.title);
}

/** Все предложения школы (для кабинета), с названием теста и числом оплат. */
export async function schoolOffers(schoolId: string) {
  return db
    .select({
      id: mockOffer.id,
      title: mockOffer.title,
      description: mockOffer.description,
      priceKzt: mockOffer.priceKzt,
      includesExaminer: mockOffer.includesExaminer,
      active: mockOffer.active,
      testId: mockOffer.testId,
      testTitle: test.title,
      exam: test.exam,
      paid: sql<number>`(select count(*)::int from "order" o where o.offer_id = ${mockOffer.id} and o.status = 'paid')`,
    })
    .from(mockOffer)
    .innerJoin(test, eq(test.id, mockOffer.testId))
    .where(eq(mockOffer.schoolId, schoolId))
    .orderBy(desc(mockOffer.active), desc(mockOffer.createdAt));
}

/** Активные предложения для публичной витрины. Тест должен оставаться опубликованным. */
export async function publicOffers(schoolId: string) {
  return db
    .select({
      id: mockOffer.id,
      title: mockOffer.title,
      description: mockOffer.description,
      priceKzt: mockOffer.priceKzt,
      includesExaminer: mockOffer.includesExaminer,
      exam: test.exam,
    })
    .from(mockOffer)
    .innerJoin(test, eq(test.id, mockOffer.testId))
    .where(and(eq(mockOffer.schoolId, schoolId), eq(mockOffer.active, true), eq(test.published, true)))
    .orderBy(mockOffer.priceKzt, mockOffer.title);
}

export async function publicOffer(schoolId: string, offerId: string) {
  if (!offerId || offerId.length > 64) return null;
  const [row] = await db
    .select({
      id: mockOffer.id,
      title: mockOffer.title,
      description: mockOffer.description,
      priceKzt: mockOffer.priceKzt,
      includesExaminer: mockOffer.includesExaminer,
      testId: mockOffer.testId,
      exam: test.exam,
    })
    .from(mockOffer)
    .innerJoin(test, eq(test.id, mockOffer.testId))
    .where(and(eq(mockOffer.id, offerId), eq(mockOffer.schoolId, schoolId), eq(mockOffer.active, true), eq(test.published, true)));
  return row ?? null;
}

/** Продажи витрины: последние заказы с предложением, итоги по оплаченным. */
export async function schoolSales(schoolId: string) {
  const rows = await db
    .select({
      id: order.id,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      status: order.status,
      provider: order.provider,
      externalId: order.externalId,
      amountKzt: order.amountKzt,
      installments: order.installments,
      schoolShareKzt: order.schoolShareKzt,
      platformFeeKzt: order.platformFeeKzt,
      buyerName: order.buyerName,
      buyerPhone: order.buyerPhone,
      offerTitle: mockOffer.title,
      userName: user.name,
    })
    .from(order)
    .innerJoin(mockOffer, eq(mockOffer.id, order.offerId))
    .leftJoin(user, eq(user.id, order.userId))
    .where(and(eq(order.schoolId, schoolId), eq(mockOffer.schoolId, schoolId)))
    .orderBy(desc(order.createdAt))
    .limit(200);
  const paid = rows.filter((r) => r.status === "paid");
  const totals = {
    count: paid.length,
    amountKzt: paid.reduce((a, r) => a + r.amountKzt, 0),
    schoolShareKzt: paid.reduce((a, r) => a + (r.schoolShareKzt ?? 0), 0),
    platformFeeKzt: paid.reduce((a, r) => a + (r.platformFeeKzt ?? 0), 0),
  };
  return { rows, totals };
}

/** Заказ для страницы оплаты: только заказ этой школы с витрины. */
export async function shopOrder(schoolId: string, orderId: string) {
  if (!orderId || orderId.length > 64) return null;
  const [row] = await db
    .select({
      id: order.id,
      userId: order.userId,
      status: order.status,
      provider: order.provider,
      amountKzt: order.amountKzt,
      installments: order.installments,
      buyerName: order.buyerName,
      buyerPhone: order.buyerPhone,
      createdAt: order.createdAt,
      offerTitle: mockOffer.title,
      includesExaminer: mockOffer.includesExaminer,
      testId: mockOffer.testId,
    })
    .from(order)
    .innerJoin(mockOffer, eq(mockOffer.id, order.offerId))
    .where(and(eq(order.id, orderId), eq(order.schoolId, schoolId)));
  return row ?? null;
}

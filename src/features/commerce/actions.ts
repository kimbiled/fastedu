"use server";

/**
 * Server actions витрины. Кабинетные — через requireSchoolAccess (владелец/админ),
 * публичные (оформление заказа) — школа по slug, цена и способ оплаты только с сервера.
 * Все доступны прямым POST: каждое действие проверяет всё заново.
 */
import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { mockOffer, order, user as userTable } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { ADMINS, getSchoolBySlug, requireSchoolAccess } from "@/lib/tenant";
import { checkoutMethods, getAdapter } from "@/lib/payments";
import { settlePayment, simulatePayment } from "@/lib/payments/server";
import {
  authErrorField,
  authErrorMessage,
  consentGaps,
  consentKindsFor,
  createAccount,
  findUserByPhone,
  isMinor,
  recordConsents,
  rollbackUser,
  sendPhoneCode,
  signIn,
} from "@/features/auth/server";
import { ageFrom, ADULT_AGE, fieldErrors, formObject, normalizePhone, studentSignupSchema } from "@/features/auth/schemas";
import { PRODUCT } from "./products";
import { publicOffer, sellableTests } from "./queries";

export type FormState = { ok?: boolean; error?: string; message?: string } | null;

/** Состояние формы оформления заказа: ошибки по полям, общая ошибка, куда перейти. */
export type CheckoutState = { errors?: Record<string, string>; formError?: string; redirectTo?: string };

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};

/* ── Предложения (кабинет: владелец/админ) ───────────────────────── */

const offerSchema = z.object({
  title: z.string().min(2, "Название — от 2 символов").max(120, "Название — до 120 символов"),
  description: z.string().max(600, "Описание — до 600 символов"),
  priceKzt: z.coerce
    .number({ error: "Цена — целое число тенге" })
    .int("Цена — целое число тенге")
    .min(100, "Цена — от 100 ₸")
    .max(2_000_000, "Цена — до 2 000 000 ₸"),
  includesExaminer: z.boolean(),
});

function parseOffer(fd: FormData) {
  return offerSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description"),
    priceKzt: str(fd, "priceKzt").replace(/\s/g, ""),
    includesExaminer: fd.get("includesExaminer") === "on",
  });
}

export async function createOffer(slug: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const testId = str(fd, "testId");
  const tests = await sellableTests(ctx.school.id);
  if (!tests.some((t) => t.id === testId)) return { error: "Выберите тест из списка" };
  const r = parseOffer(fd);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Проверьте поля" };
  await db.insert(mockOffer).values({
    schoolId: ctx.school.id,
    testId,
    title: r.data.title,
    description: r.data.description || null,
    priceKzt: r.data.priceKzt,
    includesExaminer: r.data.includesExaminer,
  });
  refresh();
  return { ok: true, message: "Предложение добавлено на витрину" };
}

export async function updateOffer(slug: string, offerId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const r = parseOffer(fd);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Проверьте поля" };
  const done = await db
    .update(mockOffer)
    .set({
      title: r.data.title,
      description: r.data.description || null,
      priceKzt: r.data.priceKzt,
      includesExaminer: r.data.includesExaminer,
    })
    .where(and(eq(mockOffer.id, offerId), eq(mockOffer.schoolId, ctx.school.id)))
    .returning({ id: mockOffer.id });
  if (!done.length) return { error: "Предложение не найдено" };
  refresh();
  return { ok: true, message: "Сохранено. Уже оформленные заказы остаются по старой цене." };
}

export async function setOfferActive(slug: string, offerId: string, active: boolean) {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  await db
    .update(mockOffer)
    .set({ active })
    .where(and(eq(mockOffer.id, offerId), eq(mockOffer.schoolId, ctx.school.id)));
  refresh();
}

/**
 * Ручная отметка оплаты (наличные в школе, перевод по счёту). Заметка обязательна:
 * она вместе с id администратора записывается в order.externalId как след аудита.
 */
export async function markPaidManually(slug: string, orderId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const note = str(fd, "note").replace(/\s+/g, " ");
  if (note.length < 3) return { error: "Напишите, на каком основании: «наличные, чек 123», «перевод от 26.11»" };
  if (note.length > 200) return { error: "Заметка — до 200 символов" };
  const o = await db.query.order.findFirst({ where: and(eq(order.id, orderId), eq(order.schoolId, ctx.school.id)) });
  if (!o) return { error: "Заказ не найден" };
  if (o.status === "paid") return { ok: true, message: "Заказ уже оплачен" };
  const r = await settlePayment("manual", {
    orderId: o.id,
    externalId: `manual:${ctx.user.id}:${new Date().toISOString()}:${note}`,
    status: "paid",
    amountKzt: o.amountKzt,
  });
  if (!r.ok) return { error: r.reason === "refunded" ? "Заказ возвращён — отметить оплату нельзя" : "Не удалось отметить оплату" };
  console.info("[payments] manual paid", { orderId: o.id, by: ctx.user.id, note });
  refresh();
  return { ok: true, message: "Оплата отмечена, доступ выдан" };
}

/* ── Оформление заказа (публичная витрина) ───────────────────────── */

/** Код подтверждения телефона при покупке. Ответ одинаковый, есть аккаунт или нет. */
export async function sendCheckoutCode(slug: string, rawPhone: string): Promise<{ ok: boolean; message: string }> {
  if (!(await getSchoolBySlug(slug))) return { ok: false, message: "Школа не найдена." };
  const phone = normalizePhone(String(rawPhone ?? ""));
  if (!phone) return { ok: false, message: "Номер в формате +7 и 10 цифр." };
  const r = await sendPhoneCode(phone);
  if (!r.ok) return r;
  return { ok: true, message: "Код отправлен. Он действует несколько минут." };
}

const methodChoice = (fd: FormData, amountKzt: number) => {
  const pay = str(fd, "pay");
  const m = checkoutMethods(amountKzt).find((x) => x.id === pay);
  if (!m) return { error: "Выберите способ оплаты" } as const;
  let installments: number | null = null;
  if (m.terms) {
    installments = Number(str(fd, "installments"));
    if (!m.terms.includes(installments)) return { error: "Выберите срок рассрочки" } as const;
  }
  return { provider: m.id, installments } as const;
};

/**
 * Оформление: подтверждение телефона кодом (вход или новый аккаунт через Better Auth —
 * те же функции, что у регистрации), согласия, затем заказ «ожидает оплаты» и старт оплаты.
 * Доступ (ученик школы + кредит на пробник) выдаётся только после оплаты — в settlePayment.
 *
 * Если человек уже вошёл на этом поддомене — код не нужен, спрашиваем только недостающее.
 */
export async function checkout(slug: string, offerId: string, _prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const sch = await getSchoolBySlug(slug);
  if (!sch) return { formError: "Школа не найдена." };
  const offer = await publicOffer(sch.id, offerId);
  if (!offer) return { formError: "Это предложение больше не продаётся. Обновите витрину." };

  const pay = methodChoice(fd, offer.priceKzt);
  if ("error" in pay) return { errors: { pay: pay.error! } };

  const raw = formObject(fd);
  const session = await getSession();
  let userId: string;
  let buyerName: string;
  let buyerPhone: string;

  if (session) {
    userId = session.user.id;
    buyerName = session.user.name;
    const phone = normalizePhone(raw.phone ?? "");
    if (!phone) return { errors: { phone: "Номер в формате +7 и 10 цифр — на него придёт счёт Kaspi." } };
    buyerPhone = phone;
    const err = await fillConsentGaps(userId, raw);
    if (err) return err;
  } else {
    const parsed = studentSignupSchema.safeParse({ ...raw, method: "phone" });
    if (!parsed.success) {
      const { _form, ...errors } = fieldErrors(parsed.error);
      return { errors, formError: _form };
    }
    const v = parsed.data as { name: string; birthDate: string; parentPhone?: string; phone: string; code: string };
    buyerName = v.name;
    buyerPhone = v.phone;
    const minor = (ageFrom(v.birthDate) ?? 99) < ADULT_AGE;
    const existing = await findUserByPhone(v.phone);
    if (existing) {
      const res = await signIn({ method: "phone", phone: v.phone, code: v.code });
      if (!res.ok) return { errors: { [res.field === "_form" ? "code" : res.field]: res.message } };
      userId = res.userId;
      const err = await fillConsentGaps(userId, { ...raw, consentPd: "on", consentAi: "on" }, v.birthDate);
      if (err) return err;
    } else {
      try {
        ({ userId } = await createAccount({ method: "phone", phone: v.phone, code: v.code }, { name: v.name, birthDate: v.birthDate }));
      } catch (e) {
        const f = authErrorField(e);
        return f === "_form" ? { formError: authErrorMessage(e) } : { errors: { [f]: authErrorMessage(e) } };
      }
      try {
        await recordConsents(userId, consentKindsFor({ student: true, minor }), { parentPhone: minor ? v.parentPhone : undefined });
      } catch (e) {
        console.error("[commerce] consents", e);
        await rollbackUser(userId);
        return { formError: "Не удалось сохранить согласия. Попробуйте ещё раз." };
      }
    }
  }

  // Цена и состав — из предложения на сервере, не из формы.
  const [o] = await db
    .insert(order)
    .values({
      userId,
      schoolId: sch.id,
      offerId: offer.id,
      product: offer.includesExaminer ? PRODUCT.mockSpeaking : PRODUCT.mock,
      amountKzt: offer.priceKzt,
      status: "pending",
      provider: pay.provider,
      installments: pay.installments,
      buyerName,
      buyerPhone,
    })
    .returning();

  const adapter = getAdapter(pay.provider)!;
  const start = await adapter.start({
    id: o.id,
    amountKzt: o.amountKzt,
    buyerPhone,
    installments: o.installments,
    title: offer.title,
  });
  if (start.externalId) await db.update(order).set({ externalId: start.externalId }).where(eq(order.id, o.id));
  if (start.kind === "redirect") return { redirectTo: start.url };
  return { redirectTo: `/shop/order/${o.id}` };
}

/** Недостающие согласия и дата рождения у вошедшего покупателя. null — всё в порядке. */
async function fillConsentGaps(userId: string, raw: Record<string, string>, givenBirthDate?: string): Promise<CheckoutState | null> {
  const gaps = await consentGaps(userId, "student");
  const errors: Record<string, string> = {};
  const on = (k: string) => raw[k] === "on";
  let birthDate: string | undefined;
  if (gaps.birthDate) {
    const b = givenBirthDate ?? raw.birthDate ?? "";
    const age = ageFrom(b);
    if (age === null || age < 6 || age > 100) errors.birthDate = "Проверьте дату рождения.";
    else birthDate = b;
  }
  if (gaps.pd && !on("consentPd")) errors.consentPd = "Без этого согласия мы не можем оформить заказ.";
  if (gaps.ai && !on("consentAi")) errors.consentAi = "Нужно для AI-разбора Writing и Speaking.";
  const minor = gaps.parent || (gaps.birthDate && isMinor(birthDate));
  let parentPhone: string | undefined;
  if (minor) {
    parentPhone = normalizePhone(raw.parentPhone ?? "") ?? undefined;
    if (!parentPhone) errors.parentPhone = "До 18 лет нужен телефон родителя: +7 и 10 цифр.";
    if (!on("consentParent")) errors.consentParent = "До 18 лет нужно согласие родителя.";
  }
  if (Object.keys(errors).length) return { errors };
  try {
    if (birthDate) await db.update(userTable).set({ birthDate, updatedAt: new Date() }).where(eq(userTable.id, userId));
    const kinds = [
      ...(gaps.pd ? (["pd_processing"] as const) : []),
      ...(gaps.ai ? (["cross_border_ai"] as const) : []),
      ...(minor ? (["parent_for_minor"] as const) : []),
    ];
    await recordConsents(userId, [...kinds], { parentPhone });
  } catch (e) {
    console.error("[commerce] consents", e);
    return { formError: "Не удалось сохранить согласия. Попробуйте ещё раз." };
  }
  return null;
}

/**
 * «Оплатить (демо)»: имитация уведомления провайдера тем же путём, что и настоящий вебхук.
 * Только владелец заказа (вошедший на этом поддомене) и только в демо-режиме.
 */
export async function payDemo(slug: string, orderId: string): Promise<{ redirectTo?: string; error?: string }> {
  const sch = await getSchoolBySlug(slug);
  const session = await getSession();
  if (!sch || !session) return { error: "Войдите, чтобы оплатить заказ." };
  const o = await db.query.order.findFirst({ where: and(eq(order.id, orderId), eq(order.schoolId, sch.id)) });
  if (!o || o.userId !== session.user.id) return { error: "Заказ не найден." };
  const r = await simulatePayment(o.id);
  if (r.status !== 200) return { error: "Демо-оплата не прошла. Попробуйте ещё раз." };
  const offer = o.offerId ? await db.query.mockOffer.findFirst({ where: eq(mockOffer.id, o.offerId), columns: { testId: true } }) : null;
  return { redirectTo: offer ? `/tests/${offer.testId}` : `/shop/order/${o.id}` };
}

import type { Exam } from "@/lib/db/schema";

/**
 * Значения order.product для витрины и живого Speaking.
 * Право на живой Speaking хранится не отдельной таблицей, а оплаченными заказами
 * этих видов: одно право = один заказ (см. src/features/examiner/entitlement.ts).
 */
export const PRODUCT = {
  /** Пробник с витрины. */
  mock: "mock_offer",
  /** Пробник с витрины + 15 минут Speaking с экзаменатором школы. */
  mockSpeaking: "mock_offer+speaking",
  /** Право на живой Speaking, выданное школой (без оплаты, provider = manual). */
  speakingGrant: "speaking_grant",
} as const;

export const SPEAKING_PRODUCTS: string[] = [PRODUCT.mockSpeaking, PRODUCT.speakingGrant];

/** 4990 → «4 990 ₸» (неразрывные пробелы). */
export function fmtKzt(n: number | null | undefined) {
  if (n == null) return "—";
  return `${new Intl.NumberFormat("ru-RU").format(n)} ₸`;
}

/** Формат пробника для покупателя. Названия экзаменов — с ®, рядом всегда TRADEMARK_NOTE. */
export const EXAM_FORMAT: Record<Exam, string> = {
  ielts_academic: "Формат IELTS® Academic",
  ielts_general: "Формат IELTS® General Training",
  sat: "Формат Digital SAT®",
  nuet: "Формат NUET",
  ent_english: "ЕНТ · английский",
};

export const ORDER_STATUS_LABEL = {
  pending: "Ждёт оплаты",
  paid: "Оплачен",
  failed: "Не прошёл",
  refunded: "Возврат",
} as const;

export function providerLabel(p: string | null, installments?: number | null) {
  switch (p) {
    case "kaspi":
      return "Kaspi";
    case "kaspi_red":
      return `Kaspi Red${installments ? ` · ${installments} мес.` : ""}`;
    case "invoice":
      return "По счёту";
    case "manual":
      return "Вручную";
    case "halyk":
      return "Halyk";
    default:
      return "—";
  }
}

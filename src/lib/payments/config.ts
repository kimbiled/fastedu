import "server-only";

/**
 * Настройки оплат из окружения. Договора с провайдером пока нет —
 * всё, что связано с Kaspi, выключено, пока не заданы переменные (см. .env.example).
 */

const env = (k: string) => process.env[k]?.trim() || "";

/**
 * Демо-режим: кнопка «Оплатить (демо)» имитирует уведомление провайдера.
 * Вне прода — всегда; в проде — только при PAYMENTS_DEMO=1 (стенд для показа школам).
 */
export function paymentsDemo() {
  return process.env.NODE_ENV !== "production" || env("PAYMENTS_DEMO") === "1";
}

/** Kaspi Pay подключён, когда есть идентификатор мерчанта и ключ API. */
export function kaspiConfigured() {
  return Boolean(env("KASPI_MERCHANT_ID") && env("KASPI_API_KEY"));
}

/** Kaspi Red (рассрочка 0-0-12) — отдельная услуга по договору мерчанта. */
export function kaspiRedEnabled() {
  return env("KASPI_RED_ENABLED") === "1";
}

/** Минимальная сумма для рассрочки, ₸. TODO(founder): уточнить порог в договоре с Kaspi. */
export function kaspiRedMinKzt() {
  const v = Number(env("KASPI_RED_MIN_KZT") || 30000);
  return Number.isInteger(v) && v > 0 ? v : 30000;
}

/** Сроки рассрочки, мес. */
export const KASPI_RED_TERMS = [3, 6, 12] as const;
export type KaspiRedTerm = (typeof KASPI_RED_TERMS)[number];

/** Реквизиты для оплаты по счёту (текст, который видит покупатель). Пусто — способ выключен. */
export function invoiceRequisites() {
  return env("INVOICE_REQUISITES");
}

/**
 * Секрет подписи уведомлений об оплате. В разработке есть значение по умолчанию,
 * чтобы демо-оплата работала из коробки; в проде без секрета вебхук отклоняется.
 */
export function webhookSecret(): string | null {
  const s = env("PAYMENTS_WEBHOOK_SECRET");
  if (s) return s;
  return process.env.NODE_ENV !== "production" ? "dev-payments-secret" : null;
}

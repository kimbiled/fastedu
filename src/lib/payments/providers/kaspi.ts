import "server-only";
import { kaspiConfigured, kaspiRedEnabled, kaspiRedMinKzt, KASPI_RED_TERMS, paymentsDemo } from "../config";
import type { PaymentAdapter } from "../types";
import { fmt, parseSignedEvent } from "./common";

/**
 * Kaspi Pay — ЗАГЛУШКА. Договора с Kaspi пока нет.
 *
 * TODO(kaspi): интеграция по договору мерчанта Kaspi Pay:
 *   1. «Удалённая оплата»: POST в API Kaspi с номером телефона покупателя и суммой →
 *      счёт приходит в приложение Kaspi.kz; либо QR-код (Kaspi QR) на странице заказа.
 *   2. Kaspi присылает уведомление об оплате на /api/payments/kaspi/webhook —
 *      сверить подпись/IP по их документации (src/lib/payments/signature.ts),
 *      сопоставить заказ по нашему order.id (передаём его как externalId/комментарий).
 *   3. Возвраты — через кабинет мерчанта, у нас статус refunded (пока вручную).
 * Переменные: KASPI_MERCHANT_ID, KASPI_API_KEY, KASPI_API_URL.
 *
 * Пока ключей нет: вне прода способ виден, а оплату имитирует кнопка «Оплатить (демо)»
 * через тот же путь, что и настоящий вебхук.
 */
export const kaspi: PaymentAdapter = {
  id: "kaspi",
  label: "Kaspi.kz",
  available: () => kaspiConfigured() || paymentsDemo(),
  async start(order) {
    const d = this.describe(order);
    if (d.demo) return { kind: "demo", text: d.text };
    // TODO(kaspi): выставить счёт через API Kaspi Pay (удалённая оплата по номеру телефона) и вернуть externalId счёта.
    return { kind: "instructions", text: d.text };
  },
  describe(order) {
    if (kaspiConfigured()) {
      return {
        demo: false,
        text: `Счёт на ${fmt(order.amountKzt)} придёт в приложение Kaspi.kz на номер ${order.buyerPhone ?? "покупателя"}. Оплатите его — доступ откроется автоматически.`,
      };
    }
    return { demo: true, text: "Kaspi ещё не подключён. Это демо: кнопка ниже имитирует уведомление об оплате." };
  },
  async parseWebhook(rawBody, headers) {
    // TODO(kaspi): разобрать формат уведомления Kaspi Pay вместо общего.
    return parseSignedEvent(rawBody, headers);
  },
};

/**
 * Kaspi Red — рассрочка 0-0-12 (3, 6 или 12 месяцев без переплаты для покупателя;
 * комиссию за рассрочку платит мерчант по своему договору с Kaspi). ЗАГЛУШКА.
 *
 * Видна только при KASPI_RED_ENABLED=1 и сумме не ниже KASPI_RED_MIN_KZT.
 * TODO(kaspi): Kaspi Red подключается отдельно в договоре мерчанта; срок рассрочки
 * передаётся в счёте, деньги мерчант получает сразу целиком (минус комиссию Kaspi).
 */
export const kaspiRed: PaymentAdapter = {
  id: "kaspi_red",
  label: "Рассрочка Kaspi Red 0-0-12",
  available: (amountKzt) => kaspiRedEnabled() && amountKzt >= kaspiRedMinKzt() && (kaspiConfigured() || paymentsDemo()),
  async start(order) {
    const d = this.describe(order);
    if (d.demo) return { kind: "demo", text: d.text };
    // TODO(kaspi): выставить счёт Kaspi Red с выбранным сроком (order.installments).
    return { kind: "instructions", text: d.text };
  },
  describe(order) {
    const months = KASPI_RED_TERMS.find((t) => t === order.installments) ?? 3;
    const perMonth = fmt(Math.ceil(order.amountKzt / months));
    if (kaspiConfigured()) {
      return {
        demo: false,
        text: `Счёт с рассрочкой на ${months} мес. (около ${perMonth} в месяц) придёт в Kaspi.kz на номер ${order.buyerPhone ?? "покупателя"}.`,
      };
    }
    return { demo: true, text: `Рассрочка на ${months} мес., около ${perMonth} в месяц. Kaspi ещё не подключён — это демо: кнопка ниже имитирует уведомление об оплате.` };
  },
  async parseWebhook(rawBody, headers) {
    return parseSignedEvent(rawBody, headers);
  },
};

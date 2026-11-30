import "server-only";
import { invoiceRequisites } from "../config";
import type { PaymentAdapter } from "../types";
import { fmt, parseSignedEvent } from "./common";

/**
 * Оплата по счёту (перевод на расчётный счёт). Включается, когда заданы
 * INVOICE_REQUISITES. Поступление сверяет администратор и отмечает заказ
 * оплаченным вручную (manual) — автоматического уведомления у банка нет.
 * TODO(founder): выписка банка → автоматическая сверка по номеру заказа.
 */
export const invoice: PaymentAdapter = {
  id: "invoice",
  label: "Перевод по счёту",
  available: () => Boolean(invoiceRequisites()),
  async start(order) {
    return { kind: "instructions", text: this.describe(order).text };
  },
  describe(order) {
    return {
      demo: false,
      text: `Переведите ${fmt(order.amountKzt)} по реквизитам: ${invoiceRequisites()}. В назначении платежа укажите номер заказа ${order.id.slice(0, 8)}. Школа отметит оплату после поступления.`,
    };
  },
  async parseWebhook(rawBody, headers) {
    return parseSignedEvent(rawBody, headers);
  },
};

import "server-only";
import type { PaymentAdapter } from "../types";

/**
 * Ручная отметка: оплата наличными в школе, перевод, подарочный доступ.
 * Отмечает только владелец/админ школы, с обязательной заметкой
 * (кто, когда, на каком основании) — см. markPaidManually в src/features/commerce/actions.ts.
 * Покупателю на витрине не предлагается; уведомлений не принимает.
 */
export const manual: PaymentAdapter = {
  id: "manual",
  label: "Отмечено вручную",
  available: () => false,
  async start() {
    return { kind: "instructions", text: "Оплату отметит школа." };
  },
  describe() {
    return { demo: false, text: "Оплату отметит школа." };
  },
  async parseWebhook() {
    return null;
  },
};

import type { PaymentProvider as ProviderId } from "@/lib/db/schema";

export type { ProviderId };

/** Заказ глазами адаптера: только то, что нужно провайдеру. Сумма — целые тенге. */
export type PayableOrder = {
  id: string;
  amountKzt: number;
  buyerPhone: string | null;
  installments: number | null;
  /** Название позиции для счёта в приложении банка. */
  title: string;
};

/**
 * Что показать покупателю после создания заказа:
 *   redirect     — уйти на страницу оплаты провайдера;
 *   instructions — показать текст (счёт пришёл в Kaspi, реквизиты для перевода);
 *   demo         — провайдер не подключён, оплату имитирует кнопка «Оплатить (демо)».
 */
export type PaymentStart =
  | { kind: "redirect"; url: string; externalId?: string }
  | { kind: "instructions"; text: string; externalId?: string }
  | { kind: "demo"; text: string; externalId?: string };

/** Событие оплаты, разобранное из уведомления провайдера (вебхука). */
export type PaymentEvent = {
  orderId: string;
  externalId: string;
  status: "paid" | "failed";
  amountKzt: number;
};

export interface PaymentAdapter {
  id: ProviderId;
  /** Подпись для покупателя или администратора. */
  label: string;
  /** Можно ли сейчас принимать оплату этим способом (env, договор, сумма). */
  available(amountKzt: number): boolean;
  /** Начать оплату: выставить счёт / получить ссылку. Вызывается ОДИН раз, после создания заказа. */
  start(order: PayableOrder): Promise<PaymentStart>;
  /** Что показать на странице заказа, пока он ждёт оплаты. Без побочных эффектов. */
  describe(order: PayableOrder): { text: string; demo: boolean };
  /**
   * Разобрать уведомление провайдера. Подпись проверяется ДО разбора;
   * неверная подпись или формат → null (вебхук ответит 400).
   */
  parseWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null>;
}

import "server-only";
import { KASPI_RED_TERMS, kaspiRedEnabled, kaspiRedMinKzt, paymentsDemo, kaspiConfigured } from "./config";
import { invoice } from "./providers/invoice";
import { kaspi, kaspiRed } from "./providers/kaspi";
import { manual } from "./providers/manual";
import type { PaymentAdapter, ProviderId } from "./types";

/**
 * Реестр способов оплаты. Halyk ePay в типе PaymentProvider есть, адаптера пока нет.
 */
const ADAPTERS: Partial<Record<ProviderId, PaymentAdapter>> = {
  kaspi,
  kaspi_red: kaspiRed,
  invoice,
  manual,
};

export function getAdapter(id: string): PaymentAdapter | null {
  return (ADAPTERS as Record<string, PaymentAdapter | undefined>)[id] ?? null;
}

/** Способ оплаты, доступный покупателю на витрине при этой цене. */
export type CheckoutMethod = { id: ProviderId; label: string; terms?: readonly number[] };

/** Способы оплаты для витрины — решает сервер, браузеру только список. */
export function checkoutMethods(amountKzt: number): CheckoutMethod[] {
  const out: CheckoutMethod[] = [];
  for (const a of [kaspi, kaspiRed, invoice]) {
    if (!a.available(amountKzt)) continue;
    out.push(a.id === "kaspi_red" ? { id: a.id, label: a.label, terms: KASPI_RED_TERMS } : { id: a.id, label: a.label });
  }
  return out;
}

/** Сводка для страницы «Витрина»: что включено и почему. */
export function paymentsStatus() {
  return {
    demo: paymentsDemo(),
    kaspi: kaspiConfigured(),
    kaspiRed: kaspiRedEnabled(),
    kaspiRedMinKzt: kaspiRedMinKzt(),
  };
}

export { KASPI_RED_TERMS };
export type { PaymentAdapter, PaymentEvent, PaymentStart, ProviderId } from "./types";

/**
 * Раздел выручки витрины: доля школы и комиссия платформы. Только целые тенге.
 * Комиссия округляется до тенге по обычным правилам, остаток — школе,
 * так что сумма частей всегда равна сумме заказа.
 */
export function splitRevenue(amountKzt: number, feePct: number) {
  if (!Number.isInteger(amountKzt) || amountKzt < 0) throw new Error("Сумма заказа — целое число тенге ≥ 0");
  const pct = Math.min(100, Math.max(0, feePct));
  const platformFeeKzt = Math.round((amountKzt * pct) / 100);
  return { platformFeeKzt, schoolShareKzt: amountKzt - platformFeeKzt };
}

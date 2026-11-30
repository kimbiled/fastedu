/**
 * Округление баллов по правилам IELTS: к ближайшей 0.5,
 * x.25 → x.5, x.75 → следующее целое (x.125 → x.0, x.375 → x.5 и т.д.).
 */
export function roundBand(x: number): number {
  const r = Math.round(x * 2 + 1e-9) / 2;
  return Math.min(9, Math.max(0, r));
}

/** Балл критерия от модели: 0–9, шаг 0.5. */
export function clampCriterion(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return roundBand(x);
}

export function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Итог задания/части = среднее четырёх критериев, округлённое по IELTS. */
export function overallFromCriteria(criteria: Record<string, number>): number {
  const vals = Object.values(criteria);
  return vals.length ? roundBand(mean(vals)) : 0;
}

/** Writing: Task 2 весит вдвое больше Task 1. Если одного задания нет — берём другое. */
export function writingBand(task1?: number, task2?: number): number | undefined {
  if (task1 != null && task2 != null) return roundBand((task1 + 2 * task2) / 3);
  if (task2 != null) return task2;
  if (task1 != null) return task1;
  return undefined;
}

/** Speaking: среднее частей. */
export function speakingBand(parts: number[]): number | undefined {
  return parts.length ? roundBand(mean(parts)) : undefined;
}

/** Overall IELTS — только когда есть все четыре раздела. */
export function overallBand(s: { listening?: number; reading?: number; writing?: number; speaking?: number }) {
  const four = [s.listening, s.reading, s.writing, s.speaking];
  if (four.some((x) => typeof x !== "number")) return undefined;
  return roundBand(mean(four as number[]));
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

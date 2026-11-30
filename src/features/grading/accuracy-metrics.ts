/**
 * Метрики согласия AI с преподавателем — чистые функции без базы.
 * Используются страницей школы, публичной страницей /accuracy и
 * scripts/grading-eval.ts (одинаковые формулы везде).
 *
 * Пара = оценка AI (исходный черновик) и итоговая оценка человека по одной работе.
 * Считаем:
 *  - within05 — доля оценок, отличающихся не больше чем на 0.5 band;
 *  - exact    — доля точных совпадений;
 *  - mae      — средняя абсолютная разница, band;
 *  - bias     — среднее (AI − человек): > 0 — AI в среднем завышает;
 *  - higher / lower / same — сколько раз AI выше, ниже, совпал.
 */

export const MIN_SAMPLE = 30;
const EPS = 1e-9;

export type Section = "writing" | "speaking";
export type Scores = { criteria: Record<string, number>; overall: number };
export type ScorePair = { id: string; section: Section; ai: Scores; human: Scores };

export type Agreement = { n: number; within05: number; exact: number; mae: number; bias: number; higher: number; lower: number; same: number };

/** Критерии в порядке бланка; у Writing TR (Task 2) и TA (Task 1) — одна строка. */
export const CRITERIA: Record<Section, { key: string; label: string; keys: string[] }[]> = {
  writing: [
    { key: "TASK", label: "TR/TA", keys: ["TR", "TA"] },
    { key: "CC", label: "CC", keys: ["CC"] },
    { key: "LR", label: "LR", keys: ["LR"] },
    { key: "GRA", label: "GRA", keys: ["GRA"] },
  ],
  speaking: [
    { key: "FC", label: "FC", keys: ["FC"] },
    { key: "LR", label: "LR", keys: ["LR"] },
    { key: "GRA", label: "GRA", keys: ["GRA"] },
    { key: "P", label: "P", keys: ["P"] },
  ],
};

export type CriterionAgreement = Agreement & { section: Section; key: string; label: string };

export type AccuracyReport = {
  /** Пар (работ) всего */
  n: number;
  bySection: Record<Section, number>;
  /** Итоговый балл работы */
  overall: Agreement;
  /** Все пары критериев вместе */
  criteria: Agreement;
  perCriterion: CriterionAgreement[];
  /** Хватает ли данных для честных цифр (n ≥ MIN_SAMPLE) */
  enough: boolean;
};

/** Speaking, если среди критериев есть FC или P; иначе Writing. */
export function sectionOf(criteria: Record<string, number> | null | undefined): Section {
  const keys = Object.keys(criteria ?? {});
  return keys.includes("FC") || keys.includes("P") ? "speaking" : "writing";
}

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function agreement(diffs: number[]): Agreement {
  const n = diffs.length;
  if (!n) return { n: 0, within05: 0, exact: 0, mae: 0, bias: 0, higher: 0, lower: 0, same: 0 };
  let within = 0, exact = 0, abs = 0, sum = 0, higher = 0, lower = 0;
  for (const d of diffs) {
    if (Math.abs(d) <= 0.5 + EPS) within++;
    if (Math.abs(d) < EPS) exact++;
    else if (d > 0) higher++;
    else lower++;
    abs += Math.abs(d);
    sum += d;
  }
  return { n, within05: within / n, exact: exact / n, mae: abs / n, bias: sum / n, higher, lower, same: exact };
}

function criterionValue(c: Record<string, number>, keys: string[]) {
  for (const k of keys) if (isNum(c[k])) return c[k];
  return undefined;
}

/** Разницы AI − человек по критерию (только где оценены оба). */
function criterionDiffs(pairs: ScorePair[], section: Section, keys: string[]) {
  const out: number[] = [];
  for (const p of pairs) {
    if (p.section !== section) continue;
    const a = criterionValue(p.ai.criteria, keys);
    const h = criterionValue(p.human.criteria, keys);
    if (a != null && h != null) out.push(a - h);
  }
  return out;
}

export function computeAccuracy(pairs: ScorePair[], minSample = MIN_SAMPLE): AccuracyReport {
  const valid = pairs.filter((p) => isNum(p.ai.overall) && isNum(p.human.overall));
  const perCriterion: CriterionAgreement[] = [];
  const all: number[] = [];
  for (const section of ["writing", "speaking"] as const) {
    for (const c of CRITERIA[section]) {
      const diffs = criterionDiffs(valid, section, c.keys);
      all.push(...diffs);
      perCriterion.push({ section, key: c.key, label: c.label, ...agreement(diffs) });
    }
  }
  return {
    n: valid.length,
    bySection: {
      writing: valid.filter((p) => p.section === "writing").length,
      speaking: valid.filter((p) => p.section === "speaking").length,
    },
    overall: agreement(valid.map((p) => p.ai.overall - p.human.overall)),
    criteria: agreement(all),
    perCriterion,
    enough: valid.length >= minSample,
  };
}

/** Насколько сильно разошлись: сначала по итогу, потом по сумме критериев. */
export function disagreementScore(p: ScorePair) {
  let sum = 0;
  let max = 0;
  for (const c of CRITERIA[p.section]) {
    const a = criterionValue(p.ai.criteria, c.keys);
    const h = criterionValue(p.human.criteria, c.keys);
    if (a == null || h == null) continue;
    sum += Math.abs(a - h);
    max = Math.max(max, Math.abs(a - h));
  }
  return { overall: p.ai.overall - p.human.overall, max, sum };
}

/** Самые большие расхождения (без полных совпадений). */
export function biggestDisagreements<T extends ScorePair>(pairs: T[], limit = 10): (T & { diff: ReturnType<typeof disagreementScore> })[] {
  return pairs
    .map((p) => ({ ...p, diff: disagreementScore(p) }))
    .filter((p) => p.diff.sum > EPS || Math.abs(p.diff.overall) > EPS)
    .sort((a, b) => Math.abs(b.diff.overall) - Math.abs(a.diff.overall) || b.diff.max - a.diff.max || b.diff.sum - a.diff.sum)
    .slice(0, limit);
}

/** Форматирование для текста: 0.734 → «73%», 0.25 → «+0.25». */
export const fmtPct = (x: number) => `${Math.round(x * 100)}%`;
export const fmtSigned = (x: number, digits = 2) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toFixed(digits)}`;

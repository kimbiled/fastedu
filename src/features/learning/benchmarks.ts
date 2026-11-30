/**
 * Анонимное сравнение школы с медианой платформы. Чистые функции.
 *
 * Правила:
 *  — в медиану идут только школы, которые разрешили участие (school.shareBenchmarks);
 *  — школа смотрящего в медиану не входит;
 *  — школа попадает в медиану по показателю, только если у неё достаточно данных (minN);
 *  — нужно не меньше MIN_OTHER_SCHOOLS других школ, иначе сравнения нет;
 *  — наружу уходит только медиана и число школ, никаких имён и значений отдельных школ.
 */
export const MIN_OTHER_SCHOOLS = 3;

export type MetricKey = "attendance" | "homework" | "turnaround" | "improving";

export type MetricDef = {
  key: MetricKey;
  label: string;
  /** Как читать: выше — лучше или ниже — лучше */
  better: "higher" | "lower";
  unit: "%" | "h";
  /** Минимальный объём данных школы, чтобы её значение что-то значило */
  minN: number;
  /** Что считается в n */
  nLabel: string;
  hint: string;
};

export const METRICS: MetricDef[] = [
  { key: "attendance", label: "Посещаемость", better: "higher", unit: "%", minN: 20, nLabel: "отметок", hint: "Доля отметок «был» и «опоздал», 30 дней" },
  { key: "homework", label: "Сдача домашки", better: "higher", unit: "%", minN: 10, nLabel: "сдач по сроку", hint: "Сдано из заданных, сроки за 8 недель" },
  { key: "turnaround", label: "От сдачи до отзыва", better: "lower", unit: "h", minN: 5, nLabel: "проверок", hint: "Медиана часов до публикации проверки, 30 дней" },
  { key: "improving", label: "Ученики с ростом балла", better: "higher", unit: "%", minN: 3, nLabel: "учеников", hint: "Последний балл выше первого, 180 дней" },
];

/** Значение показателя одной школы: value — в процентах (0–100) или часах; n — объём данных. */
export type SchoolMetric = { schoolId: string; shares: boolean; value: number | null; n: number };

export type BenchmarkRow = {
  key: MetricKey;
  own: number | null;
  ownN: number;
  /** Хватает ли у самой школы данных */
  ownEnough: boolean;
  median: number | null;
  /** Сколько других школ вошло в медиану */
  schools: number;
  /** better | worse | same — с учётом направления; null — сравнивать нечего */
  verdict: "better" | "worse" | "same" | null;
};

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** «На уровне»: разница меньше 3 п.п. или 10 % для часов. */
function compare(def: MetricDef, own: number, med: number): BenchmarkRow["verdict"] {
  const diff = own - med;
  const same = def.unit === "%" ? Math.abs(diff) < 3 : Math.abs(diff) <= Math.max(1, med * 0.1);
  if (same) return "same";
  const higherIsBetter = def.better === "higher";
  return diff > 0 === higherIsBetter ? "better" : "worse";
}

export function benchmarkRow(def: MetricDef, viewerSchoolId: string, all: SchoolMetric[]): BenchmarkRow {
  const own = all.find((m) => m.schoolId === viewerSchoolId);
  const others = all.filter((m) => m.schoolId !== viewerSchoolId && m.shares && m.value != null && m.n >= def.minN).map((m) => m.value!);
  const med = others.length >= MIN_OTHER_SCHOOLS ? median(others) : null;
  const ownEnough = !!own && own.value != null && own.n >= def.minN;
  return {
    key: def.key,
    own: own?.value ?? null,
    ownN: own?.n ?? 0,
    ownEnough,
    median: med,
    schools: med == null ? 0 : others.length,
    verdict: med != null && ownEnough ? compare(def, own!.value!, med) : null,
  };
}

export function benchmarkTable(viewerSchoolId: string, byMetric: Record<MetricKey, SchoolMetric[]>): BenchmarkRow[] {
  return METRICS.map((d) => benchmarkRow(d, viewerSchoolId, byMetric[d.key] ?? []));
}

/** Улучшился ли ученик: в самой длинной серии (≥ 2 работ) последний балл выше первого. */
export function isImproving(series: { at: number; score: number }[][]): boolean | null {
  const best = series.filter((s) => s.length >= 2).sort((a, b) => b.length - a.length)[0];
  if (!best) return null;
  const s = [...best].sort((a, b) => a.at - b.at);
  return s.at(-1)!.score > s[0].score;
}

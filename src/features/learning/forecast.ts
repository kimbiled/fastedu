/**
 * Прогноз «сколько недель до вашего балла». Чистые функции без БД —
 * проверяются скриптом learning.test.ts (`npx tsx src/features/learning/learning.test.ts`).
 *
 * Метод: устойчивый линейный тренд Тейла — Сена (медиана наклонов всех пар
 * работ) — одна случайная удачная или провальная работа его не ломает.
 * Диапазон недель — из разброса наклонов (квартили), а не одно «точное» число:
 * это оценка, и интерфейс так её и подписывает.
 */
import type { Exam } from "@/lib/db/schema";

export const WEEK_MS = 7 * 864e5;
const DAY_MS = 864e5;

/** Минимум оценённых работ для прогноза. */
export const MIN_POINTS = 3;
/** Работы должны быть разнесены во времени хотя бы на столько дней. */
export const MIN_SPAN_DAYS = 14;
/** Дальше двух лет прогноз не называем — «при текущем темпе больше двух лет». */
export const MAX_WEEKS = 104;

export type ExamScale = {
  min: number;
  max: number;
  step: number;
  label: string;
  short: string;
  decimals: number;
  /** Подпись к числу: «%» для NUET, « из 50» для ЕНТ */
  suffix?: string;
  /** Пояснение шкалы под полем цели */
  hint: string;
};

/** Шкалы целей. NUET и ЕНТ — по шкале теста школы, поэтому границы широкие. */
export const EXAM_SCALE: Record<Exam, ExamScale> = {
  ielts_academic: { min: 1, max: 9, step: 0.5, label: "IELTS Academic", short: "IELTS", decimals: 1, hint: "От 1 до 9, шаг 0,5" },
  ielts_general: { min: 1, max: 9, step: 0.5, label: "IELTS General Training", short: "IELTS", decimals: 1, hint: "От 1 до 9, шаг 0,5" },
  sat: { min: 400, max: 1600, step: 10, label: "SAT", short: "SAT", decimals: 0, hint: "От 400 до 1600, шаг 10" },
  // NUET: официальная шкала стандартизирована и таблица пересчёта не публикуется — цель в % баллов пробника.
  nuet: { min: 1, max: 100, step: 1, label: "NUET", short: "NUET", decimals: 0, suffix: "%", hint: "% баллов пробника, оценочно" },
  // ЕНТ, иностранный язык: максимум 50 баллов.
  ent_english: { min: 1, max: 50, step: 1, label: "ЕНТ, английский", short: "ЕНТ", decimals: 0, suffix: " из 50", hint: "Баллы из 50" },
};

export const EXAMS = Object.keys(EXAM_SCALE) as Exam[];

export function fmtScore(exam: Exam, v: number, withSuffix = true): string {
  const s = EXAM_SCALE[exam];
  const n = s.decimals ? v.toFixed(s.decimals).replace(".", ",") : String(Math.round(v));
  return withSuffix && s.suffix ? `${n}${s.suffix}` : n;
}

/** Проверка цели: число в шкале, кратное шагу. Возвращает текст ошибки или null. */
export function validateTarget(exam: Exam, target: number): string | null {
  const s = EXAM_SCALE[exam];
  if (!Number.isFinite(target)) return "Введите балл числом";
  if (target < s.min || target > s.max) return `Балл ${s.short} — от ${s.min} до ${s.max}`;
  const k = target / s.step;
  if (Math.abs(k - Math.round(k)) > 1e-6) return s.step === 0.5 ? "Балл IELTS — с шагом 0,5" : `Балл ${s.short} — с шагом ${s.step}`;
  return null;
}

export type ScorePoint = {
  /** Время работы, мс */
  at: number;
  score: number;
  /** Что это за работа: «Пробник · Listening + Reading», «Эссе: Task 2 …» */
  label: string;
};

export type GoalInput = { exam: Exam; target: number; examDate?: string | null };

export type ByDate = {
  /** Недель до экзамена (может быть дробным) */
  weeksLeft: number;
  /** Прогнозный балл к дате экзамена при текущем темпе */
  projected: number;
  /** ok — успеваете с запасом; edge — на грани (в пределах разброса); late — не успеваете; past — дата прошла */
  verdict: "ok" | "edge" | "late" | "past";
  /** Какой нужен темп, баллов в неделю, чтобы успеть */
  neededPerWeek: number;
};

export type Forecast =
  | { kind: "no_data" }
  | { kind: "need_more"; have: number; need: number; latest: number | null; latestAtTarget: boolean }
  | { kind: "short_span"; have: number; spanDays: number; waitDays: number }
  | { kind: "reached"; level: number; recent: number; confirmed: boolean; have: number }
  /** falling — балл снижается; снижение вперёд не продлеваем */
  | { kind: "flat"; level: number; levelAt: number; perWeek: number; falling: boolean; have: number; byDate: ByDate | null }
  | {
      kind: "eta";
      level: number;
      /** Момент, к которому относится level, — последняя работа (дальше данных тренд не тянем) */
      levelAt: number;
      perWeek: number;
      weeksLow: number;
      /** null — верхнюю границу при таком разбросе назвать нельзя */
      weeksHigh: number | null;
      weeksMid: number;
      /** true — дольше MAX_WEEKS */
      beyond: boolean;
      have: number;
      byDate: ByDate | null;
    };

export const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Квантиль с линейной интерполяцией (p от 0 до 1). */
export function quantile(xs: number[], p: number) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

/**
 * Тренд Тейла — Сена. Наклон — баллов в неделю. Пары работ ближе 3 дней
 * не используются: два пробника за один вечер дают бессмысленно крутой наклон.
 */
export function theilSen(points: ScorePoint[]) {
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      const dt = (points[j].at - points[i].at) / WEEK_MS;
      if (Math.abs(dt) * 7 < 3) continue;
      slopes.push((points[j].score - points[i].score) / dt);
    }
  if (!slopes.length) return null;
  const slope = median(slopes);
  const intercept = median(points.map((p) => p.score - slope * (p.at / WEEK_MS)));
  return { slope, intercept, q1: quantile(slopes, 0.25), q3: quantile(slopes, 0.75), at: (t: number) => intercept + slope * (t / WEEK_MS) };
}

function byDate(goal: GoalInput, now: number, level: number, perWeek: number, weeks: { mid: number; high: number | null } | null): ByDate | null {
  if (!goal.examDate || !/^\d{4}-\d{2}-\d{2}$/.test(goal.examDate)) return null;
  // Экзамен — утро дня по Казахстану (UTC+5).
  const exam = Date.parse(`${goal.examDate}T09:00:00+05:00`);
  if (!Number.isFinite(exam)) return null;
  const weeksLeft = (exam - now) / WEEK_MS;
  const gap = goal.target - level;
  if (weeksLeft <= 0) return { weeksLeft, projected: level, verdict: "past", neededPerWeek: 0 };
  // Снижение вперёд не продлеваем: прогноз к дате — не ниже текущего уровня.
  const projected = level + Math.max(0, perWeek) * weeksLeft;
  let verdict: ByDate["verdict"] = "late";
  if (weeks) {
    if (weeks.high != null && weeks.high <= weeksLeft) verdict = "ok";
    else if (weeks.mid <= weeksLeft) verdict = "edge";
  }
  return { weeksLeft, projected, verdict, neededPerWeek: Math.max(0, gap / weeksLeft) };
}

/**
 * Прогноз по реальным оценённым работам. points — в любом порядке.
 * now передаётся явно (тесты, единое время запроса).
 */
export function forecast(raw: ScorePoint[], goal: GoalInput, now: number): Forecast {
  const scale = EXAM_SCALE[goal.exam];
  const points = raw.filter((p) => Number.isFinite(p.score) && Number.isFinite(p.at) && p.at <= now + DAY_MS).sort((a, b) => a.at - b.at);
  if (!points.length) return { kind: "no_data" };

  const latest = points.at(-1)!.score;
  if (points.length < MIN_POINTS) {
    return { kind: "need_more", have: points.length, need: MIN_POINTS - points.length, latest, latestAtTarget: latest >= goal.target };
  }

  const recent = median(points.slice(-3).map((p) => p.score));
  const spanDays = (points.at(-1)!.at - points[0].at) / DAY_MS;
  const ts = theilSen(points);
  const lastAt = points.at(-1)!.at;

  if (recent >= goal.target) {
    return { kind: "reached", level: ts ? clamp(ts.at(lastAt), scale) : recent, recent, confirmed: true, have: points.length };
  }
  if (spanDays < MIN_SPAN_DAYS || !ts) {
    return { kind: "short_span", have: points.length, spanDays: Math.round(spanDays), waitDays: Math.max(1, Math.ceil(MIN_SPAN_DAYS - spanDays)) };
  }

  // Уровень — по тренду в момент последней работы: после неё новых данных нет.
  const level = clamp(ts.at(lastAt), scale);
  const gap = goal.target - level;
  if (gap <= 0) {
    // Тренд уже на уровне цели, а последние работы — ещё нет: подтвердит следующая работа.
    return { kind: "reached", level, recent, confirmed: false, have: points.length };
  }

  // «Не растёт»: меньше одного шага шкалы за полгода.
  const perWeek = ts.slope;
  if (perWeek * 26 < scale.step) {
    return { kind: "flat", level, levelAt: lastAt, perWeek, falling: perWeek * 26 <= -scale.step, have: points.length, byDate: byDate(goal, now, level, perWeek, null) };
  }

  const mid = gap / perWeek;
  // Диапазон из разброса наклонов, но не уже ±20 % — иначе это ложная точность.
  let low = ts.q3 > perWeek ? gap / ts.q3 : mid;
  let high: number | null = ts.q1 > 0 && ts.q1 * 26 >= scale.step ? gap / ts.q1 : null;
  low = Math.min(low, mid * 0.8);
  if (high != null) high = Math.max(high, mid * 1.25);

  const weeksLow = Math.max(1, Math.floor(low));
  const weeksMid = Math.max(1, Math.round(mid));
  const weeksHigh = high == null || high > MAX_WEEKS ? null : Math.max(weeksLow + 1, Math.ceil(high));

  return {
    kind: "eta",
    level,
    levelAt: lastAt,
    perWeek,
    weeksLow,
    weeksHigh,
    weeksMid,
    beyond: mid > MAX_WEEKS,
    have: points.length,
    byDate: byDate(goal, now, level, perWeek, { mid, high: high == null || high > MAX_WEEKS ? null : high }),
  };
}

function clamp(v: number, s: ExamScale) {
  return Math.max(s.min, Math.min(s.max, v));
}

/** «8 недель», «1 неделя», «3 недели». */
export function weeksWord(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} неделя`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} недели`;
  return `${n} недель`;
}

/** «1 работа», «2 работы», «5 работ». */
export function worksWord(n: number, adj = "оценённ") {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ${adj}ая работа`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ${adj}ые работы`;
  return `${n} ${adj}ых работ`;
}

/** «по 1 оценённой работе», «по 4 оценённым работам». */
export function worksDat(n: number) {
  return n % 10 === 1 && n % 100 !== 11 ? `${n} оценённой работе` : `${n} оценённым работам`;
}

/** Темп словами: «+0,1 балла в неделю», «+12 баллов в неделю». */
export function paceWords(exam: Exam, perWeek: number) {
  const s = EXAM_SCALE[exam];
  const v = s.decimals ? Math.round(perWeek * 100) / 100 : Math.round(perWeek * 10) / 10;
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${String(Math.abs(v)).replace(".", ",")} в неделю`;
}

/**
 * Подсчёт баллов пробных экзаменов. Чистые функции без БД — проверяются
 * скриптом scoring.test.ts (`npx tsx src/features/mock/scoring.test.ts`).
 *
 * ВСЕ БАЛЛЫ ОЦЕНОЧНЫЕ. Официальные шкалы IELTS и SAT не публикуются
 * полностью; здесь — широко опубликованные приблизительные таблицы
 * пересчёта (IELTS) и наша собственная калибровка (SAT, см. satSectionScore).
 */
import type { AnyQuestion, ExamQuestion, ExamSection, PartialRule } from "@/content/tests/types";

/* ── Нормализация ответов ───────────────────────────────────────── */

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const letter = (i: number) => LETTERS[i] ?? String(i + 1);

/** Регистр, пробелы по краям и внутри, кавычки и точка в конце не важны. */
export function norm(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'«]+|["'».]+$/g, "")
    .trim();
}

/**
 * Вариант ответа на вопрос с выбором → буква ("A", "B"…).
 * Принимает и букву, и полный текст варианта (удобно для авторов тестов).
 */
export function choiceLetter(options: string[], value: unknown): string | null {
  if (Array.isArray(value)) return null;
  const v = norm(value);
  if (!v) return null;
  if (/^[a-z]$/.test(v)) {
    const i = LETTERS.indexOf(v.toUpperCase());
    return i < options.length ? LETTERS[i] : null;
  }
  // "B. text" / "B) text" → B
  const m = /^([a-z])[.)]\s/.exec(v);
  if (m && LETTERS.indexOf(m[1].toUpperCase()) < options.length) return m[1].toUpperCase();
  const idx = options.findIndex((o) => norm(o) === v || norm(o.replace(/^[A-Z][.)]\s*/, "")) === v);
  return idx >= 0 ? letter(idx) : null;
}

const TFNG: Record<string, string> = {
  true: "TRUE", t: "TRUE", false: "FALSE", f: "FALSE",
  "not given": "NOT GIVEN", ng: "NOT GIVEN", notgiven: "NOT GIVEN",
  yes: "YES", y: "YES", no: "NO", n: "NO",
};
function tfng(v: unknown) {
  const n = norm(v);
  return TFNG[n] ?? TFNG[n.replace(/\s/g, "")] ?? n.toUpperCase();
}

/** "3/4", "0.75", ".75", "-2", "1,5" → число; иначе null. */
export function parseNumber(s: unknown): number | null {
  const v = norm(s).replace(/\s/g, "").replace(",", ".");
  if (!v) return null;
  const frac = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(v);
  if (frac) {
    const d = Number(frac[2]);
    return d === 0 ? null : Number(frac[1]) / d;
  }
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(v)) return Number(v);
  return null;
}

const asList = (x: string | string[]) => (Array.isArray(x) ? x : [x]);

/** Поля секционных экзаменов (NUET, ЕНТ); у вопросов IELTS/SAT их нет. */
type Extra = Pick<ExamQuestion, "points" | "partial">;
const extra = (q: AnyQuestion) => q as AnyQuestion & Extra;

/**
 * Сколько баллов стоит вопрос. По умолчанию: multi_choice «выберите ДВА» — 2 балла,
 * как в IELTS; match_pairs — балл за пару. Явное q.points важнее (секционные экзамены).
 */
export function marksFor(q: AnyQuestion): number {
  const p = extra(q).points;
  if (typeof p === "number" && p > 0) return p;
  if (q.type === "multi_choice") return Math.max(1, q.pick);
  if (q.type === "match_pairs") return Math.max(1, q.items.length);
  return 1;
}

/** Балл за выбор/пары по правилу частичного балла. */
function partialScore(rule: PartialRule, max: number, right: number, errors: number, perfect: boolean) {
  if (rule === "all_or_nothing") return perfect ? max : 0;
  if (rule === "minus_error") return Math.max(0, max - errors);
  return Math.min(max, right);
}

/** Сколько баллов набрал ответ (0…marksFor(q)). */
export function scoreQuestion(q: AnyQuestion, answer: unknown): number {
  const key = q.explain.answer;
  if (answer === undefined || answer === null || answer === "") return 0;
  switch (q.type) {
    case "single_choice":
    case "matching": {
      const a = choiceLetter(q.options, answer);
      return a !== null && asList(key).some((k) => choiceLetter(q.options, k) === a) ? marksFor(q) : 0;
    }
    case "multi_choice": {
      const keys = new Set(asList(key).map((k) => choiceLetter(q.options, k)).filter(Boolean));
      const picked = [...new Set((Array.isArray(answer) ? answer : [answer]).map((a) => choiceLetter(q.options, a)))];
      const rule = extra(q).partial;
      if (!rule) {
        // IELTS: больше вариантов, чем просили, — считаем только первые pick (как в бланке).
        return Math.min(q.pick, picked.slice(0, q.pick).filter((p) => p && keys.has(p)).length);
      }
      const valid = picked.filter((p): p is string => Boolean(p));
      if (!valid.length) return 0;
      const right = valid.filter((p) => keys.has(p)).length;
      const errors = valid.length - right + (keys.size - right);
      return partialScore(rule, marksFor(q), right, errors, errors === 0);
    }
    case "match_pairs": {
      const keys = asList(key);
      const got = Array.isArray(answer) ? answer : [];
      let right = 0;
      for (let i = 0; i < q.items.length; i++) {
        const a = choiceLetter(q.options, got[i]);
        if (a !== null && a === choiceLetter(q.options, keys[i])) right++;
      }
      if (!got.some((x) => choiceLetter(q.options, x))) return 0;
      const max = marksFor(q);
      const rule = extra(q).partial ?? "per_correct";
      const wrong = q.items.length - right;
      // per_correct: доля верных пар от максимума (2 пары по 1 баллу, 4 пары за 2 балла → по 0.5)
      if (rule === "per_correct") return Math.floor((right / q.items.length) * max * 100) / 100;
      return partialScore(rule, max, right, wrong, wrong === 0);
    }
    case "true_false_ng":
    case "yes_no_ng":
      return asList(key).some((k) => tfng(k) === tfng(answer)) ? marksFor(q) : 0;
    case "gap_fill":
      return asList(key).some((k) => norm(k) === norm(answer)) ? marksFor(q) : 0;
    case "numeric": {
      const n = parseNumber(answer);
      return asList(key).some((k) => {
        const kn = parseNumber(k);
        return (kn !== null && n !== null && Math.abs(kn - n) < 1e-6) || norm(k) === norm(answer);
      })
        ? marksFor(q)
        : 0;
    }
  }
}

export function scoreQuestions(questions: AnyQuestion[], answers: Record<string, unknown>) {
  let correct = 0;
  let total = 0;
  for (const q of questions) {
    total += marksFor(q);
    correct += scoreQuestion(q, answers[q.id]);
  }
  return { correct, total };
}

/** Правильный ответ для показа в разборе: "B", "A, C", "TRUE", "seven / 7", "1 → C · 2 → A". */
export function displayKey(q: AnyQuestion): string {
  const key = asList(q.explain.answer);
  if (q.type === "match_pairs") return key.map((k, i) => `${i + 1} → ${choiceLetter(q.options, k) ?? k}`).join(" · ");
  if (q.type === "single_choice" || q.type === "matching" || q.type === "multi_choice") {
    return key.map((k) => choiceLetter(q.options, k) ?? k).join(", ");
  }
  if (q.type === "true_false_ng" || q.type === "yes_no_ng") return key.map(tfng).join(" / ");
  return key.join(" / ");
}

/* ── Секционные экзамены (NUET, ЕНТ) ───────────────────────────── */

/**
 * Вопросы раздела с применёнными правилами раздела (баллы по типу, частичный балл).
 * Возвращает копии: после этого scoreQuestion/marksFor считают «как на экзамене»
 * без знания о разделе — так же их видят отчёты и лента ошибок.
 */
export function resolveSectionQuestions(section: ExamSection): ExamQuestion[] {
  const sc = section.scoring ?? {};
  return section.blocks.flatMap((b) =>
    b.groups.flatMap((g) =>
      g.questions.map((q) => {
        const points = q.points ?? sc.points?.[q.type];
        const partial = q.type === "multi_choice" || q.type === "match_pairs" ? (q.partial ?? sc.partial) : undefined;
        return { ...q, ...(points ? { points } : {}), ...(partial ? { partial } : {}) } as ExamQuestion;
      }),
    ),
  );
}

/**
 * Итог раздела секционного экзамена. Баллы — сумма по правилам из файла теста.
 * Если задан scaleMax (официальный максимум, ЕНТ — 50), а в тесте баллов меньше —
 * пропорциональный пересчёт к scaleMax, помечается «оценочно».
 * Для NUET шкала 0–120 стандартизирована и таблица пересчёта не публикуется —
 * scaleMax не задаётся, показываем только сырые баллы и процент.
 */
export function sectionedResult(section: ExamSection, answers: Record<string, unknown>) {
  const qs = resolveSectionQuestions(section);
  const { correct, total } = scoreQuestions(qs, answers);
  const right = qs.filter((q) => scoreQuestion(q, answers[q.id]) === marksFor(q)).length;
  const points = Math.round(correct * 100) / 100;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const out: { correct: number; total: number; right: number; count: number; percent: number; scaled?: number; scaleMax?: number; estimated?: boolean } =
    { correct: points, total, right, count: qs.length, percent };
  if (section.scaleMax) {
    out.scaleMax = section.scaleMax;
    out.estimated = total !== section.scaleMax;
    out.scaled = total ? Math.round((correct / total) * section.scaleMax) : 0;
  }
  return out;
}

/* ── IELTS ──────────────────────────────────────────────────────── */

/** [минимум верных из 40, балл]. Широко опубликованные приблизительные таблицы. */
type Table = [number, number][];

export const LISTENING_TABLE: Table = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5],
  [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1], [0, 0],
];

export const READING_ACADEMIC_TABLE: Table = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5],
  [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1], [0, 0],
];

export const READING_GENERAL_TABLE: Table = [
  [40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5],
  [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [3, 2], [1, 1], [0, 0],
];

export function bandFromRaw(raw40: number, table: Table): number {
  for (const [min, band] of table) if (raw40 >= min) return band;
  return 0;
}

/** Демо-тест короче 40 вопросов → пропорционально приводим к 40 и помечаем «оценочно». */
export function toRaw40(correct: number, total: number) {
  if (total <= 0) return { raw40: 0, estimated: true };
  if (total === 40) return { raw40: correct, estimated: false };
  return { raw40: Math.round((correct / total) * 40), estimated: true };
}

export function ieltsBand(
  section: "listening" | "reading",
  exam: "ielts_academic" | "ielts_general",
  correct: number,
  total: number,
) {
  const { raw40, estimated } = toRaw40(correct, total);
  const table =
    section === "listening" ? LISTENING_TABLE : exam === "ielts_general" ? READING_GENERAL_TABLE : READING_ACADEMIC_TABLE;
  return { raw40, estimated, band: bandFromRaw(raw40, table) };
}

/**
 * Округление до 0.5 по стандартному правилу IELTS:
 * .25 → вверх до .5, .75 → вверх до целого, остальное — к ближайшему.
 */
export function roundHalf(x: number): number {
  return Math.round(x * 2 + 1e-9) / 2;
}

/** Общий балл — среднее четырёх разделов, округлённое до 0.5. Null, пока чего-то нет. */
export function ieltsOverall(b: { listening?: number; reading?: number; writing?: number; speaking?: number }) {
  const v = [b.listening, b.reading, b.writing, b.speaking];
  if (v.some((x) => typeof x !== "number")) return null;
  return roundHalf((v as number[]).reduce((s, x) => s + x, 0) / 4);
}

/** Writing: Task 2 весит вдвое больше Task 1. */
export function writingBand(task1?: number, task2?: number): number | null {
  if (typeof task1 === "number" && typeof task2 === "number") return roundHalf((task1 + 2 * task2) / 3);
  if (typeof task2 === "number") return roundHalf(task2);
  if (typeof task1 === "number") return roundHalf(task1);
  return null;
}

/** Speaking: среднее оценок по частям. */
export function speakingBand(parts: number[]): number | null {
  return parts.length ? roundHalf(parts.reduce((s, x) => s + x, 0) / parts.length) : null;
}

/* ── Digital SAT ────────────────────────────────────────────────── */

/**
 * НАША КАЛИБРОВКА (IRT College Board не публичен). Оценочный балл секции:
 *
 *   p1, p2 — доля верных в модуле 1 и в выданном модуле 2;
 *   w = (p1 + p2) / 2;
 *   лёгкий модуль 2:  200 + 420·w   → 200…620 (потолок, как у реального «лёгкого» маршрута)
 *   сложный модуль 2: 300 + 500·w   → 450…800 при p1 ≥ порога
 *
 * Округление до 10, как в отчётах SAT. Порог выдачи сложного модуля —
 * hardThreshold из файла теста (доля верных в модуле 1).
 */
export function satRoute(m1Correct: number, m1Total: number, hardThreshold: number): "easy" | "hard" {
  if (m1Total <= 0) return "easy";
  return m1Correct / m1Total >= hardThreshold - 1e-9 ? "hard" : "easy";
}

export function satSectionScore(
  route: "easy" | "hard",
  m1: { correct: number; total: number },
  m2: { correct: number; total: number },
): number {
  const p1 = m1.total ? m1.correct / m1.total : 0;
  const p2 = m2.total ? m2.correct / m2.total : 0;
  const w = (p1 + p2) / 2;
  const raw = route === "hard" ? 300 + 500 * w : 200 + 420 * w;
  return Math.max(200, Math.min(800, Math.round(raw / 10) * 10));
}

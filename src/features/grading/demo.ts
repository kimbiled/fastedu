import type { FeedbackBody, Lang } from "@/lib/db/schema";
import { overallFromCriteria, roundBand } from "./bands";

/**
 * ДЕМО-РЕЖИМ: AI не подключён. Детерминированная заглушка, чтобы в разработке
 * работал весь путь «сдал → черновик → публикация → отчёт».
 * Баллы — НЕ оценка работы: считаются из длины текста, это явно сказано в summary.
 * Текст разбора — на языке ученика (ru/kk), как у настоящей проверки.
 */

/** ⚠ Казахские строки — вычитать носителю языка. */
const T = {
  ru: {
    note: "Демо-режим: AI не подключён (нет OPENAI_API_KEY). Баллы и комментарии ниже — заглушка для проверки интерфейса, а не оценка работы.",
    words: (w: number, min: number) => `Слов в работе: ${w} (минимум ${min}).`,
    wStrength: "Демо: здесь AI перечислит сильные стороны работы.",
    wShort: (w: number, min: number) => `Демо: работа короче минимума (${w} из ${min} слов) — в настоящей проверке это снижает балл.`,
    wImprove: "Демо: здесь AI даст 3–5 шагов, которые сильнее всего поднимут балл.",
    wComment: "Демо-комментарий: так будет выглядеть замечание к фрагменту текста.",
    noStt: "Демо-режим: распознавание речи не подключено (нет OPENAI_API_KEY или ELEVENLABS_API_KEY), расшифровки нет.",
    sStrength: "Демо: здесь AI перечислит сильные стороны ответа.",
    sImprove: "Демо: здесь AI даст шаги для роста по беглости, лексике и грамматике.",
    sComment: "Демо-комментарий к фрагменту расшифровки.",
  },
  kk: {
    note: "Демо-режим: AI қосылмаған (OPENAI_API_KEY жоқ). Төмендегі балдар мен түсініктемелер — интерфейсті тексеруге арналған үлгі, жұмыстың бағасы емес.",
    words: (w: number, min: number) => `Жұмыстағы сөз саны: ${w} (кемінде ${min}).`,
    wStrength: "Демо: мұнда AI жұмыстың күшті жақтарын атап береді.",
    wShort: (w: number, min: number) => `Демо: жұмыс белгіленген көлемнен қысқа (${min} сөздің орнына ${w}) — нақты тексеруде бұл балды төмендетеді.`,
    wImprove: "Демо: мұнда AI балды ең көп көтеретін 3–5 қадамды ұсынады.",
    wComment: "Демо-түсініктеме: мәтін үзіндісіне ескерту осылай көрінеді.",
    noStt: "Демо-режим: сөйлеуді тану қосылмаған (OPENAI_API_KEY не ELEVENLABS_API_KEY жоқ), транскрипция жоқ.",
    sStrength: "Демо: мұнда AI жауаптың күшті жақтарын атап береді.",
    sImprove: "Демо: мұнда AI еркін сөйлеу, сөздік қор және грамматика бойынша өсу қадамдарын ұсынады.",
    sComment: "Транскрипция үзіндісіне демо-түсініктеме.",
  },
} satisfies Record<Lang, Record<string, unknown>>;

/** Обратная совместимость: русская пометка демо-режима. */
export const DEMO_NOTE = T.ru.note;

function firstSentence(text: string): string | null {
  const m = /[^.!?\n]{8,160}[.!?]/.exec(text);
  return m ? m[0].trim() : text.trim().slice(0, 80) || null;
}

/** Псевдо-балл 4.5–6.5 из длины текста: одинаковый текст → одинаковый результат. */
function pseudo(words: number, min: number, shift: number) {
  const ratio = Math.min(words / min, 1.4);
  return roundBand(4.5 + ratio * 1.4 + shift);
}

export function demoWriting(task: "task1" | "task2", text: string, words: number, lang: Lang = "ru") {
  const t = T[lang] ?? T.ru;
  const min = task === "task1" ? 150 : 250;
  const key = task === "task1" ? "TA" : "TR";
  const criteria = {
    [key]: pseudo(words, min, 0),
    CC: pseudo(words, min, -0.25),
    LR: pseudo(words, min, -0.5),
    GRA: pseudo(words, min, -0.5),
  };
  const quote = firstSentence(text);
  const body: FeedbackBody = {
    criteria,
    overall: overallFromCriteria(criteria),
    summary: `${t.note} ${t.words(words, min)}`,
    strengths: [t.wStrength],
    improvements: [words < min ? t.wShort(words, min) : t.wImprove],
    comments: quote ? [{ quote, issue: t.wComment, criterion: "GRA" }] : [],
  };
  return { body, model: "demo", lang };
}

export function demoSpeaking(transcript: string | null, opts: { noStt: boolean; lang?: Lang }) {
  const lang = opts.lang ?? "ru";
  const t = T[lang] ?? T.ru;
  const text = transcript?.trim() ?? "";
  const words = text ? text.split(/\s+/).length : 0;
  const base = text ? pseudo(words, 120, 0) : 5;
  const criteria = { FC: base, LR: roundBand(base - 0.5), GRA: roundBand(base - 0.5), P: base };
  const notes = [opts.noStt ? t.noStt : null, t.note].filter(Boolean);
  const quote = text ? firstSentence(text) : null;
  const body: FeedbackBody = {
    criteria,
    overall: overallFromCriteria(criteria),
    summary: notes.join(" "),
    strengths: [t.sStrength],
    improvements: [t.sImprove],
    comments: quote ? [{ quote, issue: t.sComment, criterion: "GRA" }] : [],
    transcript: text || "—",
  };
  return { body, model: "demo", lang };
}

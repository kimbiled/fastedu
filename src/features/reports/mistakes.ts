import type { AnyQuestion, IeltsContent, SatContent, SatQuestion, SectionedContent, TestContent } from "@/content/tests/types";
// Проверка ответов — та же, что в движке пробников (одна логика на платформу).
import { marksFor, resolveSectionQuestions, scoreQuestion } from "@/features/mock/scoring";
import type { Lang } from "@/lib/db/schema";
import { dict } from "@/features/i18n/dict";

const TYPE_LABEL: Record<AnyQuestion["type"], string> = {
  single_choice: "Выбор одного ответа",
  multi_choice: "Выбор нескольких ответов",
  true_false_ng: "True / False / Not Given",
  yes_no_ng: "Yes / No / Not Given",
  gap_fill: "Заполнение пропусков",
  matching: "Соотнесение",
  numeric: "Числовой ответ",
  match_pairs: "Установление соответствия",
};

export type MistakeRow = { section: string; kind: string; correct: number; total: number };

function tally(acc: Map<string, MistakeRow>, section: string, kind: string, q: AnyQuestion, answers: Record<string, unknown>) {
  const key = `${section}|${kind}`;
  const row = acc.get(key) ?? { section, kind, correct: 0, total: 0 };
  row.total += marksFor(q);
  row.correct += scoreQuestion(q, answers[q.id]);
  acc.set(key, row);
}

/**
 * Итоги по типам заданий (IELTS) или по навыкам (SAT, NUET, ЕНТ) — только разделы попытки.
 * lang — язык подписей типов заданий (навыки берутся из контента как есть).
 */
export function mistakesSummary(content: TestContent, sections: string[], answers: Record<string, unknown>, lang: Lang = "ru"): MistakeRow[] {
  const acc = new Map<string, MistakeRow>();
  const typeLabel = (t: AnyQuestion["type"]) => (lang === "ru" ? TYPE_LABEL[t] : (dict(lang).questionType[t] ?? TYPE_LABEL[t]));
  if (content.exam === "sat") {
    const c = content as SatContent;
    for (const [key, label] of [["rw", "Reading and Writing"], ["math", "Math"]] as const) {
      if (!sections.includes(key)) continue;
      const sec = c[key];
      // Модуль 2 — тот, который ученик реально проходил (есть ответы).
      const mods = [sec.module1, sec.module2Hard, sec.module2Easy].filter(
        (m, i) => i === 0 || m.questions.some((q) => answers[q.id] != null),
      );
      for (const m of mods.slice(0, 2))
        for (const q of m.questions as SatQuestion[]) tally(acc, label, q.skill ?? typeLabel(q.type), q, answers);
    }
  } else if (content.exam === "nuet" || content.exam === "ent_english") {
    // Секционные экзамены: баллы по правилам раздела (resolveSectionQuestions), строки — по навыку.
    const c = content as SectionedContent;
    for (const sec of c.sections) {
      if (!sections.includes(sec.id)) continue;
      for (const q of resolveSectionQuestions(sec)) tally(acc, sec.title, q.skill ?? typeLabel(q.type), q, answers);
    }
  } else {
    const c = content as IeltsContent;
    if (sections.includes("listening"))
      for (const p of c.listening?.parts ?? [])
        for (const g of p.groups) for (const q of g.questions) tally(acc, "Listening", typeLabel(q.type), q, answers);
    if (sections.includes("reading"))
      for (const p of c.reading?.passages ?? [])
        for (const g of p.groups) for (const q of g.questions) tally(acc, "Reading", typeLabel(q.type), q, answers);
  }
  return [...acc.values()];
}

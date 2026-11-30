import type { TestContent } from "@/content/tests/types";
import { isSat, isSectioned, SECTION_LABEL } from "../content";

export const STATUS_LABEL: Record<string, string> = {
  in_progress: "В процессе",
  submitted: "Сдано",
  graded: "Проверено",
};

const dtf = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Almaty",
});
export const fmtDate = (d: Date | string | null | undefined) => (d ? dtf.format(new Date(d)) : "—");

export const sectionsLabel = (sections: string[]) => sections.map((s) => SECTION_LABEL[s] ?? s).join(", ");

/** Короткая строка баллов для списков: "L 6.5 · R 7" / "R&W 610 · Math 650 · 1260". */
export function scoreLine(exam: TestContent["exam"] | string, scores: Record<string, number> | null | undefined) {
  if (!scores) return "—";
  const parts: string[] = [];
  if (exam === "nuet" || exam === "ent_english") {
    // Сырые баллы разделов; ключи — id разделов из файла теста
    // jsonb не хранит порядок ключей: сначала известные разделы в экзаменационном порядке
    const order = ["mathematics", "ctps", "english"];
    const keys = Object.entries(scores).sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    for (const [k, v] of keys) {
      if (k === "total" || typeof v !== "number") continue;
      parts.push(`${SECTION_SHORT[k] ?? SECTION_LABEL[k] ?? k} ${v}`);
    }
    if (typeof scores.total === "number") parts.push(`Σ ${scores.total}`);
  } else if (exam === "sat") {
    if (scores.rw) parts.push(`R&W ${scores.rw}`);
    if (scores.math) parts.push(`Math ${scores.math}`);
    if (scores.total) parts.push(`Σ ${scores.total}`);
  } else {
    for (const [k, l] of [["listening", "L"], ["reading", "R"], ["writing", "W"], ["speaking", "S"], ["overall", "Overall"]] as const)
      if (typeof scores[k] === "number") parts.push(`${l} ${scores[k]}`);
  }
  return parts.length ? parts.join(" · ") : "—";
}

/** Короткие подписи разделов NUET/ЕНТ для строк баллов. */
const SECTION_SHORT: Record<string, string> = { mathematics: "Math", ctps: "CTPS", english: "English" };

const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

export function questionCount(c: TestContent, section: string): string {
  if (isSectioned(c)) {
    const s = c.sections.find((x) => x.id === section);
    if (!s) return "";
    const n = s.blocks.reduce((a, b) => a + b.groups.reduce((m, g) => m + g.questions.length, 0), 0);
    return `${n} ${plural(n, "задание", "задания", "заданий")}`;
  }
  if (isSat(c)) {
    const s = c[section as "rw" | "math"];
    return `2 модуля × ${s.module1.questions.length} вопр.`;
  }
  if (section === "listening") return `${c.listening?.parts.length ?? 0} ч. · ${c.listening?.parts.flatMap((p) => p.groups.flatMap((g) => g.questions)).length ?? 0} вопр.`;
  if (section === "reading") return `${c.reading?.passages.length ?? 0} текст · ${c.reading?.passages.flatMap((p) => p.groups.flatMap((g) => g.questions)).length ?? 0} вопр.`;
  if (section === "writing") return `${c.writing?.tasks.length ?? 0} задания`;
  if (section === "speaking") return `${c.speaking?.parts.length ?? 0} части`;
  return "";
}

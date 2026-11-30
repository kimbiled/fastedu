/**
 * Интервальные повторения по коробкам Лейтнера. Чистые функции.
 *
 *   коробка 0 — новая ошибка, повторить сразу;
 *   коробки 1…5 — следующее повторение через 1, 3, 7, 14, 30 дней;
 *   верно в коробке 5 — вопрос освоен (masteredAt);
 *   неверно в любой коробке — назад в коробку 1 (через день).
 */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
export const LAST_BOX = INTERVAL_DAYS.length;
const DAY = 864e5;

export type BoxState = { box: number; dueAt: Date; masteredAt: Date | null; lastResult: "wrong" | "right" };

export function nextBox(box: number, correct: boolean, now: Date): BoxState {
  if (!correct) return { box: 1, dueAt: new Date(now.getTime() + INTERVAL_DAYS[0] * DAY), masteredAt: null, lastResult: "wrong" };
  if (box >= LAST_BOX) return { box: LAST_BOX, dueAt: now, masteredAt: now, lastResult: "right" };
  const b = Math.max(1, box + 1);
  return { box: b, dueAt: new Date(now.getTime() + INTERVAL_DAYS[b - 1] * DAY), masteredAt: null, lastResult: "right" };
}

/** «через 3 дня», «завтра». */
export function inDaysWords(days: number) {
  if (days <= 1) return "завтра";
  const m10 = days % 10;
  const m100 = days % 100;
  const w = m10 === 1 && m100 !== 11 ? "день" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "дня" : "дней";
  return `через ${days} ${w}`;
}

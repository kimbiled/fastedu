/** Правила живого Speaking. Общие для сервера и интерфейса. */

/** Длительность сессии, мин. */
export const SLOT_MINUTES = 15;
/** Отменить запись ученик может не позже чем за 12 часов. */
export const CANCEL_HOURS = 12;
/** Записаться можно не позже чем за 1 час до начала. */
export const BOOK_LEAD_MIN = 60;

export const SPEAKING_CRITERIA = [
  { key: "FC", label: "Fluency and Coherence" },
  { key: "LR", label: "Lexical Resource" },
  { key: "GRA", label: "Grammatical Range and Accuracy" },
  { key: "P", label: "Pronunciation" },
] as const;

export type CriterionKey = (typeof SPEAKING_CRITERIA)[number]["key"];

export const SLOT_STATUS_LABEL = {
  open: "Свободен",
  booked: "Записан ученик",
  done: "Оценка выставлена",
  cancelled: "Отменён",
  no_show: "Ученик не пришёл",
} as const;

export const canCancelUntil = (startsAt: Date) => new Date(startsAt.getTime() - CANCEL_HOURS * 3600_000);

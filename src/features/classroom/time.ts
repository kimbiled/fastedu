/**
 * Время школы. Казахстан с 2024 года живёт в одном поясе UTC+5 без перехода
 * на летнее время, поэтому расписание считаем в фиксированном смещении.
 * Часовой пояс школы в схеме пока не хранится — когда появится, заменить константы.
 */
export const SCHOOL_TZ = "Asia/Almaty";
const OFFSET_MIN = 5 * 60;
const DAY = 864e5;

/** Момент запроса. Серверные компоненты рендерятся один раз на запрос, так что это безопасно. */
export const requestTime = () => Date.now();

export const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] as const;

/** Части даты по часам школы. weekday: 1 = понедельник … 7 = воскресенье. */
export function localParts(d: Date) {
  const s = new Date(d.getTime() + OFFSET_MIN * 60_000);
  return {
    y: s.getUTCFullYear(),
    m: s.getUTCMonth(),
    d: s.getUTCDate(),
    hh: s.getUTCHours(),
    mm: s.getUTCMinutes(),
    weekday: (((s.getUTCDay() + 6) % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
  };
}

/** Дата из «часов школы» (месяц с нуля). */
export function fromLocal(y: number, m: number, d: number, hh = 0, mm = 0) {
  return new Date(Date.UTC(y, m, d, hh, mm) - OFFSET_MIN * 60_000);
}

/** Начало сегодняшнего дня по часам школы. */
export function startOfLocalDay(d = new Date()) {
  const p = localParts(d);
  return fromLocal(p.y, p.m, p.d);
}

/** Понедельник 00:00 текущей недели по часам школы. */
export function startOfLocalWeek(d = new Date()) {
  const day = startOfLocalDay(d);
  return new Date(day.getTime() - (localParts(d).weekday - 1) * DAY);
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY);
}

/** «2026-11-25T19:00» из <input type="datetime-local"> → Date (часы школы). */
export function parseLocalInput(v: string | null | undefined): Date | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
  if (!m) return null;
  return fromLocal(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toLocalInput(d: Date) {
  const p = localParts(d);
  return `${p.y}-${pad(p.m + 1)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`;
}

export function fmtTime(d: Date) {
  const p = localParts(d);
  return `${pad(p.hh)}:${pad(p.mm)}`;
}

const dateFmt = new Intl.DateTimeFormat("ru-RU", { timeZone: SCHOOL_TZ, day: "numeric", month: "short" });
const dateYearFmt = new Intl.DateTimeFormat("ru-RU", { timeZone: SCHOOL_TZ, day: "numeric", month: "short", year: "numeric" });

/** «Пн, 24 нояб.» */
export function fmtDay(d: Date) {
  return `${WEEKDAYS[localParts(d).weekday - 1]}, ${dateFmt.format(d)}`;
}

export function fmtDate(d: Date) {
  return dateYearFmt.format(d);
}

/** «Пн, 24 нояб., 19:00» */
export function fmtDateTime(d: Date) {
  return `${fmtDay(d)}, ${fmtTime(d)}`;
}

/** «2026-11» — текущий месяц по часам школы. */
export function currentMonth(d = new Date()) {
  const p = localParts(d);
  return `${p.y}-${pad(p.m + 1)}`;
}

/** Предыдущие N месяцев, начиная с текущего: ["2026-11", "2026-10", …] */
export function recentMonths(n: number, d = new Date()) {
  const p = localParts(d);
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.UTC(p.y, p.m - i, 1));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
  });
}

const monthFmt = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });

export function fmtMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)));
}

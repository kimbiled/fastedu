/**
 * Графики дашбордов — по правилам skill dataviz, в мире «Расписание»:
 *  — одна серия = синий бренда (var(--color-blue)), фон/линейки/текст — токены темы,
 *    поэтому всё переключается вместе с «Бумагой» и «Доской»;
 *  — нулевой радиус (система дизайна), волосяные линейки, без теней;
 *  — подписи значений — текстовыми токенами, не цветом серии;
 *  — у каждого графика есть таблица «Цифрами» (на тёмной доске синий 2.9:1 — нужен дубль текстом);
 *  — подсказка по наведению и фокусу с клавиатуры.
 */
import type { ReactNode } from "react";
import { cx } from "@/components/app/ui";

/* ── Столбики по неделям ─────────────────────────────────────────── */

export type Column = {
  /** Подпись под столбиком: «3 нояб.» */
  label: string;
  /** 0–100 или null — данных нет */
  value: number | null;
  /** Строка подсказки: «18 из 20 отметок» */
  detail: string;
};

export function WeeklyColumns({ data, caption, unit = "%" }: { data: Column[]; caption: string; unit?: string }) {
  let last = -1;
  data.forEach((d, i) => {
    if (d.value != null) last = i;
  });
  return (
    <figure className="space-y-3">
      <figcaption className="sr-only">{caption}</figcaption>
      <div className="relative mt-6 h-44 pl-9">
        {/* Сетка 0 / 50 / 100 */}
        {[100, 50, 0].map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: `${t}%`, transform: "translateY(50%)" }} aria-hidden>
            <span className="tnum w-8 pr-2 text-right text-micro text-muted">{t}</span>
            <span className={cx("h-px flex-1", t === 0 ? "bg-rule-strong" : "bg-rule")} />
          </div>
        ))}
        <ol className="absolute inset-y-0 right-0 left-9 grid items-end gap-[2px]" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
          {data.map((d, i) => (
            <li
              key={i}
              tabIndex={0}
              aria-label={`${d.label}: ${d.value == null ? "нет данных" : `${d.value}${unit}`}, ${d.detail}`}
              className="group relative flex h-full items-end justify-center outline-offset-2"
            >
              {d.value == null ? (
                <span className="mb-0 h-px w-6 bg-rule-strong" />
              ) : (
                <span
                  className="w-full max-w-6 bg-blue transition-[filter] group-hover:brightness-125 group-focus-visible:brightness-125"
                  style={{ height: `${Math.max(d.value, 0.8)}%` }}
                />
              )}
              {/* Подпись и подсказка — соседи столбика, а не его дети: текст не наследует цвет поля. */}
              {i === last && d.value != null ? (
                <span
                  className="tnum absolute left-1/2 mb-1 -translate-x-1/2 text-micro font-medium whitespace-nowrap text-chalk group-hover:invisible group-focus-visible:invisible"
                  style={{ bottom: `${d.value}%` }}
                >
                  {d.value}
                  {unit}
                </span>
              ) : null}
              <span
                aria-hidden
                className="pointer-events-none absolute left-1/2 z-10 mb-2 hidden -translate-x-1/2 border border-rule-strong bg-ink px-3 py-2 text-left whitespace-nowrap group-hover:block group-focus-visible:block"
                style={{ bottom: `${d.value ?? 0}%` }}
              >
                <span className="tnum block text-small font-medium text-chalk">{d.value == null ? "нет данных" : `${d.value}${unit}`}</span>
                <span className="block text-micro text-muted">
                  {d.label} · {d.detail}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <ol className="grid gap-[2px] pl-9" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden>
        {data.map((d, i) => (
          <li key={i} className="tnum truncate text-center text-micro text-muted">
            {d.label}
          </li>
        ))}
      </ol>
      <TableView head={["Неделя", "Значение", ""]} rows={data.map((d) => [d.label, d.value == null ? "—" : `${d.value}${unit}`, d.detail])} />
    </figure>
  );
}

/* ── Полосы против предела (meter list) ──────────────────────────── */

export type MeterRow = { key: string; label: ReactNode; value: number | null; max: number; display?: string; emphasis?: boolean; note?: string };

/** Список полос: имя, полоса против предела, число. Выделенная строка — синяя, остальные — нейтральные. */
export function MeterList({ rows, emphasisLabel }: { rows: MeterRow[]; emphasisLabel?: string }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,13rem)_1fr_3rem] items-center gap-3 text-small max-sm:grid-cols-[1fr_3rem]">
          <span className="min-w-0">
            <span className="block truncate">{r.label}</span>
            {r.emphasis && emphasisLabel ? <span className="block text-micro text-muted">{emphasisLabel}</span> : null}
          </span>
          <span className="relative h-2 bg-rule max-sm:order-3 max-sm:col-span-2" aria-hidden>
            {r.value != null ? (
              <span className={cx("absolute inset-y-0 left-0", r.emphasis ? "bg-blue" : "bg-muted")} style={{ width: `${Math.min(100, (r.value / r.max) * 100)}%` }} />
            ) : null}
          </span>
          <span className="tnum text-right">{r.display ?? (r.value == null ? "—" : r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ── Таблица «Цифрами» ───────────────────────────────────────────── */

export function TableView({ head, rows, summary = "Цифрами" }: { head: string[]; rows: ReactNode[][]; summary?: string }) {
  return (
    <details className="group text-micro text-muted">
      <summary className="cursor-pointer select-none hover:text-chalk">{summary}</summary>
      <div className="mt-2 overflow-x-auto">
      <table className="w-full border-collapse text-small">
        <thead>
          <tr className="border-b border-rule text-left">
            {head.map((h, i) => (
              <th key={i} className="px-2 py-1.5 font-normal text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-rule last:border-0">
              {r.map((c, j) => (
                <td key={j} className="tnum px-2 py-1.5 text-chalk">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </details>
  );
}

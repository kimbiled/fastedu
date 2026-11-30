"use client";

import { useState, type KeyboardEvent } from "react";

/**
 * Динамика баллов по критериям — малые множества (по графику на критерий),
 * одна шкала Y на все, одна ось времени. Одна серия на график → без легенды,
 * цвет — синий бренда; значения подписаны текстом. Наведение/стрелки
 * синхронно двигают перекрестие во всех графиках, значение — в шапке.
 */

export type TrendSeries = { key: string; label: string; hint: string; values: (number | null)[] };

const W = 200;
const H = 112;
const PAD = { l: 26, r: 8, t: 8, b: 8 };

const fmtDay = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Almaty" });

export function ScoreTrend({ dates, titles, series }: { dates: string[]; titles: string[]; series: TrendSeries[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const ts = dates.map((d) => Date.parse(d));
  const t0 = ts[0];
  const t1 = ts.at(-1)!;
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const lo = Math.max(0, Math.min(4, Math.floor(Math.min(...all)) - 0.5));
  const hi = 9;
  const x = (i: number) => PAD.l + (t1 === t0 ? (W - PAD.l - PAD.r) / 2 : ((ts[i] - t0) / (t1 - t0)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks = [lo, Math.round(((lo + hi) / 2) * 2) / 2, hi].filter((v, i, a) => a.indexOf(v) === i);

  const nearest = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < ts.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    return best;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(ts.length - 1, (h ?? ts.length - 1) + (h == null ? 0 : 1)));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? ts.length - 1) - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="space-y-3">
      <p className="text-micro text-muted" aria-live="polite">
        {hover == null ? (
          <>Последняя работа — {fmtDay.format(new Date(dates.at(-1)!))} Наведите на график или нажмите на него и листайте стрелками.</>
        ) : (
          <>
            <span className="text-chalk">{titles[hover]}</span> · {fmtDay.format(new Date(dates[hover]))}
          </>
        )}
      </p>
      <div className="grid grid-cols-2 gap-[2px] bg-rule sm:grid-cols-3 lg:grid-cols-5">
        {series.map((s) => {
          const idx = hover ?? lastIndex(s.values);
          const val = idx >= 0 ? s.values[idx] : null;
          const pts = s.values.map((v, i) => (v == null ? null : ([x(i), y(v)] as const)));
          const path = pts.reduce((acc, p, i) => (p ? acc + `${acc && pts[i - 1] ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}` : acc), "");
          const end = lastIndex(s.values);
          return (
            <figure key={s.key} className="bg-ink-2 p-3">
              <figcaption className="flex items-baseline justify-between gap-2">
                <span className="u-label text-muted" title={s.hint}>
                  {s.label}
                </span>
                <span className="tnum font-[family-name:var(--font-display)] text-h4 font-bold">{val == null ? "—" : val.toFixed(1)}</span>
              </figcaption>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="mt-2 block h-auto w-full touch-none text-blue outline-offset-2"
                tabIndex={0}
                role="img"
                aria-label={`${s.label}: ${s.values.map((v, i) => `${fmtDay.format(new Date(dates[i]))} — ${v ?? "нет"}`).join("; ")}`}
                onPointerMove={(e) => setHover(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
                onPointerLeave={() => setHover(null)}
                onKeyDown={onKey}
                onBlur={() => setHover(null)}
              >
                {ticks.map((t) => (
                  <g key={t}>
                    <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-rule)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    <text x={PAD.l - 5} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--color-muted)" className="tnum">
                      {t}
                    </text>
                  </g>
                ))}
                {hover != null ? (
                  <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                ) : null}
                <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                {pts.map((p, i) =>
                  p && (i === end || i === hover || countDefined(s.values) === 1) ? (
                    <circle key={i} cx={p[0]} cy={p[1]} r={4} fill="currentColor" stroke="var(--color-ink-2)" strokeWidth={2} />
                  ) : null,
                )}
              </svg>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

function lastIndex(v: (number | null)[]) {
  for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return i;
  return -1;
}
const countDefined = (v: (number | null)[]) => v.filter((x) => x != null).length;

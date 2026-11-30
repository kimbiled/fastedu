"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { TableView } from "@/features/classroom/dashboard/charts";

/**
 * Баллы во времени + цель + пунктир «если темп сохранится».
 * По правилам dataviz: одна серия — синий бренда; цель — нейтральная линейка
 * с подписью текстом; прогноз — пунктир той же серии (пунктир = проекция);
 * подписи — текстовыми токенами; наведение/стрелки двигают выбор,
 * значение — строкой над графиком; таблица «Цифрами» дублирует всё текстом.
 */

export type ChartPoint = { at: number; score: number; label: string };

const H = 220;
const PAD = { l: 40, r: 64, t: 14, b: 26 };
const WEEK = 7 * 864e5;
const fmtDay = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Almaty" });

export function ForecastChart({
  points,
  target,
  decimals,
  step,
  max,
  now,
  trend,
  examAt,
}: {
  points: ChartPoint[];
  target: number;
  decimals: number;
  step: number;
  /** Потолок шкалы (IELTS 9, SAT 1600) — ось выше не уходит */
  max: number;
  now: number;
  /** Тренд: уровень сейчас и наклон в неделю; until — до какого момента рисовать пунктир. */
  trend: { level: number; from: number; perWeek: number; until: number } | null;
  examAt: number | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Ширина в пикселях: подписи остаются 12px на любом экране, а не растягиваются с viewBox.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fmt = (v: number) => (decimals ? v.toFixed(decimals).replace(".", ",") : String(Math.round(v)));

  const t0 = Math.min(points[0].at, now - WEEK);
  // Пунктир доходит до цели (момент «при этом темпе — здесь») или до края графика.
  const reachAt = trend && trend.perWeek > 0 ? trend.from + ((target - trend.level) / trend.perWeek) * WEEK : Infinity;
  const t1 = Math.max(now, points.at(-1)!.at, trend ? Math.min(trend.until, reachAt) : 0, examAt ?? 0) + WEEK / 2;
  const trendY = (t: number) => (trend ? trend.level + trend.perWeek * ((t - trend.from) / WEEK) : 0);
  const trendStart = Math.max(t0, points[0].at);
  const trendEnd = trend ? Math.max(trendStart, Math.min(trend.until, t1, reachAt)) : 0;

  const vals = [...points.map((p) => p.score), target, ...(trend ? [trendY(trendStart), trendY(trendEnd)] : [])];
  const span = Math.max(...vals) - Math.min(...vals);
  const pad = Math.max(step, span * 0.12);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - pad) / step) * step);
  const hi = Math.min(max, Math.ceil((Math.max(...vals) + pad) / step) * step);

  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const yc = (v: number) => Math.max(PAD.t, Math.min(H - PAD.b, y(v)));
  const ticks = niceTicks(lo, hi, step);

  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.at).toFixed(1)},${y(p.score).toFixed(1)}`).join("");
  const onKey = (e: KeyboardEvent) => {
    const n = points.length;
    if (e.key === "ArrowRight") setHover((h) => (h == null ? n - 1 : Math.min(n - 1, h + 1)));
    else if (e.key === "ArrowLeft") setHover((h) => (h == null ? n - 1 : Math.max(0, h - 1)));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };
  const nearest = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i].at) - px) < Math.abs(x(points[best].at) - px)) best = i;
    return best;
  };
  const sel = hover ?? points.length - 1;
  const p = points[sel];
  // Подпись цели — справа от линии; если там конец прогноза, тот же ярус, но правее не уйдёт: поле PAD.r.
  const targetLabelY = y(target);

  return (
    <figure className="space-y-3">
      <figcaption className="text-micro text-muted" aria-live="polite">
        <span className="tnum font-medium text-chalk">{fmt(p.score)}</span> · {p.label} · <span className="tnum">{fmtDay.format(new Date(p.at))}</span>
        {hover == null ? <span className="max-sm:hidden"> — наведите на график или листайте стрелками</span> : null}
      </figcaption>
      <div ref={box} className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block max-w-full touch-none overflow-visible text-blue outline-offset-2"
        tabIndex={0}
        role="img"
        aria-label={`Баллы по работам: ${points.map((q) => `${fmtDay.format(new Date(q.at))} — ${fmt(q.score)}`).join("; ")}. Цель ${fmt(target)}.`}
        onPointerMove={(e) => setHover(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-rule)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text x={PAD.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--color-muted)" className="tnum">
              {fmt(t)}
            </text>
          </g>
        ))}

        {/* Сегодня */}
        <line x1={x(now)} x2={x(now)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-rule-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <text x={x(now)} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--color-muted)">
          сегодня
        </text>

        {/* Экзамен */}
        {examAt && examAt > t0 && examAt <= t1 ? (
          <g>
            <line x1={x(examAt)} x2={x(examAt)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-chalk)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text x={x(examAt)} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--color-chalk)">
              экзамен
            </text>
          </g>
        ) : null}

        {/* Цель */}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(target)} y2={y(target)} stroke="var(--color-chalk)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <text x={W - PAD.r + 6} y={targetLabelY} dy="0.32em" fontSize={12} fontWeight={600} fill="var(--color-chalk)" className="tnum">
          цель {fmt(target)}
        </text>

        {/* Прогноз при текущем темпе */}
        {trend ? (
          <line
            x1={x(trendStart)}
            y1={yc(trendY(trendStart))}
            x2={x(trendEnd)}
            y2={yc(trendY(trendEnd))}
            stroke="currentColor"
            strokeWidth={2}
            strokeDasharray="6 5"
            strokeLinecap="round"
            opacity={0.85}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}

        {hover != null ? (
          <line x1={x(p.at)} x2={x(p.at)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ) : null}
        <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.map((q, i) => (
          <circle key={i} cx={x(q.at)} cy={y(q.score)} r={i === sel ? 5.5 : 4} fill="currentColor" stroke="var(--color-ink-2)" strokeWidth={2} />
        ))}
        {/* Начало шкалы времени */}
        <text x={x(points[0].at)} y={H - 8} textAnchor="start" fontSize={12} fill="var(--color-muted)">
          {x(now) - x(points[0].at) > 110 ? fmtDay.format(new Date(points[0].at)) : ""}
        </text>
      </svg>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-micro text-muted">
        <span className="inline-flex items-center gap-2">
          <svg aria-hidden width="22" height="8" className="text-blue">
            <line x1="1" y1="4" x2="21" y2="4" stroke="currentColor" strokeWidth="2" />
            <circle cx="11" cy="4" r="3" fill="currentColor" />
          </svg>
          ваши работы
        </span>
        {trend ? (
          <span className="inline-flex items-center gap-2">
            <svg aria-hidden width="22" height="8" className="text-blue">
              <line x1="1" y1="4" x2="21" y2="4" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
            </svg>
            если темп сохранится
          </span>
        ) : null}
        <span className="inline-flex items-center gap-2">
          <svg aria-hidden width="22" height="8">
            <line x1="1" y1="4" x2="21" y2="4" stroke="var(--color-chalk)" strokeWidth="1.5" />
          </svg>
          цель
        </span>
      </p>
      <TableView
        head={["Дата", "Работа", "Балл"]}
        rows={[...points].reverse().map((q) => [fmtDay.format(new Date(q.at)), q.label, fmt(q.score)])}
      />
    </figure>
  );
}

function niceTicks(lo: number, hi: number, step: number) {
  const range = hi - lo;
  const raw = range / 4;
  const mult = Math.max(step, [step, step * 2, step * 5, step * 10, step * 20, step * 50].find((m) => m >= raw) ?? raw);
  const out: number[] = [];
  for (let v = Math.ceil(lo / mult) * mult; v <= hi + 1e-9; v += mult) out.push(Math.round(v * 100) / 100);
  return out;
}

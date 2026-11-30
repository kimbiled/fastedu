import type { ReactNode } from "react";
import { Stat, Table, cx } from "@/components/app/ui";
import { MIN_SAMPLE, fmtPct, fmtSigned, type AccuracyReport, type Agreement, type CriterionAgreement } from "../accuracy-metrics";

/**
 * Блоки страницы «Точность AI-проверки» — общие для кабинета школы
 * (/insights/ai) и публичной страницы платформы (/accuracy).
 * Только числа из реальных пар; ниже MIN_SAMPLE цифр нет — только счётчик.
 */

const SECTION_LABEL = { writing: "Writing", speaking: "Speaking" } as const;
const CRITERION_NAME: Record<string, string> = {
  TASK: "TR/TA · ответ на задание",
  CC: "CC · связность",
  LR: "LR · лексика",
  GRA: "GRA · грамматика",
  FC: "FC · беглость",
  P: "P · произношение",
};

const band = (x: number) => x.toFixed(2);

/** «AI завышает на 0.20» / «AI занижает» / «без перекоса» — порог 0.05 band. */
export function biasText(a: Pick<Agreement, "bias" | "n">) {
  if (!a.n) return "—";
  if (a.bias > 0.05) return `AI выше на ${band(a.bias)}`;
  if (a.bias < -0.05) return `AI ниже на ${band(-a.bias)}`;
  return "без перекоса";
}

/** Шкала из MIN_SAMPLE клеток, как ячейки расписания: заполнено n. */
export function SampleCells({ n, min = MIN_SAMPLE }: { n: number; min?: number }) {
  const filled = Math.min(n, min);
  return (
    <div
      role="img"
      aria-label={`Собрано ${n} из ${min} работ`}
      className="grid grid-cols-10 gap-px border border-rule bg-rule sm:grid-cols-15"
    >
      {Array.from({ length: min }, (_, i) => (
        <span key={i} className={cx("h-6 sm:h-7", i < filled ? "bg-blue" : "bg-ink-2")} />
      ))}
    </div>
  );
}

/** Честное состояние «данных мало»: счётчик и шкала, без процентов. */
export function CollectingData({ n, min = MIN_SAMPLE, children }: { n: number; min?: number; children?: ReactNode }) {
  return (
    <section className="border border-rule bg-ink-2 p-4 sm:p-6" data-testid="accuracy-collecting">
      <div className="u-label text-muted">Собираем данные</div>
      <p className="mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">
        <span className="tnum">{n}</span> <span className="text-muted">из</span> <span className="tnum">{min}</span>{" "}
        <span className="text-h4 font-medium text-muted">работ</span>
      </p>
      <div className="mt-5">
        <SampleCells n={n} min={min} />
      </div>
      <p className="mt-4 max-w-2xl text-small text-muted">
        Проценты появятся, когда преподаватели проверят и опубликуют хотя бы {min} работ с AI-черновиком. На меньшей выборке
        одна-две необычные работы сильно двигают цифры — показывать их было бы нечестно.
      </p>
      {children}
    </section>
  );
}

/** Четыре главные цифры по итоговому баллу работы. */
export function HeadlineStats({ report }: { report: AccuracyReport }) {
  const o = report.overall;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="accuracy-stats">
      <Stat label="Итог в пределах ±0.5" value={fmtPct(o.within05)} hint={`${Math.round(o.within05 * o.n)} из ${o.n} работ · точно: ${fmtPct(o.exact)}`} />
      <Stat label="Критерии в пределах ±0.5" value={fmtPct(report.criteria.within05)} hint={`${report.criteria.n} оценок по критериям`} />
      <Stat label="Средняя разница" value={band(o.mae)} hint="band, итоговый балл" />
      <Stat label="Перекос" value={fmtSigned(o.bias)} hint={`${biasText(o)} · выше ${o.higher}, ниже ${o.lower}, совпал ${o.same}`} />
    </div>
  );
}

/** Полоса доли «в пределах ±0.5». */
function Meter({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="tnum w-10 shrink-0 text-right">{fmtPct(value)}</span>
      <span aria-hidden className="relative block h-2 w-24 shrink-0 bg-surface-2 outline outline-1 outline-rule">
        <span className="absolute inset-y-0 left-0 bg-blue" style={{ width: `${Math.round(value * 100)}%` }} />
      </span>
    </span>
  );
}

/** Перекос: от центра влево (AI ниже) или вправо (AI выше), шкала ±1 band. */
function BiasBar({ bias }: { bias: number }) {
  const w = Math.min(Math.abs(bias), 1) * 50;
  return (
    <span className="flex items-center gap-3">
      <span className="tnum w-12 shrink-0 text-right">{fmtSigned(bias)}</span>
      <span aria-hidden className="relative block h-2 w-20 shrink-0 bg-surface-2 outline outline-1 outline-rule">
        <span className="absolute inset-y-[-3px] left-1/2 w-px bg-rule-strong" />
        <span className={cx("absolute inset-y-0", bias >= 0 ? "left-1/2 bg-blue" : "right-1/2 bg-chalk")} style={{ width: `${w}%` }} />
      </span>
    </span>
  );
}

export function CriteriaTable({ rows }: { rows: CriterionAgreement[] }) {
  const shown = rows.filter((r) => r.n > 0);
  if (!shown.length) return null;
  return (
    <Table head={["Критерий", "В пределах ±0.5", "Средняя разница", "Перекос", "AI выше / ниже", "Оценок"]}>
      {shown.map((r) => (
        <tr key={`${r.section}.${r.key}`}>
          <td>
            <div>{CRITERION_NAME[r.key] ?? r.label}</div>
            <div className="text-micro text-muted">{SECTION_LABEL[r.section]}</div>
          </td>
          <td>
            <Meter value={r.within05} />
          </td>
          <td className="tnum">{band(r.mae)}</td>
          <td>
            <BiasBar bias={r.bias} />
          </td>
          <td className="tnum text-muted">
            {r.higher} / {r.lower}
          </td>
          <td className="tnum text-muted">{r.n}</td>
        </tr>
      ))}
    </Table>
  );
}

/** Как считаем — одинаково для школы, платформы и scripts/grading-eval.ts. */
export function Method({ scope }: { scope: "school" | "platform" }) {
  return (
    <div className="grid gap-x-10 gap-y-5 text-small text-muted md:grid-cols-2">
      <p>
        <span className="font-medium text-chalk">Что сравниваем.</span> AI пишет черновик оценки, преподаватель его проверяет:
        исправляет баллы или оставляет как есть и публикует. Исходный черновик AI хранится отдельно и не меняется, поэтому видно,
        где человек с AI не согласился.
      </p>
      <p>
        <span className="font-medium text-chalk">Какие работы входят.</span> Только опубликованные преподавателем работы Writing и
        Speaking с AI-черновиком. Не входят: самостоятельные пробники без преподавателя, демо-режим без подключённого AI и работы,
        которые преподаватель оценил с нуля.
      </p>
      <p>
        <span className="font-medium text-chalk">Цифры.</span> «В пределах ±0.5» — доля оценок, где AI и преподаватель разошлись
        не больше чем на полбалла. «Средняя разница» — среднее расхождение в band. «Перекос» — AI минус преподаватель: плюс значит,
        что AI в среднем ставит выше.
      </p>
      <p>
        <span className="font-medium text-chalk">Ограничения.</span> Преподаватель видит черновик AI до своей оценки, поэтому
        согласие может быть немного выше, чем при слепой проверке.{" "}
        {scope === "platform"
          ? "Результатов слепой проверки (эссе, оценённые преподавателями заранее) здесь нет — это отдельный этап."
          : "Для слепой проверки есть scripts/grading-eval.ts: он прогоняет эссе с заранее выставленными оценками."}{" "}
        Баллы оценочные: это не официальный экзамен.
      </p>
    </div>
  );
}

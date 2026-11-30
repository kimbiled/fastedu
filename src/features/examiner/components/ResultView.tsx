import type { FeedbackBody } from "@/lib/db/schema";
import { SPEAKING_CRITERIA } from "../rules";

/** Оценка экзаменатора: четыре критерия, итог, комментарий. */
export function ResultView({ result }: { result: FeedbackBody }) {
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 border border-rule sm:grid-cols-5">
        {SPEAKING_CRITERIA.map((c) => (
          <div key={c.key} className="border-b border-r border-rule p-4 sm:border-b-0">
            <div className="u-label text-muted" title={c.label}>
              {c.key}
            </div>
            <div className="tnum mt-2 font-[family-name:var(--font-display)] text-h3 font-bold">{result.criteria[c.key]?.toFixed(1) ?? "—"}</div>
          </div>
        ))}
        <div className="col-span-2 bg-surface-2 p-4 sm:col-span-1">
          <div className="u-label text-muted">Итог</div>
          <div className="tnum mt-2 font-[family-name:var(--font-display)] text-h3 font-bold">{result.overall.toFixed(1)}</div>
        </div>
      </div>
      {result.summary ? <p className="whitespace-pre-line text-body">{result.summary}</p> : null}
      <p className="text-micro text-muted">Оценка преподавателя школы по критериям Speaking. Балл оценочный, не официальный результат экзамена.</p>
    </div>
  );
}

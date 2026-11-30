import type { FeedbackBody, Lang } from "@/lib/db/schema";
import { criterionLabel, dict } from "@/features/i18n/dict";
import { sortCriteria } from "../labels";

/**
 * Опубликованная проверка — так её видят ученик и родитель.
 * lang — язык подписей (pref:lang смотрящего, см. getLang); текст разбора — на том языке, на котором его написали.
 */
export function FeedbackView({ body, note, lang = "ru" }: { body: FeedbackBody; note?: string; lang?: Lang }) {
  const t = dict(lang).feedback;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 border-l border-t border-rule sm:grid-cols-5">
        <div className="border-b border-r border-rule bg-blue p-4 text-chalk">
          <div className="u-label text-muted-blue">{t.overall}</div>
          <div className="tnum mt-2 font-[family-name:var(--font-display)] text-h2 font-bold">{body.overall.toFixed(1)}</div>
        </div>
        {sortCriteria(Object.keys(body.criteria)).map((k) => [k, body.criteria[k]] as const).map(([k, v]) => (
          <div key={k} className="border-b border-r border-rule p-4">
            <div className="u-label text-muted">{criterionLabel(lang, k, true)}</div>
            <div className="tnum mt-2 font-[family-name:var(--font-display)] text-h3 font-bold">{v.toFixed(1)}</div>
          </div>
        ))}
      </div>
      {note ? <p className="text-micro text-muted">{note}</p> : null}
      {body.summary ? <p className="max-w-3xl text-body">{body.summary}</p> : null}
      <div className="grid gap-6 md:grid-cols-2">
        <List title={t.strengths} items={body.strengths} />
        <List title={t.improvements} items={body.improvements} />
      </div>
      {body.comments.length ? (
        <div>
          <h3 className="u-label text-muted">{t.comments}</h3>
          <ul className="mt-2 divide-y divide-rule border border-rule">
            {body.comments.map((c, i) => (
              <li key={i} className="grid gap-1 px-4 py-3 text-small md:grid-cols-3 md:gap-4">
                <q className="text-muted">{c.quote}</q>
                <span>{c.issue}</span>
                <span className="text-chalk">{c.suggestion ? `→ ${c.suggestion}` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {body.transcript ? (
        <details className="border border-rule">
          <summary className="cursor-pointer px-4 py-3 text-small text-muted">{t.transcript}</summary>
          <p className="whitespace-pre-wrap border-t border-rule px-4 py-3 text-small">{body.transcript}</p>
        </details>
      ) : null}
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="u-label text-muted">{title}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((s, i) => (
          <li key={i} className="flex gap-3 text-small">
            <span className="mt-2 size-1.5 shrink-0 bg-chalk" aria-hidden />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

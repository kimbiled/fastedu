"use client";

import { useParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DraftIndicator } from "@/components/app/DraftIndicator";
import { Button, cx, Field, Input, Select, Textarea } from "@/components/app/ui";
import type { FeedbackBody, InlineComment } from "@/lib/db/schema";
import type { FormState } from "../actions";
import { loadReviewEssayAction } from "../draft-actions";
import { CRITERION_LABEL, sortCriteria } from "../labels";
import { DraftRestored } from "./DraftRestored";
import { StateNotice, SubmitButton } from "./forms";
import { HL_ACTIVE, HL_ALL, useEssayLinks, type QuoteSpan } from "./useEssayLinks";
import { useRestoredDraft } from "./useRestoredDraft";

const toLines = (a: string[] | undefined) => (a ?? []).join("\n");
const fromLines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
const num = (s: string) => (s === "" ? NaN : Number(s));
/** Среднее по критериям, округлённое до 0.5 (как в IELTS). */
const bandAverage = (vals: number[]) => Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 2) / 2;

/** То, что лежит в черновике draft:review:<feedbackId> — поля формы как есть. */
type ReviewDraft = {
  criteria: Record<string, string>;
  overall: string;
  summary: string;
  strengths: string;
  improvements: string;
  comments: InlineComment[];
  transcript: string;
};

/** Подсветка цитат в эссе (CSS Custom Highlight API): синий маркер, активная — плотнее и с линией. */
const HIGHLIGHT_CSS = `
::highlight(${HL_ALL}) { background-color: color-mix(in oklab, var(--color-blue) 22%, transparent); }
::highlight(${HL_ACTIVE}) { background-color: color-mix(in oklab, var(--color-blue) 45%, transparent); text-decoration: underline; text-decoration-color: var(--color-blue); text-decoration-thickness: 2px; }
`;

export function FeedbackEditor({
  action,
  initial,
  criteriaKeys,
  showTranscript,
  published,
  feedbackId: feedbackIdProp,
  essay: essayProp,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial: FeedbackBody | null;
  criteriaKeys: string[];
  showTranscript: boolean;
  published: boolean;
  /** Если не передан — из адреса /review/<feedbackId>. */
  feedbackId?: string;
  /** Текст эссе для привязки комментариев. Если не передан — загружается по feedbackId. */
  essay?: string | null;
}) {
  const params = useParams<{ slug?: string; feedbackId?: string }>();
  const feedbackId = feedbackIdProp ?? params.feedbackId ?? "";
  const [state, formAction] = useActionState(action, null);
  const keys = useMemo(() => {
    const own = Object.keys(initial?.criteria ?? {});
    return sortCriteria(own.length ? own : criteriaKeys);
  }, [initial, criteriaKeys]);

  const start = useMemo<ReviewDraft>(
    () => ({
      criteria: Object.fromEntries(keys.map((k) => [k, initial?.criteria?.[k] != null ? String(initial.criteria[k]) : ""])),
      overall: initial?.overall != null ? String(initial.overall) : "",
      summary: initial?.summary ?? "",
      strengths: toLines(initial?.strengths),
      improvements: toLines(initial?.improvements),
      comments: initial?.comments ?? [],
      transcript: initial?.transcript ?? "",
    }),
    // Исходное значение — то, что было при открытии страницы.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const draft = useRestoredDraft<ReviewDraft>(`draft:review:${feedbackId}`, start, { enabled: Boolean(feedbackId) });
  const v = draft.value;
  const patch = (p: Partial<ReviewDraft>) => draft.set((d) => ({ ...d, ...p }));
  const { clear } = draft;

  // Сохранено в базу (черновик проверки или публикация) — личный черновик больше не нужен.
  useEffect(() => {
    if (state?.ok) void clear();
  }, [state, clear]);

  const critValues = keys.map((k) => num(v.criteria[k] ?? ""));
  const complete = critValues.every((x) => !Number.isNaN(x)) && !Number.isNaN(num(v.overall));

  const body: FeedbackBody = {
    criteria: Object.fromEntries(keys.map((k) => [k, num(v.criteria[k] ?? "")])),
    overall: num(v.overall),
    summary: v.summary.trim(),
    strengths: fromLines(v.strengths),
    improvements: fromLines(v.improvements),
    comments: v.comments.filter((c) => c.quote.trim() || c.issue.trim()),
    ...(showTranscript ? { transcript: v.transcript.trim() } : {}),
  };

  const setComment = (i: number, p: Partial<InlineComment>) =>
    draft.set((d) => ({ ...d, comments: d.comments.map((x, j) => (j === i ? { ...x, ...p } : x)) }));

  /* ── Привязка комментариев к тексту эссе ── */
  const [essay, setEssay] = useState<string | null>(essayProp ?? null);
  useEffect(() => {
    if (essayProp !== undefined || !feedbackId || !params.slug || showTranscript) return;
    let alive = true;
    loadReviewEssayAction(params.slug, feedbackId)
      .then((t) => alive && setEssay(t))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [essayProp, feedbackId, params.slug, showTranscript]);

  const [active, setActive] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pick = useCallback((i: number) => {
    setActive(i);
    const el = document.getElementById(`fe-comment-${i}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.querySelector<HTMLElement>("[data-issue]")?.focus({ preventScroll: true });
  }, [setActive]);
  const links = useEssayLinks({ essay, quotes: v.comments.map((c) => c.quote), active, onPick: pick, exclude: formRef });

  const addFromSelection = () => {
    if (!links.selection) return;
    const i = v.comments.length;
    draft.set((d) => ({ ...d, comments: [...d.comments, { quote: links.selection!, issue: "" }] }));
    document.getSelection()?.removeAllRanges();
    setActive(i);
    requestAnimationFrame(() => pick(i));
  };

  const showInText = (i: number) => {
    setActive(i);
    if (links.linked) links.scrollToQuote(i);
    else document.getElementById(`fe-quote-${i}`)?.scrollIntoView({ block: "center" });
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      <style>{HIGHLIGHT_CSS}</style>
      <input type="hidden" name="body" value={JSON.stringify(body)} />
      <DraftRestored at={draft.restoredAt} onReset={() => draft.reset()} resetLabel="Вернуть сохранённую версию" />

      <fieldset>
        <legend className="u-label text-muted">Баллы по критериям</legend>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {keys.map((k) => (
            <Field key={k} label={CRITERION_LABEL[k] ?? k}>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={9}
                step={0.5}
                required
                className="tnum"
                value={v.criteria[k] ?? ""}
                onChange={(e) => patch({ criteria: { ...v.criteria, [k]: e.target.value } })}
              />
            </Field>
          ))}
          <Field label="Общий балл">
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              max={9}
              step={0.5}
              required
              className="tnum border-chalk"
              value={v.overall}
              onChange={(e) => patch({ overall: e.target.value })}
            />
          </Field>
        </div>
        <Button
          type="button"
          tone="ghost"
          className="mt-1 px-0"
          disabled={critValues.some((x) => Number.isNaN(x))}
          onClick={() => patch({ overall: String(bandAverage(critValues)) })}
        >
          Посчитать общий по критериям
        </Button>
      </fieldset>

      <Field label="Итог для ученика">
        <Textarea
          value={v.summary}
          onChange={(e) => patch({ summary: e.target.value })}
          maxLength={5000}
          placeholder="Два-три предложения: что получилось и что делать дальше"
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Сильные стороны" hint="По одной на строку">
          <Textarea value={v.strengths} onChange={(e) => patch({ strengths: e.target.value })} />
        </Field>
        <Field label="Что улучшить" hint="По одной на строку">
          <Textarea value={v.improvements} onChange={(e) => patch({ improvements: e.target.value })} />
        </Field>
      </div>

      <fieldset>
        <legend className="u-label text-muted">Комментарии к тексту · {v.comments.length}</legend>
        {essay ? (
          <p className="mt-2 text-micro text-muted">
            {links.linked
              ? "Выделите фрагмент в тексте работы — появится кнопка «Комментарий к выделенному». Клик по подсвеченной цитате открывает её комментарий."
              : "Выделите фрагмент в тексте ниже — появится кнопка «Комментарий к выделенному»."}
          </p>
        ) : null}

        {essay && !links.linked ? (
          <EssayCopy essay={essay} spans={links.spans} active={active} onPick={pick} />
        ) : null}

        {links.selection ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-l-2 border-blue bg-ink-2 px-4 py-2.5">
            <span className="min-w-0 flex-1 truncate text-small">«{links.selection}»</span>
            <Button type="button" className="min-h-9 px-3" onMouseDown={(e) => e.preventDefault()} onClick={addFromSelection}>
              + Комментарий к выделенному
            </Button>
          </div>
        ) : null}

        <ol className="mt-3 divide-y divide-rule border border-rule">
          {v.comments.map((c, i) => {
            const found = links.spans[i] != null;
            return (
              <li
                key={i}
                id={`fe-comment-${i}`}
                className={cx("grid scroll-mt-24 gap-3 p-4", active === i && "bg-ink-2 outline outline-1 -outline-offset-1 outline-blue")}
                onFocusCapture={() => setActive(i)}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <span className="tnum u-label pt-2.5 text-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Field label="Цитата из текста">
                      <Input value={c.quote} placeholder="Фрагмент эссе" onChange={(e) => setComment(i, { quote: e.target.value })} />
                    </Field>
                    {essay && c.quote.trim() ? (
                      found ? (
                        <button type="button" className="mt-1.5 text-micro text-muted underline decoration-blue underline-offset-4 hover:text-chalk" onClick={() => showInText(i)}>
                          Показать в тексте
                        </button>
                      ) : (
                        <p className="mt-1.5 text-micro text-muted">Этой цитаты нет в тексте — проверьте написание.</p>
                      )
                    ) : null}
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Что не так">
                    <Textarea data-issue className="min-h-20" value={c.issue} onChange={(e) => setComment(i, { issue: e.target.value })} />
                  </Field>
                  <Field label="Как лучше">
                    <Textarea className="min-h-20" value={c.suggestion ?? ""} onChange={(e) => setComment(i, { suggestion: e.target.value || undefined })} />
                  </Field>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <Field label="Критерий">
                    <Select value={c.criterion ?? ""} onChange={(e) => setComment(i, { criterion: e.target.value || undefined })} className="min-w-48">
                      <option value="">Не указан</option>
                      {keys.map((k) => (
                        <option key={k} value={k}>
                          {CRITERION_LABEL[k] ?? k}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button
                    type="button"
                    tone="ghost"
                    className="px-3"
                    onClick={() => {
                      setActive(null);
                      draft.set((d) => ({ ...d, comments: d.comments.filter((_, j) => j !== i) }));
                    }}
                  >
                    Убрать комментарий
                  </Button>
                </div>
              </li>
            );
          })}
          {v.comments.length === 0 ? <li className="p-4 text-small text-muted">Комментариев нет.</li> : null}
        </ol>
        <Button type="button" tone="ghost" className="mt-1 px-0" onClick={() => patch({ comments: [...v.comments, { quote: "", issue: "" }] })}>
          + Комментарий без цитаты
        </Button>
      </fieldset>

      {showTranscript ? (
        <Field label="Расшифровка речи">
          <Textarea value={v.transcript} onChange={(e) => patch({ transcript: e.target.value })} className="min-h-40" />
        </Field>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-5">
        <SubmitButton name="intent" value="publish" disabled={!complete} pendingLabel="Публикуем…">
          {published ? "Опубликовать изменения" : "Опубликовать"}
        </SubmitButton>
        {!published ? (
          <SubmitButton name="intent" value="save" tone="secondary" pendingLabel="Сохраняем…">
            Сохранить черновик
          </SubmitButton>
        ) : null}
        <DraftIndicator status={draft.status} savedAt={draft.savedAt} />
        {!complete ? <span className="w-full text-micro text-muted">Чтобы опубликовать, заполните все баллы.</span> : null}
      </div>
      <StateNotice state={state} />
    </form>
  );
}

/** Копия эссе с пометками — если текст на странице найти не удалось. */
function EssayCopy({ essay, spans, active, onPick }: { essay: string; spans: QuoteSpan[]; active: number | null; onPick: (i: number) => void }) {
  const marks = spans
    .map((s, i) => (s ? { ...s, i } : null))
    .filter((x): x is { start: number; end: number; i: number } => x != null)
    .sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start < pos) continue; // пересекающиеся цитаты — подсвечиваем первую
    if (m.start > pos) parts.push(essay.slice(pos, m.start));
    parts.push(
      <mark
        key={m.i}
        id={`fe-quote-${m.i}`}
        tabIndex={0}
        role="button"
        aria-label={`Комментарий ${m.i + 1}`}
        onClick={() => onPick(m.i)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onPick(m.i);
          }
        }}
        className={cx(
          "cursor-pointer text-inherit underline decoration-blue underline-offset-4",
          active === m.i ? "bg-blue/45 decoration-2" : "bg-blue/20",
        )}
      >
        {essay.slice(m.start, m.end)}
      </mark>,
    );
    pos = m.end;
  }
  if (pos < essay.length) parts.push(essay.slice(pos));
  return (
    <div data-essay-copy className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap border border-rule bg-ink p-4 text-small">
      {parts}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { ClientGroup, ClientQuestion } from "../types";
import { Markdown } from "./Markdown";
import { QuestionInput } from "./QuestionInput";

/**
 * Вопросы IELTS Reading/Listening в виде компьютерного экзамена:
 * пропуски — поля прямо в предложении с номером внутри, TRUE/FALSE/NOT GIVEN и
 * выбор ответа — вертикальные списки с круглыми переключателями, matching —
 * перетаскивание вариантов в ячейки (или выбор из списка — с клавиатуры и на телефоне).
 * Формат ответов прежний (см. ../types.ts).
 */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Props = {
  group: ClientGroup;
  answers: Record<string, unknown>;
  setAnswer: (id: string, v: unknown) => void;
  current?: string;
  onFocusQ: (id: string) => void;
};

const numCls = (on: boolean) =>
  cx(
    "tnum inline-flex h-7 min-w-7 shrink-0 items-center justify-center px-1 text-small font-bold",
    on ? "outline-2 outline-offset-0 outline-focus outline" : "",
  );

export function CdGroup({ group, answers, setAnswer, current, onFocusQ }: Props) {
  const matching = group.questions.filter((q) => q.type === "matching");
  const options = matching[0]?.options ?? [];
  // Вариант, взятый нажатием (замена перетаскиванию на телефоне и с клавиатуры)
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <section className="mb-10">
      <div className="cd-instr text-body">
        <Markdown text={group.instructions} />
      </div>
      {matching.length && options.length ? (
        <div className="mt-4 inline-block min-w-[16rem] max-w-full border border-rule-strong" data-hl-skip>
          <p className="border-b border-rule-strong bg-surface-2 px-3 py-1.5 text-small font-bold">List of options</p>
          <ul className="flex flex-col gap-1.5 p-2.5">
            {options.map((o, i) => {
              const L = LETTERS[i];
              const on = picked === L;
              return (
                <li key={L}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", L);
                      e.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => setPicked(on ? null : L)}
                    aria-pressed={on}
                    className={cx(
                      "flex w-full cursor-grab items-start gap-2.5 border px-2.5 py-1.5 text-left text-body transition-colors active:cursor-grabbing",
                      on ? "border-focus bg-[var(--cd-sel)]" : "border-rule-strong bg-ink-2 hover:border-chalk",
                    )}
                  >
                    <b className="tnum">{L}</b>
                    <span>{o}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-rule px-3 py-1.5 text-micro text-muted">
            Drag an option into a box, or click an option and then a box.
          </p>
        </div>
      ) : null}
      <div className="mt-4 space-y-5">
        {group.questions.map((q) => (
          <div
            key={q.id}
            id={`q-${q.id}`}
            className="scroll-mt-6"
            onFocusCapture={() => onFocusQ(q.id)}
            onPointerDownCapture={() => onFocusQ(q.id)}
          >
            <CdQuestion
              q={q}
              value={answers[q.id]}
              onChange={(v) => setAnswer(q.id, v)}
              active={current === q.id}
              picked={picked}
              clearPicked={() => setPicked(null)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function Option({
  type,
  name,
  checked,
  disabled,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start gap-3 border px-3 py-2 text-body transition-colors duration-100 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus",
        checked ? "border-focus bg-[var(--cd-sel)]" : "border-transparent hover:bg-surface-2",
        disabled && !checked && "cursor-not-allowed opacity-50",
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-1 size-4 shrink-0 accent-[var(--color-focus)]"
      />
      <span>{children}</span>
    </label>
  );
}

function Gap({ q, value, onChange }: { q: ClientQuestion; value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={`Question ${q.number}`}
      placeholder={String(q.number)}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      maxLength={120}
      className="cd-gap mx-1 inline-block h-8 w-40 max-w-full border border-chalk bg-ink-2 px-2 align-middle text-body text-chalk focus:border-focus focus:outline focus:outline-2 focus:outline-focus"
    />
  );
}

function CdQuestion({
  q,
  value,
  onChange,
  active,
  picked,
  clearPicked,
}: {
  q: ClientQuestion;
  value: unknown;
  onChange: (v: string | string[]) => void;
  active: boolean;
  picked: string | null;
  clearPicked: () => void;
}) {
  const str = typeof value === "string" ? value : "";
  const name = `q-${q.id}`;

  switch (q.type) {
    case "gap_fill": {
      const text = q.prompt ?? "";
      const parts = text.split(/_{3,}/);
      if (parts.length < 2)
        return (
          <p className="leading-[2.4]">
            <span className={numCls(active)}>{q.number}</span> {text} <Gap q={q} value={str} onChange={onChange} />
          </p>
        );
      return (
        <p className="leading-[2.4]">
          {parts[0]}
          <Gap q={q} value={str} onChange={onChange} />
          {parts.slice(1).join("____")}
        </p>
      );
    }
    case "true_false_ng":
    case "yes_no_ng": {
      const opts = q.type === "true_false_ng" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"];
      return (
        <fieldset>
          <legend className="flex items-start gap-3 text-body">
            <span className={numCls(active)}>{q.number}</span>
            <span className="pt-0.5">{q.statement}</span>
          </legend>
          <div className="mt-1.5 ml-10 grid max-w-md gap-0.5">
            {opts.map((o) => (
              <Option key={o} type="radio" name={name} checked={str === o} onChange={() => onChange(o)}>
                {o}
              </Option>
            ))}
          </div>
        </fieldset>
      );
    }
    case "single_choice":
      return (
        <fieldset>
          <legend className="flex items-start gap-3 text-body">
            <span className={numCls(active)}>{q.number}</span>
            <span className="pt-0.5">{q.prompt}</span>
          </legend>
          <div className="mt-1.5 ml-10 grid gap-0.5">
            {(q.options ?? []).map((o, i) => (
              <Option key={i} type="radio" name={name} checked={str === LETTERS[i]} onChange={() => onChange(LETTERS[i])}>
                <b className="mr-2">{LETTERS[i]}</b>
                {o}
              </Option>
            ))}
          </div>
        </fieldset>
      );
    case "multi_choice": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      const pick = q.anyNumber ? (q.options ?? []).length : (q.pick ?? 2);
      const label = pick > 1 && !q.anyNumber ? `${q.number}–${q.number + pick - 1}` : String(q.number);
      return (
        <fieldset>
          <legend className="flex items-start gap-3 text-body">
            <span className={numCls(active)}>{label}</span>
            <span className="pt-0.5">{q.prompt}</span>
          </legend>
          <div className="mt-1.5 ml-10 grid gap-0.5">
            {(q.options ?? []).map((o, i) => {
              const L = LETTERS[i];
              const on = arr.includes(L);
              return (
                <Option
                  key={i}
                  type="checkbox"
                  name={name}
                  checked={on}
                  disabled={!on && arr.length >= pick}
                  onChange={() => onChange(on ? arr.filter((x) => x !== L) : [...arr, L].sort())}
                >
                  <b className="mr-2">{L}</b>
                  {o}
                </Option>
              );
            })}
          </div>
        </fieldset>
      );
    }
    case "matching": {
      const opts = q.options ?? [];
      const idx = str ? LETTERS.indexOf(str) : -1;
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={numCls(active)}>{q.number}</span>
          <span className="min-w-0 flex-1 basis-56">{q.prompt}</span>
          <div
            data-hl-skip
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(e) => {
              e.preventDefault();
              const L = e.dataTransfer.getData("text/plain");
              if (L && LETTERS.indexOf(L) >= 0 && LETTERS.indexOf(L) < opts.length) onChange(L);
            }}
            className={cx("relative flex min-h-9 w-64 max-w-full items-stretch border", str ? "border-chalk" : "border-dashed border-rule-strong")}
          >
            <select
              value={str}
              aria-label={`Question ${q.number}`}
              onMouseDown={(e) => {
                // Вариант уже взят нажатием — кладём его в ячейку, список не открываем
                if (picked) {
                  e.preventDefault();
                  onChange(picked);
                  clearPicked();
                }
              }}
              onChange={(e) => onChange(e.target.value)}
              className={cx(
                "w-full min-w-0 appearance-none truncate bg-transparent py-1.5 pr-7 pl-2 text-body",
                str ? "text-chalk" : "text-center font-bold text-chalk",
              )}
            >
              <option value="">{q.number}</option>
              {opts.map((o, i) => (
                <option key={i} value={LETTERS[i]}>
                  {LETTERS[i]} {o}
                </option>
              ))}
            </select>
            <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-2 size-3 -translate-y-1/2 text-muted">
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            {idx >= 0 ? <span className="sr-only">Selected: {opts[idx]}</span> : null}
          </div>
        </div>
      );
    }
    default:
      // numeric, match_pairs в IELTS не встречаются — обычный ввод
      return (
        <div className="flex items-start gap-3">
          <span className={numCls(active)}>{q.number}</span>
          <div className="min-w-0 flex-1">
            <QuestionInput q={q} value={value} onChange={onChange} />
          </div>
        </div>
      );
  }
}

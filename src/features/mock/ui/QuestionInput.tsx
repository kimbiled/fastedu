"use client";

import type { ClientQuestion } from "../types";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const inputCls =
  "min-h-11 border border-rule-strong bg-ink-2 px-3 py-2 text-body text-chalk placeholder:text-muted focus:border-focus focus:outline-none";

export function isAnswered(v: unknown) {
  // match_pairs хранит "" для несопоставленной строки — такой массив пока пустой
  return Array.isArray(v) ? v.some((x) => (typeof x === "string" ? x.trim() !== "" : Boolean(x))) : typeof v === "string" ? v.trim() !== "" : Boolean(v);
}

/** Строка выбора: вся строка — зона нажатия, выбранная заливается синим. */
function ChoiceRow({
  type,
  name,
  checked,
  onChange,
  mark,
  children,
  disabled,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  mark: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start gap-3 border border-rule px-3 py-2.5 text-body transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
        checked ? "border-blue bg-blue text-white" : "border-rule-strong bg-ink-2 hover:border-chalk",
        disabled && !checked && "cursor-not-allowed opacity-50",
      )}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <span
        className={cx(
          "tnum inline-flex h-6 min-w-6 shrink-0 items-center justify-center border px-1 font-[family-name:var(--font-display)] text-micro font-bold",
          checked ? "border-chalk" : "border-rule-strong text-muted",
        )}
        aria-hidden
      >
        {mark}
      </span>
      <span className="pt-px">{children}</span>
    </label>
  );
}

function GapInput({ q, value, onChange }: { q: ClientQuestion; value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={`Ответ на вопрос ${q.number}`}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      inputMode={q.type === "numeric" ? "decimal" : undefined}
      maxLength={q.type === "numeric" ? 12 : 120}
      className={cx(inputCls, "inline-block w-48 max-w-full align-baseline")}
    />
  );
}

/** Текст вопроса с пропуском "___" → поле ввода на месте пропуска. */
function GapPrompt({ q, value, onChange }: { q: ClientQuestion; value: string; onChange: (v: string) => void }) {
  const text = q.prompt ?? "";
  const parts = text.split(/_{3,}/);
  if (parts.length < 2)
    return (
      <div className="space-y-2">
        <p>{text}</p>
        <GapInput q={q} value={value} onChange={onChange} />
      </div>
    );
  return (
    <p className="leading-[2.6]">
      {parts[0]}
      <GapInput q={q} value={value} onChange={onChange} />
      {parts.slice(1).join("____")}
    </p>
  );
}

export function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: ClientQuestion;
  value: unknown;
  onChange: (v: string | string[]) => void;
}) {
  const str = typeof value === "string" ? value : "";
  const name = `q-${q.id}`;

  switch (q.type) {
    case "single_choice":
      return (
        <fieldset className="space-y-3">
          <legend className="mb-3 text-body">{q.prompt}</legend>
          <div className="space-y-2">
            {(q.options ?? []).map((o, i) => (
              <ChoiceRow key={i} type="radio" name={name} mark={LETTERS[i]} checked={str === LETTERS[i]} onChange={() => onChange(LETTERS[i])}>
                {o}
              </ChoiceRow>
            ))}
          </div>
        </fieldset>
      );
    case "multi_choice": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      // «Один или несколько» (ЕНТ): сколько верных — неизвестно, ограничения нет
      const pick = q.anyNumber ? (q.options ?? []).length : (q.pick ?? 2);
      return (
        <fieldset className="space-y-3">
          <legend className="mb-1 text-body">{q.prompt}</legend>
          <p className="mb-3 text-small text-muted">
            {q.anyNumber ? "Выберите один или несколько вариантов" : `Выберите ${pick} варианта`} · выбрано {arr.length}
          </p>
          <div className="space-y-2">
            {(q.options ?? []).map((o, i) => {
              const L = LETTERS[i];
              const on = arr.includes(L);
              return (
                <ChoiceRow
                  key={i}
                  type="checkbox"
                  name={name}
                  mark={L}
                  checked={on}
                  disabled={!on && arr.length >= pick}
                  onChange={() => onChange(on ? arr.filter((x) => x !== L) : [...arr, L].sort())}
                >
                  {o}
                </ChoiceRow>
              );
            })}
          </div>
        </fieldset>
      );
    }
    case "true_false_ng":
    case "yes_no_ng": {
      const opts = q.type === "true_false_ng" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"];
      return (
        <fieldset>
          <legend className="mb-3 text-body">{q.statement}</legend>
          <div className="flex flex-wrap gap-2">
            {opts.map((o) => (
              <label
                key={o}
                className={cx(
                  "u-label cursor-pointer border px-4 py-2.5 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                  str === o ? "border-blue bg-blue text-white" : "border-rule-strong bg-ink-2 text-chalk hover:border-chalk",
                )}
              >
                <input type="radio" name={name} className="sr-only" checked={str === o} onChange={() => onChange(o)} />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      );
    }
    case "matching":
      return (
        <div className="space-y-3">
          <p className="text-body">{q.prompt}</p>
          <div className="relative max-w-md">
            <select
              value={str}
              onChange={(e) => onChange(e.target.value)}
              aria-label={`Ответ на вопрос ${q.number}`}
              className={cx(inputCls, "w-full appearance-none pr-10")}
            >
              <option value="">— выберите —</option>
              {(q.options ?? []).map((o, i) => (
                <option key={i} value={LETTERS[i]}>
                  {LETTERS[i]} · {o}
                </option>
              ))}
            </select>
            <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-muted">
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </div>
        </div>
      );
    case "match_pairs": {
      // ЕНТ «на соответствие»: для каждой строки слева — вариант справа
      const items = q.items ?? [];
      const arr = Array.isArray(value) ? (value as string[]) : [];
      const at = (i: number) => (typeof arr[i] === "string" ? arr[i] : "");
      const set = (i: number, v: string) => {
        const next = items.map((_, j) => (j === i ? v : at(j)));
        onChange(next);
      };
      return (
        <div className="space-y-4">
          {q.prompt ? <p className="text-body">{q.prompt}</p> : null}
          <ol className="space-y-1.5 border border-rule-strong bg-ink-2 px-4 py-3 text-body" aria-label="Варианты">
            {(q.options ?? []).map((o, i) => (
              <li key={i} className="flex gap-3">
                <span className="tnum min-w-5 font-[family-name:var(--font-display)] font-bold text-muted">{LETTERS[i]}</span>
                <span>{o}</span>
              </li>
            ))}
          </ol>
          <div className="space-y-3">
            {items.map((it, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_minmax(10rem,14rem)] sm:items-center sm:gap-4">
                <label htmlFor={`${name}-${i}`} className="text-body">
                  <span className="tnum mr-2 font-[family-name:var(--font-display)] font-bold">{i + 1}.</span>
                  {it}
                </label>
                <div className="relative">
                  <select
                    id={`${name}-${i}`}
                    value={at(i)}
                    onChange={(e) => set(i, e.target.value)}
                    className={cx(inputCls, "w-full appearance-none pr-10")}
                  >
                    <option value="">— вариант —</option>
                    {(q.options ?? []).map((_, j) => (
                      <option key={j} value={LETTERS[j]}>
                        {LETTERS[j]}
                      </option>
                    ))}
                  </select>
                  <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-muted">
                    <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "gap_fill":
      return (
        <div className="space-y-1.5">
          <GapPrompt q={q} value={str} onChange={onChange} />
          {q.maxWords ? (
            <p className="text-micro text-muted">
              Не более {q.maxWords === 1 ? "одного слова" : `${q.maxWords} слов`} и/или числа
            </p>
          ) : null}
        </div>
      );
    case "numeric":
      return (
        <div className="space-y-3">
          {q.prompt ? <p className="text-body">{q.prompt}</p> : null}
          <GapInput q={q} value={str} onChange={onChange} />
          <p className="text-micro text-muted">Введите число: целое, десятичную дробь (0.75) или дробь (3/4).</p>
        </div>
      );
  }
}

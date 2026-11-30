"use client";

import { useRef, useState, type FormEvent } from "react";
import { contacts, directions, form as f, success, wa, waLink } from "@/content/site";
import { submitLead, type Lead } from "@/lib/submitLead";
import { Arrow, H2, RegMarks } from "./primitives";

type Errors = Partial<Record<keyof Lead, string>>;

const EMPTY: Lead = {
  name: "",
  phone: "",
  age: "",
  city: "",
  direction: "",
  level: "",
  goal: "",
  timing: "",
  channel: "",
};

function validate(v: Lead): Errors {
  const e: Errors = {};
  if (v.name.trim().length < 2) e.name = "Укажите имя — минимум 2 символа.";
  const digits = v.phone.replace(/\D/g, "");
  if (digits.length < 10) e.phone = "Укажите номер телефона полностью, минимум 10 цифр.";
  const age = Number(v.age);
  if (!v.age.trim()) e.age = "Укажите возраст.";
  else if (!Number.isFinite(age) || age < 7 || age > 99) e.age = "Возраст указывается числом от 7 до 99.";
  if (v.city.trim().length < 2) e.city = "Укажите город.";
  if (!v.direction) e.direction = "Выберите направление.";
  if (!v.channel) e.channel = "Выберите, как с вами связаться.";
  return e;
}

// Плейсхолдер на полной непрозрачности: при 70% контраст падал до 3.2:1.
const fieldBase =
  "w-full border bg-transparent px-4 py-3.5 text-body text-ink placeholder:text-muted-paper transition-colors duration-150 ease-[var(--ease-out)] focus:border-blue";

/** Свой шеврон вместо системного: браузерная стрелка не принадлежит этой системе. */
function SelectShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <svg
        viewBox="0 0 16 16"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink"
      >
        <path d="M3 6l5 5 5-5" />
      </svg>
    </div>
  );
}

export function LeadForm() {
  const [values, setValues] = useState<Lead>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");
  const formRef = useRef<HTMLFormElement>(null);

  const set = (k: keyof Lead, val: string) => {
    const next = { ...values, [k]: val };
    setValues(next);
    if (tried) setErrors(validate(next));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const found = validate(values);
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) {
      const el = formRef.current?.querySelector<HTMLElement>(`[name="${firstKey}"]`);
      el?.focus();
      return;
    }
    setStatus("sending");
    const res = await submitLead(values);
    setStatus(res.ok ? "done" : "failed");
  }

  const err = (k: keyof Lead) =>
    errors[k] ? (
      <p id={`${k}-error`} role="alert" className="mt-2 text-micro text-[var(--color-alert)]">
        {errors[k]}
      </p>
    ) : null;

  const aria = (k: keyof Lead) => ({
    name: k,
    id: k,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-error` : undefined,
    className: `${fieldBase} ${errors[k] ? "border-[var(--color-alert)]" : "border-rule-paper"}`,
  });

  /* ── Экран после отправки ─────────────────────────────────── */
  if (status === "done") {
    return (
      <section id="lead" className="on-paper border-t border-rule bg-paper text-ink">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
          <div className="u-label hidden border-r border-rule-paper py-10 pr-4 text-right text-muted-paper md:block">
            <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Заявка отправлена</span>
          </div>
          <div className="px-5 py-20 sm:px-8 lg:px-14">
            <div className="relative max-w-[46rem] border border-ink p-8 sm:p-12">
              <RegMarks />
              <div aria-hidden className="mb-8 flex gap-1.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    className="cell-fill h-6 w-3 bg-blue"
                    style={{ ["--d" as string]: `${i * 55}ms` }}
                  />
                ))}
              </div>
              <h2 className="u-display text-[clamp(1.9rem,5vw,3rem)]" aria-live="polite">
                {success.title}
              </h2>
              {success.body.map((p) => (
                <p key={p} className="u-body mt-4 text-body text-muted-paper">
                  {p}
                </p>
              ))}
              <a
                href={contacts.instagram.href}
                target="_blank"
                rel="noopener noreferrer"
                className="u-label mt-9 inline-flex items-center gap-3 bg-ink px-6 py-4 text-paper transition-colors duration-150 hover:bg-blue"
              >
                {success.cta}
                <Arrow />
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ── Форма ────────────────────────────────────────────────── */
  return (
    <section id="lead" className="on-paper border-t border-rule bg-paper text-ink">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-rule-paper py-10 pr-4 text-right text-muted-paper md:block">
          <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Заявка</span>
        </div>

        <div className="px-5 py-16 sm:px-8 md:py-24 lg:px-14">
          <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
            <div>
              <H2 className="!text-[clamp(1.9rem,4vw,2.75rem)]">{f.title}</H2>
              <p className="u-body mt-5 text-muted-paper">{f.lede}</p>
              <p className="mt-8 border-t border-rule-paper pt-5 text-small text-muted-paper">
                Диагностика бесплатна и не обязывает вас приобретать курс.
              </p>
            </div>

            <form ref={formRef} onSubmit={onSubmit} noValidate className="max-w-[42rem]">
              <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="u-label mb-2.5 block text-muted-paper">
                    Имя <span className="text-[var(--color-alert)]">*</span>
                  </label>
                  <input {...aria("name")} type="text" autoComplete="given-name" placeholder="Как к вам обращаться" value={values.name} onChange={(e) => set("name", e.target.value)} />
                  {err("name")}
                </div>

                <div>
                  <label htmlFor="phone" className="u-label mb-2.5 block text-muted-paper">
                    Номер телефона <span className="text-[var(--color-alert)]">*</span>
                  </label>
                  <input {...aria("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" value={values.phone} onChange={(e) => set("phone", e.target.value)} />
                  {err("phone")}
                </div>

                <div>
                  <label htmlFor="age" className="u-label mb-2.5 block text-muted-paper">
                    Возраст <span className="text-[var(--color-alert)]">*</span>
                  </label>
                  <input {...aria("age")} type="text" inputMode="numeric" placeholder="Например, 17" value={values.age} onChange={(e) => set("age", e.target.value)} />
                  {err("age")}
                </div>

                <div>
                  <label htmlFor="city" className="u-label mb-2.5 block text-muted-paper">
                    Город <span className="text-[var(--color-alert)]">*</span>
                  </label>
                  <input {...aria("city")} type="text" autoComplete="address-level2" placeholder="Откуда вы подключаетесь" value={values.city} onChange={(e) => set("city", e.target.value)} />
                  {err("city")}
                </div>
              </div>

              <fieldset className="mt-8">
                <legend className="u-label mb-3 text-muted-paper">
                  Направление <span className="text-[var(--color-alert)]">*</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {directions.map((d) => {
                    const on = values.direction === d.name;
                    return (
                      <label
                        key={d.id}
                        className={`u-label relative cursor-pointer border px-5 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${
                          on ? "border-blue bg-blue text-paper" : "border-rule-paper text-ink hover:border-ink"
                        }`}
                      >
                        <input
                          type="radio"
                          name="direction"
                          value={d.name}
                          checked={on}
                          onChange={(e) => set("direction", e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                          aria-describedby={errors.direction ? "direction-error" : undefined}
                        />
                        {d.name}
                      </label>
                    );
                  })}
                </div>
                {err("direction")}
              </fieldset>

              <div className="mt-8 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="level" className="u-label mb-2.5 block text-muted-paper">
                    Текущий уровень или результат
                  </label>
                  <SelectShell>
                    <select
                      {...aria("level")}
                      className={`${aria("level").className} cursor-pointer appearance-none pr-10`}
                      value={values.level}
                      onChange={(e) => set("level", e.target.value)}
                    >
                      <option value="">Не указывать</option>
                      {f.levels.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </SelectShell>
                </div>

                <div>
                  <label htmlFor="goal" className="u-label mb-2.5 block text-muted-paper">
                    Желаемый результат
                  </label>
                  <input {...aria("goal")} type="text" placeholder="Например, IELTS 7.0" value={values.goal} onChange={(e) => set("goal", e.target.value)} />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="timing" className="u-label mb-2.5 block text-muted-paper">
                    Когда планируете сдавать экзамен
                  </label>
                  <SelectShell>
                    <select
                      {...aria("timing")}
                      className={`${aria("timing").className} cursor-pointer appearance-none pr-10`}
                      value={values.timing}
                      onChange={(e) => set("timing", e.target.value)}
                    >
                      <option value="">Не указывать</option>
                      {f.timings.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </SelectShell>
                </div>
              </div>

              <fieldset className="mt-8">
                <legend className="u-label mb-3 text-muted-paper">
                  Удобный способ связи <span className="text-[var(--color-alert)]">*</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {f.channels.map((c) => {
                    const on = values.channel === c.label;
                    return (
                      <label
                        key={c.id}
                        className={`u-label relative cursor-pointer border px-5 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${
                          on ? "border-blue bg-blue text-paper" : "border-rule-paper text-ink hover:border-ink"
                        }`}
                      >
                        <input
                          type="radio"
                          name="channel"
                          value={c.label}
                          checked={on}
                          onChange={(e) => set("channel", e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                          aria-describedby={errors.channel ? "channel-error" : undefined}
                        />
                        {c.label}
                      </label>
                    );
                  })}
                </div>
                {err("channel")}
              </fieldset>

              {status === "failed" && (
                <p role="alert" className="mt-8 border border-[var(--color-alert)] px-4 py-3.5 text-small text-[var(--color-alert)]">
                  Заявку не удалось отправить. Проверьте соединение и попробуйте ещё раз — или{" "}
                  <a
                    href={waLink(values.direction ? `${wa.failedForm} Направление: ${values.direction}.` : wa.failedForm)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    напишите нам в WhatsApp
                  </a>
                  .
                </p>
              )}

              <button
                type="submit"
                disabled={status === "sending"}
                className="u-label mt-9 inline-flex w-full items-center justify-center gap-3 bg-ink px-8 py-5 text-paper transition-colors duration-150 ease-[var(--ease-out)] hover:bg-blue active:bg-blue-deep disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
              >
                {status === "sending" ? "Отправляем…" : f.submit}
                {status !== "sending" && <Arrow />}
              </button>

              <p className="mt-5 max-w-[38ch] text-micro leading-relaxed text-muted-paper">{f.consent}</p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

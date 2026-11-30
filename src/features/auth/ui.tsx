/**
 * Поля форм входа и регистрации — те же, что у формы заявки на лендинге
 * (DESIGN.md → Inputs): бумажная секция, волосяная рамка, нулевой радиус,
 * ошибка — красной линией и текстом под полем с role="alert".
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Arrow } from "@/components/primitives";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// Плейсхолдер на полной непрозрачности: при 70% контраст падал до 3.2:1.
const fieldBase =
  "w-full border bg-transparent px-4 py-3.5 text-body text-ink placeholder:text-muted-paper transition-colors duration-150 ease-[var(--ease-out)] focus:border-blue disabled:opacity-50";

export function inputCls(error?: string) {
  return cx(fieldBase, error ? "border-[var(--color-alert)]" : "border-rule-paper");
}

export function ErrorText({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={`${id}-error`} role="alert" className="mt-2 text-micro text-[var(--color-alert)]">
      {children}
    </p>
  );
}

/** Поле с подписью и ошибкой. name = id. */
export function TextField({
  id,
  label,
  required,
  error,
  hint,
  className,
  after,
  ...input
}: Omit<ComponentProps<"input">, "id" | "name"> & {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="u-label mb-2.5 block text-muted-paper">
        {label} {required ? <span className="text-[var(--color-alert)]">*</span> : null}
      </label>
      <div className={after ? "flex items-stretch gap-2" : undefined}>
        <input
          id={id}
          name={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={inputCls(error)}
          {...input}
        />
        {after}
      </div>
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-2 text-micro text-muted-paper">
          {hint}
        </p>
      ) : null}
      <ErrorText id={id}>{error}</ErrorText>
    </div>
  );
}

/** Свой шеврон вместо системного. */
export function SelectField({
  id,
  label,
  options,
  error,
  ...select
}: Omit<ComponentProps<"select">, "id" | "name"> & { id: string; label: string; options: string[]; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="u-label mb-2.5 block text-muted-paper">
        {label}
      </label>
      <div className="relative">
        <select id={id} name={id} className={cx(inputCls(error), "cursor-pointer appearance-none pr-10")} {...select}>
          <option value="">Не указывать</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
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
    </div>
  );
}

/** Выбор из нескольких — «фишки», как в форме заявки. Сам input растянут на фишку. */
export function Chips<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  required,
}: {
  name: string;
  legend: string;
  options: { value: T; label: string }[];
  value: T | "";
  onChange: (v: T) => void;
  error?: string;
  required?: boolean;
}) {
  return (
    <fieldset>
      <legend className="u-label mb-3 text-muted-paper">
        {legend} {required ? <span className="text-[var(--color-alert)]">*</span> : null}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cx(
                "u-label relative cursor-pointer border px-5 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue",
                on ? "border-blue bg-blue text-paper" : "border-rule-paper text-ink hover:border-ink",
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                aria-describedby={error ? `${name}-error` : undefined}
              />
              {o.label}
            </label>
          );
        })}
      </div>
      <ErrorText id={name}>{error}</ErrorText>
    </fieldset>
  );
}

/** Флажок согласия: квадрат, отметка нарисована той же рукой, что стрелка. */
export function Check({
  id,
  error,
  children,
  required,
  defaultChecked,
}: {
  id: string;
  error?: string;
  children: ReactNode;
  required?: boolean;
  defaultChecked?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3.5 text-small text-ink">
        <span className="relative mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
          <input
            id={id}
            name={id}
            type="checkbox"
            defaultChecked={defaultChecked}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cx(
              "peer absolute inset-0 h-5 w-5 cursor-pointer appearance-none border bg-transparent transition-colors duration-150 checked:border-blue checked:bg-blue",
              error ? "border-[var(--color-alert)]" : "border-ink",
            )}
          />
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
            className="pointer-events-none relative text-paper opacity-0 peer-checked:opacity-100"
          >
            <path d="M3 8.5l3.2 3L13 4.5" />
          </svg>
        </span>
        <span className="leading-relaxed">
          {children} {required ? <span className="text-[var(--color-alert)]">*</span> : null}
        </span>
      </label>
      <div className="pl-[2.125rem]">
        <ErrorText id={id}>{error}</ErrorText>
      </div>
    </div>
  );
}

export function SubmitButton({ pending, children, pendingLabel = "Отправляем…" }: { pending: boolean; children: ReactNode; pendingLabel?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="u-label inline-flex w-full items-center justify-center gap-3 bg-ink px-8 py-5 text-paper transition-colors duration-150 ease-[var(--ease-out)] hover:bg-blue active:bg-blue-deep disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
    >
      {pending ? pendingLabel : children}
      {pending ? null : <Arrow />}
    </button>
  );
}

/** Сообщение над/под формой. Ошибка — красной рамкой; инфо — синим квадратом. */
export function FormNotice({ tone = "error", children }: { tone?: "error" | "info" | "success"; children?: ReactNode }) {
  if (!children) return null;
  if (tone === "error") {
    return (
      <p role="alert" className="border border-[var(--color-alert)] px-4 py-3.5 text-small text-[var(--color-alert)]">
        {children}
      </p>
    );
  }
  return (
    <p role="status" className="flex items-start gap-3 border border-ink px-4 py-3.5 text-small text-ink">
      <span aria-hidden className={cx("mt-1.5 h-2 w-2 shrink-0", tone === "success" ? "bg-blue" : "border border-blue")} />
      <span>{children}</span>
    </p>
  );
}

/** Ссылка на бумаге: синяя линейка 1px → 2px (как .link-rule, но без перекраски в мел). */
export const paperLink =
  "text-ink bg-[linear-gradient(var(--color-blue),var(--color-blue))] bg-[length:100%_1px] bg-bottom bg-no-repeat transition-[background-size] duration-150 hover:bg-[length:100%_2px]";

/** Ссылка внизу формы: «Нет аккаунта? Зарегистрироваться». */
export function FormFootLink({ text, href, label }: { text?: string; href: string; label: string }) {
  return (
    <p className="text-small text-muted-paper">
      {text ? `${text} ` : null}
      <Link href={href} className={paperLink}>
        {label}
      </Link>
    </p>
  );
}

export { cx };

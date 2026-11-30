/**
 * Примитивы кабинетов — тот же мир «Расписание», что и лендинг (DESIGN.md):
 * нулевой радиус, волосяные линейки, залитые поля, никаких теней и карточек.
 * Строить экраны кабинетов только из них, чтобы всё выглядело одной системой.
 */
import Link from "next/link";
import { Children, cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Tone = "primary" | "secondary" | "lime" | "ghost" | "danger";
const toneCls: Record<Tone, string> = {
  primary: "bg-blue text-white hover:bg-blue-deep",
  secondary: "border border-rule-strong bg-ink-2 text-chalk hover:border-chalk",
  lime: "bg-lime text-board hover:brightness-95 on-lime",
  ghost: "text-muted hover:text-chalk hover:bg-surface-2",
  danger: "border border-alert text-alert-text hover:bg-alert hover:text-white",
};
const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-small font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

export function Button({ tone = "primary", className, ...p }: ComponentProps<"button"> & { tone?: Tone }) {
  return <button className={cx(btnBase, toneCls[tone], className)} {...p} />;
}

export function ButtonLink({ tone = "primary", className, ...p }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={cx(btnBase, toneCls[tone], className)} {...p} />;
}

export function PageHeader({
  title,
  lede,
  actions,
  back,
}: {
  title: string;
  lede?: ReactNode;
  actions?: ReactNode;
  /** Ссылка «назад» над заголовком: { href, label }. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-small text-muted transition-colors hover:text-chalk">
            <span aria-hidden>←</span> {back.label}
          </Link>
        ) : null}
        <h1 className="u-display text-h2 [overflow-wrap:anywhere]">{title}</h1>
        {lede ? <p className="mt-3 max-w-2xl text-body text-muted">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** Ячейка: прямоугольник с линейкой. Вместо карточек. */
export function Panel({
  title,
  children,
  className,
  aside,
  flush,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  aside?: ReactNode;
  /** Без внутренних полей: таблица или список встают вплотную к рамке (без двойной линейки). */
  flush?: boolean;
}) {
  return (
    <section className={cx("border border-rule bg-ink-2", flush && "[&_.rtable]:border-0", className)}>
      {title ? (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-rule px-4 py-2.5 sm:px-5">
          <h2 className="u-label text-muted">{title}</h2>
          {aside}
        </div>
      ) : null}
      {/* Таблица — единственное содержимое панели: встаёт вплотную, без второй рамки */}
      <div className={flush ? undefined : "p-4 has-[>.rtable:only-child]:p-0 sm:p-5 [&>.rtable:only-child]:border-0"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="border border-rule bg-ink-2 p-4 sm:p-5">
      <div className="u-label text-muted">{label}</div>
      <div className="tnum mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">{value}</div>
      {hint ? <div className="mt-2 text-micro text-muted">{hint}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = "line" }: { children: ReactNode; tone?: "line" | "blue" | "lime" | "alert" }) {
  const t = {
    line: "border border-rule-strong text-muted",
    blue: "bg-blue text-white",
    lime: "bg-lime text-board",
    alert: "bg-alert text-white",
  }[tone];
  return <span className={cx("u-label inline-flex items-center px-2 py-1.5", t)}>{children}</span>;
}

/** Подпись поля — обычным регистром, 14px: капс оставлен для заголовков панелей. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-small font-medium text-chalk">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && !error ? <span className="mt-1.5 block text-micro text-muted">{hint}</span> : null}
      {error ? <span className="mt-1.5 block text-micro text-alert-text" role="alert">{error}</span> : null}
    </label>
  );
}

/* Поле — залитая ячейка с рамкой ≥3:1. Плейсхолдер курсивом и приглушён,
   чтобы пример не выглядел как уже введённое значение. */
const inputCls =
  "w-full min-h-11 border border-rule-strong bg-ink-2 px-3 py-2.5 text-body text-chalk placeholder:text-muted placeholder:italic transition-colors duration-150 hover:border-chalk focus:border-focus focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 aria-[invalid=true]:border-alert disabled:opacity-50";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cx(inputCls, className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cx(inputCls, "min-h-32", className)} {...p} />;
}
/** Свой шеврон вместо системного; min-w держит селект от сжатия в одну стрелку. */
export function Select({ className, ...p }: ComponentProps<"select">) {
  return (
    <span className="relative block min-w-24">
      <select className={cx(inputCls, "appearance-none pr-9", className)} {...p} />
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 size-3 -translate-y-1/2 text-muted">
        <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

/** Пустое состояние: что это → почему пусто → кнопка следующего шага. */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-rule-strong bg-ink-2 px-5 py-10 text-center sm:px-6 sm:py-12">
      <p className="font-[family-name:var(--font-display)] text-h4 font-bold">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-md text-small text-muted">{children}</p> : null}
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}

const plain = (n: ReactNode): string =>
  typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(plain).join("") : "";

/** Проставляет каждой ячейке data-label из шапки — на узком экране строка становится карточкой. */
function labelCells(rows: ReactNode, labels: string[]): ReactNode {
  return Children.map(rows, (row) => {
    if (!isValidElement<{ children?: ReactNode }>(row) || row.type !== "tr") return row;
    let i = 0;
    const cells = Children.map(row.props.children, (cell) => {
      if (!isValidElement(cell) || cell.type !== "td") return cell;
      const label = labels[i++] ?? "";
      return cloneElement(cell as ReactElement<{ "data-label"?: string }>, { "data-label": label });
    });
    return cloneElement(row, {}, cells);
  });
}

/**
 * Таблица с волосяными линейками. До 640px — стопка строк-карточек
 * с подписями колонок (без горизонтальной прокрутки).
 */
export function Table({ head, children, stack = true }: { head: ReactNode[]; children: ReactNode; stack?: boolean }) {
  const labels = head.map(plain);
  return (
    <div className={cx("border border-rule bg-ink-2", stack ? "rtable sm:overflow-x-auto" : "scroll-x-hint overflow-x-auto")}>
      <table className="w-full border-collapse text-small">
        <thead>
          <tr className="border-b border-rule bg-surface-2 text-left">
            {head.map((h, i) => (
              <th key={i} scope="col" className="u-label whitespace-nowrap px-4 py-3 font-medium text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-rule [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3">
          {stack ? labelCells(children, labels) : children}
        </tbody>
      </table>
    </div>
  );
}

/** Вкладки-ссылки внутри страницы (группа: ученики / уроки / задания / настройки). */
export function TabLinks({ items, active, label }: { items: { id: string; href: string; label: string; count?: number }[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="scroll-x-hint -mx-4 overflow-x-auto border-b border-rule px-4 [--hint:var(--color-ink)] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max">
        {items.map((t) => (
          <li key={t.id}>
            <Link
              href={t.href}
              scroll={false}
              aria-current={active === t.id ? "page" : undefined}
              className="flex min-h-12 items-center gap-2 px-4 text-small text-muted transition-colors duration-150 hover:text-chalk aria-[current=page]:font-medium aria-[current=page]:text-chalk aria-[current=page]:shadow-[inset_0_-3px_0_var(--color-blue)]"
            >
              {t.label}
              {t.count != null ? <span className="tnum text-micro text-muted">{t.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Плашка-уведомление над формой: успех/ошибка/инфо. */
export function Notice({ tone = "info", children }: { tone?: "info" | "success" | "error"; children: ReactNode }) {
  const t = {
    info: "border-rule-strong text-muted",
    success: "border-success-text text-chalk",
    error: "border-alert text-chalk",
  }[tone];
  return (
    <div className={cx("border-l-[3px] bg-surface-2 px-4 py-3 text-small", t)} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

export { cx };

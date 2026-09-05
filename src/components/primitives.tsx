import type { ReactNode } from "react";

/* Регистрационные метки по углам — фурнитура печатной полосы. */
export function RegMarks({ hide = false }: { hide?: boolean }) {
  if (hide) return null;
  return (
    <>
      <span className="reg-mark -left-[5px] -top-[5px]" aria-hidden />
      <span className="reg-mark -right-[5px] -top-[5px]" aria-hidden />
      <span className="reg-mark -bottom-[5px] -left-[5px]" aria-hidden />
      <span className="reg-mark -bottom-[5px] -right-[5px]" aria-hidden />
    </>
  );
}

/**
 * Секция = строка расписания: слева рейка с позицией, справа содержание.
 * Идентификатор секции живёт в рейке, а не «надзаголовком» над h2.
 */
export function Row({
  id,
  marker,
  children,
  tone = "ink",
  className = "",
}: {
  id?: string;
  marker: string;
  children: ReactNode;
  tone?: "ink" | "ink2" | "paper" | "blue";
  className?: string;
}) {
  const tones = {
    ink: "bg-ink text-chalk",
    ink2: "bg-ink-2 text-chalk",
    paper: "bg-paper text-ink",
    blue: "bg-blue text-chalk",
  } as const;
  const ruleTone = tone === "paper" ? "border-rule-paper" : "border-rule";

  return (
    <section id={id} className={`${tones[tone]} border-t ${ruleTone} ${className}`}>
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div
          className={`u-label hidden select-none border-r ${ruleTone} py-10 pr-4 text-right md:block ${
            tone === "paper" ? "text-muted-paper" : tone === "blue" ? "text-muted-blue" : "text-muted"
          }`}
        >
          <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">{marker}</span>
        </div>
        <div className="px-5 py-14 sm:px-8 md:py-20 lg:px-14">{children}</div>
      </div>
    </section>
  );
}

/* Заголовок секции. Никаких надзаголовков — h2 несёт себя сам. */
export function H2({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`u-display text-[clamp(2rem,5.2vw,3.75rem)] ${className}`}>{children}</h2>
  );
}

type ButtonTone = "primary" | "outline" | "lime" | "onPaper";

const buttonBase =
  "inline-flex items-center justify-center gap-3 px-6 py-4 u-label transition-colors duration-150 ease-[var(--ease-out)] select-none";

const buttonTones: Record<ButtonTone, string> = {
  primary: "bg-blue text-chalk hover:bg-[#3350ff] active:bg-blue-deep",
  outline: "border border-rule-strong text-chalk hover:border-chalk hover:bg-[#161a26] active:bg-ink-2",
  lime: "bg-lime text-ink hover:bg-[#e4ff6b] active:bg-[#c4eb1f]",
  onPaper: "border border-ink text-ink hover:bg-ink hover:text-paper active:bg-[#20242e]",
};

export function Cta({
  children,
  tone = "primary",
  href,
  onClick,
  type = "button",
  className = "",
  disabled,
}: {
  children: ReactNode;
  tone?: ButtonTone;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  className?: string;
  disabled?: boolean;
}) {
  const cls = `${buttonBase} ${buttonTones[tone]} ${
    disabled ? "pointer-events-none opacity-45" : ""
  } ${className}`;
  if (href) {
    return (
      <a href={href} className={cls} onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/* Стрелка — единственная иконка сайта, нарисованная, одной толщины. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
      className={className}
    >
      <path d="M2 8h11M9 4l4 4-4 4" />
    </svg>
  );
}

export function Plus({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M2 8h12" />
      <path
        d="M8 2v12"
        className="origin-center transition-transform duration-200 ease-[var(--ease-out)]"
        style={{ transform: open ? "scaleY(0)" : "scaleY(1)" }}
      />
    </svg>
  );
}

/* Список-строки расписания: каждая строка отделена волосяной линейкой. */
export function RuledList({
  items,
  tone = "ink",
  className = "",
}: {
  items: ReactNode[];
  tone?: "ink" | "paper" | "blue";
  className?: string;
}) {
  const rule = tone === "paper" ? "border-rule-paper" : tone === "blue" ? "border-white/25" : "border-rule";
  return (
    <ul className={`border-t ${rule} ${className}`}>
      {items.map((item, i) => (
        <li key={i} className={`border-b ${rule} py-3.5 text-[0.95rem] leading-relaxed`}>
          {item}
        </li>
      ))}
    </ul>
  );
}

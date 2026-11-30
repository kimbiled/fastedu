/**
 * Каркас публичных страниц платформы на корневом домене (вход, регистрация,
 * «Для школ»): та же доска «Расписание», что и лендинг — шапка с волосяными
 * разделителями, строка-секция с рейкой, бумажная секция для формы.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { SCHOOL_BRAND, TRADEMARK_NOTE } from "@/config/platform";

const DOORS = [
  { href: "/mock", label: "Пробные экзамены" },
  { href: "/schools", label: "Для школ" },
];

export function PublicHeader({ brand = SCHOOL_BRAND, brandHref = "/" }: { brand?: string; brandHref?: string }) {
  return (
    <header className="sticky top-0 z-[80] border-b border-rule bg-ink/95">
      <div className="mx-auto flex w-full max-w-[1440px] items-stretch justify-between">
        <Link href={brandHref} className="u-label flex items-center gap-3 px-5 py-5 text-chalk sm:px-8 lg:px-14">
          <span aria-hidden className="block h-3 w-3 shrink-0 bg-blue" />
          {brand}
        </Link>
        <nav aria-label="Разделы" className="flex items-stretch">
          {DOORS.map((d) => (
            <Link
              key={d.href}
              href={d.href}
              className="u-label hidden items-center border-l border-rule px-5 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk sm:flex"
            >
              {d.label}
            </Link>
          ))}
          <Link
            href="/login"
            className="u-label flex items-center border-l border-rule px-5 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk"
          >
            Войти
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** Бумажная секция формы: рейка с названием, слева заголовок и пояснение, справа форма. */
export function AuthSection({
  marker,
  title,
  lede,
  aside,
  children,
  wide,
}: {
  marker: string;
  title: ReactNode;
  lede?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className="on-paper border-b border-rule-paper bg-paper text-ink">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-rule-paper py-10 pr-4 text-right text-muted-paper md:block">
          <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">{marker}</span>
        </div>
        <div className="px-5 py-12 sm:px-8 md:py-20 lg:px-14">
          <div
            className={`grid grid-cols-1 gap-x-16 gap-y-10 ${
              wide ? "" : "lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]"
            }`}
          >
            <div>
              <h1 className="u-display text-[clamp(1.9rem,4vw,2.75rem)]">{title}</h1>
              {lede ? <p className="u-body mt-5 text-muted-paper">{lede}</p> : null}
              {aside}
            </div>
            <div className="min-w-0">{children}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Список-пояснение слева от формы: синие квадраты, волосяные строки. */
export function AsideList({ items }: { items: string[] }) {
  return (
    <ul className="mt-8 border-t border-rule-paper">
      {items.map((x) => (
        <li key={x} className="flex items-baseline gap-3 border-b border-rule-paper py-3 text-small">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] bg-blue" />
          {x}
        </li>
      ))}
    </ul>
  );
}

export function PublicFooter({ trademark = true }: { trademark?: boolean }) {
  return (
    <footer className="border-t border-rule bg-ink">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-5 py-8 text-micro text-muted sm:px-8 lg:flex-row lg:items-start lg:justify-between lg:px-14">
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/" className="link-rule">
            {SCHOOL_BRAND}
          </Link>
          <Link href="/mock" className="link-rule">
            Пробные экзамены
          </Link>
          <Link href="/schools" className="link-rule">
            Для школ
          </Link>
        </p>
        {trademark ? <p className="max-w-[72ch]">{TRADEMARK_NOTE}</p> : null}
      </div>
    </footer>
  );
}

/** Страница-обёртка: шапка, содержание, подвал. */
export function PublicPage({ children, brand, brandHref }: { children: ReactNode; brand?: string; brandHref?: string }) {
  return (
    <>
      <PublicHeader brand={brand} brandHref={brandHref} />
      <main>{children}</main>
      <PublicFooter />
    </>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavItem } from "./AppShell";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

function isActive(path: string, href: string) {
  const clean = path.replace(/^\/s\/[^/]+/, "") || "/";
  return href === "/" ? clean === "/" : clean === href || clean.startsWith(`${href}/`);
}

/**
 * Нижняя панель вкладок на телефоне: до пяти пунктов, остальное — в «Ещё».
 * Подписи видны целиком, ничего не обрезано и не прячется за край.
 */
export function MobileNav({ items }: { items: NavItem[] }) {
  const path = usePathname() ?? "/";
  // «Ещё» открыто для конкретного адреса: после перехода панель закрыта сама
  const [moreAt, setMoreAt] = useState<string | null>(null);
  const more = moreAt === path;
  const setMore = (v: boolean | ((x: boolean) => boolean)) =>
    setMoreAt((typeof v === "function" ? v(more) : v) ? path : null);
  const main = items.length > 5 ? items.slice(0, 4) : items;
  const rest = items.length > 5 ? items.slice(4) : [];
  const restActive = rest.some((n) => isActive(path, n.href));

  useEffect(() => {
    if (!more) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMoreAt(null);
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [more]);

  const cell =
    "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-center text-[12px] leading-tight transition-colors duration-150";

  return (
    <>
      {more ? (
        <div className="fixed inset-0 z-[60] bg-[rgb(10_12_17/0.4)] lg:hidden" onClick={() => setMore(false)} aria-hidden />
      ) : null}
      <nav
        aria-label="Разделы"
        className="fixed inset-x-0 bottom-0 z-[65] border-t border-rule-strong bg-ink-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {more ? (
          <ul id="nav-more" className="border-b border-rule">
            {rest.map((n) => (
              <li key={n.href} className="border-b border-rule last:border-0">
                <Link
                  href={n.href}
                  aria-current={isActive(path, n.href) ? "page" : undefined}
                  data-tour={`nav-${n.href.slice(1) || "home"}`}
                  className="flex min-h-12 items-center justify-between px-5 text-small aria-[current=page]:font-medium aria-[current=page]:shadow-[inset_3px_0_0_var(--color-blue)]"
                >
                  {n.label}
                  {n.count ? <Count n={n.count} /> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="flex">
          {main.map((n) => {
            const on = isActive(path, n.href);
            return (
              <li key={n.href} className="flex flex-1">
                <Link
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  data-tour={`nav-${n.href.slice(1) || "home"}`}
                  className={cx(cell, on ? "font-medium text-chalk" : "text-muted")}
                >
                  <span aria-hidden className={cx("absolute inset-x-2 top-0 h-[3px]", on ? "bg-blue" : "bg-transparent")} />
                  <span>{n.short ?? n.label}</span>
                  {n.count ? <Count n={n.count} /> : null}
                </Link>
              </li>
            );
          })}
          {rest.length ? (
            <li className="flex flex-1">
              <button
                type="button"
                data-tour="nav-more"
                aria-expanded={more}
                aria-controls="nav-more"
                onClick={() => setMore((x) => !x)}
                className={cx(cell, more || restActive ? "font-medium text-chalk" : "text-muted")}
              >
                <span aria-hidden className={cx("absolute inset-x-2 top-0 h-[3px]", restActive ? "bg-blue" : "bg-transparent")} />
                <span>{more ? "Закрыть" : "Ещё"}</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
    </>
  );
}

export function Count({ n }: { n: number }) {
  return (
    <span className="tnum inline-flex min-w-5 items-center justify-center bg-blue px-1 text-[11px] font-bold leading-[18px] text-chalk">
      {n > 99 ? "99+" : n}
    </span>
  );
}

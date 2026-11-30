"use client";

import { useEffect, useState } from "react";
import { brand, doors, nav } from "@/content/site";
import { Cta } from "./primitives";

export function Header() {
  const [open, setOpen] = useState(false);
  const [lifted, setLifted] = useState(false);

  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-[80] border-b bg-ink/95 transition-colors duration-200 ${
        lifted ? "border-rule-strong" : "border-rule"
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-stretch justify-between">
        <a
          href="#top"
          className="u-label flex items-center gap-3 px-5 py-5 text-chalk sm:px-8 lg:px-14"
        >
          <span aria-hidden className="block h-3 w-3 shrink-0 bg-blue" />
          {brand.name}
        </a>

        <nav aria-label="Основная навигация" className="hidden items-stretch lg:flex">
          {nav.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="u-label flex items-center border-l border-rule px-5 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk"
            >
              {item.label}
            </a>
          ))}
          {/* Шапка ограничена 1440px и уже плотная: на десктопе помещается только «Войти»
              (с 1440px). Остальные двери — в мобильном меню, в подвале и в полосе на главной. */}
          <a
            href="/login"
            className="u-label hidden items-center border-l border-rule px-4 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk min-[1440px]:flex"
          >
            Войти
          </a>
          <Cta href="#lead" tone="primary" className="border-l border-rule px-7">
            Записаться
          </Cta>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="u-label flex items-center gap-3 border-l border-rule px-5 text-chalk lg:hidden"
        >
          {open ? "Закрыть" : "Меню"}
          <span aria-hidden className="grid h-3 w-4 grid-rows-3 items-center">
            <span className="h-px w-full bg-current transition-transform duration-200 ease-[var(--ease-out)]" style={{ transform: open ? "translateY(5px) rotate(45deg)" : "none" }} />
            <span className="h-px w-full bg-current transition-opacity duration-150" style={{ opacity: open ? 0 : 1 }} />
            <span className="h-px w-full bg-current transition-transform duration-200 ease-[var(--ease-out)]" style={{ transform: open ? "translateY(-5px) rotate(-45deg)" : "none" }} />
          </span>
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-rule bg-ink lg:hidden">
          {nav.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setOpen(false)}
              className="u-label flex items-center justify-between border-b border-rule px-5 py-5 text-chalk sm:px-8"
            >
              {item.label}
              <span aria-hidden className="text-muted">→</span>
            </a>
          ))}
          {doors.map((d) => (
            <a
              key={d.href}
              href={d.href}
              className="u-label flex items-center justify-between border-b border-rule bg-ink-2 px-5 py-5 text-chalk sm:px-8"
            >
              {d.label}
              <span aria-hidden className="text-muted">→</span>
            </a>
          ))}
          <div className="p-5 sm:p-8">
            <Cta href="#lead" onClick={() => setOpen(false)} tone="primary" className="w-full">
              Пройти диагностику
            </Cta>
          </div>
        </div>
      )}
    </header>
  );
}

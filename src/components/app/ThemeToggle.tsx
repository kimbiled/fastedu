"use client";
import { useEffect, useState, useTransition } from "react";
import { setThemeAction } from "./theme-actions";

type Theme = "paper" | "board";
/** Cookie сразу в браузере: следующий переход отрисуется в новой теме, даже если action ещё в пути. */
function writeCookie(t: Theme) {
  document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`;
}

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * Переключатель «Бумага / Доска». Меняет data-theme на обёртке сразу,
 * затем сохраняет выбор на сервере (cookie + pref:theme).
 */
export function ThemeToggle({ initial, className, compact }: { initial: Theme; className?: string; compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>(initial);
  const [, start] = useTransition();

  // Несколько переключателей на странице (шапка и меню) держим в согласии
  useEffect(() => {
    const h = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener("fe-theme", h);
    return () => window.removeEventListener("fe-theme", h);
  }, []);

  function pick(t: Theme) {
    if (t === theme) return;
    setTheme(t);
    document.querySelectorAll("[data-theme]").forEach((el) => el.setAttribute("data-theme", t));
    writeCookie(t);
    window.dispatchEvent(new CustomEvent<Theme>("fe-theme", { detail: t }));
    start(() => void setThemeAction(t));
  }

  return (
    <div role="radiogroup" aria-label="Тема оформления" className={cx("inline-flex border border-rule-strong", className)}>
      {(
        [
          ["paper", "Бумага"],
          ["board", "Доска"],
        ] as const
      ).map(([t, label]) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={() => pick(t)}
          className={cx(
            "inline-flex min-h-9 items-center gap-2 px-3 text-micro font-medium transition-colors duration-150",
            theme === t ? "bg-chalk text-ink" : "text-muted hover:text-chalk",
          )}
        >
          <span
            aria-hidden
            className={cx("size-2.5 border", t === "paper" ? "border-[#7a7f8c] bg-[#f4f4f1]" : "border-[#626a8a] bg-[#0a0c11]")}
          />
          {compact ? <span className="sr-only sm:not-sr-only">{label}</span> : label}
        </button>
      ))}
    </div>
  );
}

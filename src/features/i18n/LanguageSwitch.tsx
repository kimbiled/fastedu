"use client";
import { useState, useTransition } from "react";
import type { Lang } from "@/lib/db/schema";
import { setLangAction } from "./actions";
import { LANG_NAME, LANGS, dict } from "./dict";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * Переключатель «Русский / Қазақша» — язык AI-разборов, PDF-отчётов и объяснений
 * к заданиям (pref:lang). Интерфейс кабинета остаётся русским.
 *
 * Куда ставить: меню профиля (ProfileMenu extra) и страница настроек.
 * `withLabel` — подпись и пояснение над кнопками (для меню профиля и настроек).
 */
export function LanguageSwitch({ initial, withLabel = true, className }: { initial: Lang; withLabel?: boolean; className?: string }) {
  const [lang, setLang] = useState<Lang>(initial);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const d = dict(lang);

  function pick(next: Lang) {
    if (next === lang || pending) return;
    const prev = lang;
    setLang(next);
    setFailed(false);
    start(async () => {
      const r = await setLangAction(next);
      if (!r.ok) {
        setLang(prev);
        setFailed(true);
      }
    });
  }

  return (
    <div className={className}>
      {withLabel ? (
        <div className="mb-2">
          <div className="text-micro text-muted">{d.switcher.label}</div>
        </div>
      ) : null}
      <div role="radiogroup" aria-label={d.switcher.label} aria-busy={pending} className="inline-flex border border-rule-strong">
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            lang={l}
            aria-checked={lang === l}
            onClick={() => pick(l)}
            className={cx(
              "inline-flex min-h-9 items-center px-3 text-micro font-medium transition-colors duration-150",
              lang === l ? "bg-chalk text-ink" : "text-muted hover:text-chalk",
            )}
          >
            {LANG_NAME[l]}
          </button>
        ))}
      </div>
      {withLabel ? <p className="mt-2 text-micro text-muted">{d.switcher.hint}</p> : null}
      {failed ? (
        <p role="alert" className="mt-2 text-micro text-alert-text">
          Не удалось сохранить. Попробуйте ещё раз.
        </p>
      ) : null}
    </div>
  );
}

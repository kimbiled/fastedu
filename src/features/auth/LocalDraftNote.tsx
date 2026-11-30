"use client";

const fmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** «Вернули введённое 25 нояб., 14:32 · Очистить» — над формой регистрации. */
export function LocalDraftNote({ at, onReset }: { at: string | null; onReset: () => void }) {
  if (!at) return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-blue pl-4 text-small text-muted-paper">
      <span>
        Вернули введённое <span className="tnum">{fmt.format(new Date(at))}</span>. Пароль и код не сохраняются.
      </span>
      <button type="button" onClick={onReset} className="text-ink underline decoration-blue underline-offset-4">
        Очистить
      </button>
    </p>
  );
}

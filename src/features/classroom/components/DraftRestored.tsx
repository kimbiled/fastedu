"use client";

const fmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Плашка над полем: «Восстановлен черновик от 25 нояб., 14:32 · Начать заново». */
export function DraftRestored({ at, onReset, resetLabel = "Начать заново" }: { at: string | null; onReset: () => void; resetLabel?: string }) {
  if (!at) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-blue bg-ink-2 px-4 py-2.5 text-small">
      <span>
        Восстановлен черновик от <span className="tnum">{fmt.format(new Date(at))}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          if (window.confirm("Удалить черновик и начать заново?")) onReset();
        }}
        className="text-muted underline decoration-rule-strong underline-offset-4 hover:text-chalk"
      >
        {resetLabel}
      </button>
    </div>
  );
}

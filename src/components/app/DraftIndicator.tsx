"use client";
import type { DraftStatus } from "./useDraft";

const fmt = (iso: string) =>
  new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

/** «Черновик сохранён · 14:32» рядом с формой. aria-live — экранный диктор узнаёт о сохранении. */
export function DraftIndicator({ status, savedAt }: { status: DraftStatus; savedAt: string | null }) {
  const text =
    status === "saving" || status === "dirty"
      ? "Сохраняю черновик…"
      : status === "error"
        ? "Не удалось сохранить на сервер — черновик есть в этом браузере"
        : status === "saved" && savedAt
          ? `Черновик сохранён · ${fmt(savedAt)}`
          : "";
  return (
    <span aria-live="polite" className="text-micro text-muted">
      {text}
    </span>
  );
}

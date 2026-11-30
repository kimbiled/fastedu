"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Notice } from "@/components/app/ui";
import type { TgFormState } from "../actions";

function Submit({ children, pending, tone = "primary", className }: { children: string; pending: string; tone?: "primary" | "secondary" | "ghost" | "danger"; className?: string }) {
  const s = useFormStatus();
  return (
    <Button type="submit" tone={tone} disabled={s.pending} className={className}>
      {s.pending ? pending : children}
    </Button>
  );
}

const time = (iso: string) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Almaty", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Кнопка «Получить код» → код, ссылка на бота и команда /start <код>. */
export function LinkCodeForm({ create, botUsername, relink }: { create: (prev: TgFormState) => Promise<TgFormState>; botUsername: string | null; relink?: boolean }) {
  const [state, action] = useActionState(create, null);
  const [copied, setCopied] = useState(false);
  const code = state?.code;

  return (
    <div className="space-y-4">
      {code ? (
        <div className="space-y-4">
          <div className="border border-rule-strong">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-2.5">
              <span className="u-label text-muted">Код привязки</span>
              <span className="text-micro text-muted">действует до {time(state.expiresAt!)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
              <code className="tnum font-[family-name:var(--font-display)] text-h3 font-bold tracking-[0.12em] text-chalk">{code}</code>
              <Button
                type="button"
                tone="ghost"
                className="min-h-9 px-3"
                onClick={() => {
                  navigator.clipboard?.writeText(`/start ${code}`).then(() => setCopied(true), () => setCopied(false));
                }}
              >
                {copied ? "Скопировано" : "Копировать /start"}
              </Button>
            </div>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-small text-muted marker:text-muted">
            {botUsername ? (
              <li>
                Откройте бота{" "}
                <a href={`https://t.me/${botUsername}?start=${code}`} target="_blank" rel="noreferrer" className="link-rule text-chalk">
                  @{botUsername}
                </a>{" "}
                и нажмите «Старт» — код подставится сам.
              </li>
            ) : (
              <li>Откройте бота школы в Telegram.</li>
            )}
            <li>
              Или отправьте боту сообщение <code className="text-chalk">/start {code}</code>.
            </li>
            <li>Бот ответит и пришлёт первый вопрос.</li>
          </ol>
          {botUsername ? (
            <a
              href={`https://t.me/${botUsername}?start=${code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 bg-blue px-5 text-small font-medium text-white transition-colors duration-150 hover:bg-blue-deep"
            >
              Открыть Telegram
            </a>
          ) : null}
        </div>
      ) : null}
      <form action={action}>
        <Submit tone={code || relink ? "secondary" : "primary"} pending="Создаём код…">
          {code ? "Новый код" : relink ? "Подключить другой чат" : "Подключить Telegram"}
        </Submit>
      </form>
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
    </div>
  );
}

/** Галочка согласия на AI-проверку голоса. */
export function AiConsentForm({ grant, text }: { grant: (prev: TgFormState, fd: FormData) => Promise<TgFormState>; text: string }) {
  const [state, action] = useActionState(grant, null);
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-start gap-3">
        <input type="checkbox" name="consentAi" className="mt-1 size-5 shrink-0 accent-[var(--color-blue)]" />
        <span className="text-small text-chalk">{text}</span>
      </label>
      <Submit tone="secondary" pending="Сохраняем…">
        Дать согласие
      </Submit>
      {state?.error ? <Notice tone="error">{state.error}</Notice> : state?.message ? <Notice tone="success">{state.message}</Notice> : null}
    </form>
  );
}

/** Простая кнопка с серверным действием без состояния (вкл/выкл вопроса дня, отвязать). */
export function PlainAction({ action, label, pending, tone = "secondary", confirm }: { action: () => Promise<void>; label: string; pending: string; tone?: "secondary" | "ghost" | "danger"; confirm?: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <Submit tone={tone} pending={pending} className={tone === "ghost" ? "min-h-9 px-3" : undefined}>
        {label}
      </Submit>
    </form>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Field, Input, Notice, Select } from "@/components/app/ui";
import type { DigestFormState } from "../actions";

type Action = (prev: DigestFormState, fd: FormData) => Promise<DigestFormState>;

function Submit({ children, pending, tone = "primary" }: { children: string; pending: string; tone?: "primary" | "secondary" }) {
  const s = useFormStatus();
  return (
    <Button type="submit" tone={tone} disabled={s.pending}>
      {s.pending ? pending : children}
    </Button>
  );
}

function Result({ state }: { state: DigestFormState }) {
  if (!state) return null;
  if (state.error) return <Notice tone="error">{state.error}</Notice>;
  if (state.message) return <Notice tone="success">{state.message}</Notice>;
  return null;
}

export function DigestSettingsForm({
  save,
  defaults,
  consentText,
}: {
  save: Action;
  defaults: { enabled: boolean; phone: string; lang: "ru" | "kk"; optedInLabel: string | null };
  consentText: string;
}) {
  const [state, action, pending] = useActionState(save, null);
  const [enabled, setEnabled] = useState(defaults.enabled);
  const needsConsent = enabled && !defaults.enabled;
  const fe = state?.fieldErrors ?? {};

  return (
    // onSubmit вместо action={…}: React сбрасывает форму после action, и при ошибке
    // (нет согласия, неверный номер) введённое пропадало бы.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-5"
    >
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="enabled"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[var(--color-blue)]"
        />
        <span>
          <span className="text-body font-medium text-chalk">Присылать итоги недели в WhatsApp</span>
          <span className="mt-1 block text-small text-muted">
            По воскресеньям вечером: посещаемость, домашка, новые оценки и следующий урок. Если за неделю ничего не было — сообщения не будет.
          </span>
          {defaults.optedInLabel ? <span className="mt-1 block text-micro text-muted">{defaults.optedInLabel}</span> : null}
        </span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Номер WhatsApp" hint="Обычно — ваш номер для входа" error={fe.phone}>
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+7 701 123 45 67"
            defaultValue={defaults.phone}
            aria-invalid={Boolean(fe.phone)}
            disabled={!enabled}
            className="tnum"
          />
        </Field>
        <Field label="Язык сообщений">
          <Select name="lang" defaultValue={defaults.lang}>
            <option value="ru">Русский</option>
            <option value="kk">Қазақша</option>
          </Select>
        </Field>
      </div>

      {needsConsent ? (
        <label className="flex items-start gap-3 border-l-[3px] border-rule-strong bg-surface-2 px-4 py-3">
          <input type="checkbox" name="consent" aria-invalid={Boolean(fe.consent)} className="mt-1 size-5 shrink-0 accent-[var(--color-blue)]" />
          <span className="text-small text-chalk">
            {consentText}
            {fe.consent ? (
              <span className="mt-1.5 block text-micro text-alert-text" role="alert">
                {fe.consent}
              </span>
            ) : null}
          </span>
        </label>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить"}
      </Button>
      <Result state={state} />
    </form>
  );
}

/** Разработка: «Отправить тест в консоль». */
export function DigestTestButton({ send }: { send: (prev: DigestFormState) => Promise<DigestFormState> }) {
  const [state, action] = useActionState(send, null);
  return (
    <form action={action} className="space-y-3">
      <Submit tone="secondary" pending="Отправляем…">
        Отправить тест в консоль
      </Submit>
      <Result state={state} />
    </form>
  );
}

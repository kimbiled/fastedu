"use client";

import { useActionState, useState } from "react";
import { Field, Input } from "@/components/app/ui";
import type { FormState } from "../actions";
import { StateNotice, SubmitButton } from "./forms";

const HEX = /^#[0-9a-fA-F]{6}$/;

export function SettingsForm({
  action,
  defaults,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: { name: string; city: string; brandColor: string; logoUrl: string };
}) {
  const [state, formAction] = useActionState(action, null);
  const [name, setName] = useState(defaults.name);
  const [color, setColor] = useState(defaults.brandColor);
  const valid = HEX.test(color);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Название школы">
          <Input name="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Город">
          <Input name="city" maxLength={60} defaultValue={defaults.city} />
        </Field>
        <Field label="Цвет бренда" hint="Hex, например #2440ff" error={valid ? undefined : "Нужен цвет в формате #rrggbb"}>
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Выбрать цвет"
              value={valid ? color : "#2440ff"}
              onChange={(e) => setColor(e.target.value)}
              className="h-auto w-12 shrink-0 cursor-pointer border border-rule-strong bg-ink p-1"
            />
            <Input name="brandColor" value={color} onChange={(e) => setColor(e.target.value.trim())} pattern="#[0-9a-fA-F]{6}" className="tnum" />
          </div>
        </Field>
        <Field label="Логотип" hint="Ссылка на картинку, https://">
          <Input name="logoUrl" type="url" placeholder="https://" defaultValue={defaults.logoUrl} />
        </Field>
      </div>

      <div>
        <span className="u-label text-muted">Так выглядит шапка кабинета</span>
        <div className="mt-2 flex items-stretch border border-rule">
          <span
            className="flex items-center px-5 py-4 font-[family-name:var(--font-display)] text-small font-bold uppercase tracking-[0.08em] text-chalk"
            style={{ backgroundColor: valid ? color : "#2440ff" }}
          >
            {name || "Школа"}
          </span>
          <span className="flex flex-1 items-center px-5 text-small text-muted">Обзор · Группы · Люди</span>
        </div>
      </div>

      <SubmitButton disabled={!valid} pendingLabel="Сохраняем…">
        Сохранить
      </SubmitButton>
      <StateNotice state={state} />
    </form>
  );
}

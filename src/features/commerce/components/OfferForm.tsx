"use client";

import { useActionState } from "react";
import { Field, Input, Notice, Select, Textarea } from "@/components/app/ui";
import { SubmitButton } from "@/features/classroom/components/forms";
import type { FormState } from "../actions";

type TestOpt = { id: string; title: string; exam: string; own: boolean };
type Initial = { title: string; description: string | null; priceKzt: number; includesExaminer: boolean };

/** Создание и правка предложения витрины. Тест выбирается только при создании. */
export function OfferForm({
  action,
  tests,
  initial,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  tests?: TestOpt[];
  initial?: Initial;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="grid gap-4">
      {tests ? (
        <Field label="Тест" hint="Общий банк платформы и тесты вашей школы">
          <Select name="testId" required defaultValue="">
            <option value="" disabled>
              Выберите тест
            </option>
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
                {t.own ? " · свой" : ""}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Field label="Название на витрине">
          <Input name="title" required maxLength={120} defaultValue={initial?.title} placeholder="Полный пробный с разбором" />
        </Field>
        <Field label="Цена, ₸" hint="Целое число тенге">
          <Input name="priceKzt" required inputMode="numeric" pattern="[0-9 ]*" defaultValue={initial?.priceKzt} placeholder="4990" className="tnum" />
        </Field>
      </div>
      <Field label="Описание" hint="Что входит и как проходит — без обещаний баллов">
        <Textarea name="description" maxLength={600} defaultValue={initial?.description ?? ""} className="min-h-24" />
      </Field>
      <label className="flex cursor-pointer items-start gap-3 text-small">
        <input
          type="checkbox"
          name="includesExaminer"
          defaultChecked={initial?.includesExaminer}
          className="mt-0.5 size-5 shrink-0 accent-[var(--color-blue)]"
        />
        <span>
          <span className="font-medium">С живым Speaking</span>
          <span className="block text-micro text-muted">15 минут по видео с преподавателем школы. Слоты открываются в разделе «Живой Speaking».</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Сохраняем…">{submitLabel}</SubmitButton>
      </div>
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.message ? <Notice tone="success">{state.message}</Notice> : null}
    </form>
  );
}

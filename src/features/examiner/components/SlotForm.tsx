"use client";

import { Field, Input, Select } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/features/classroom/components/forms";
import type { FormState } from "../actions";

/** Открыть 15-минутный слот. Время — по часам школы (UTC+5). Экзаменатора выбирает только админ. */
export function SlotForm({
  action,
  staff,
  meId,
  defaultUrl,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  staff?: { id: string; name: string }[];
  meId: string;
  defaultUrl?: string;
}) {
  return (
    <ActionForm action={action}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[14rem_minmax(0,1fr)_minmax(0,16rem)]">
        <Field label="Дата и время" hint="По Астане, UTC+5 · 15 минут">
          <Input type="datetime-local" name="startsAt" required step={300} />
        </Field>
        <Field label="Ссылка на видеовстречу" hint="Zoom, Google Meet, Teams — https://">
          <Input type="url" name="meetingUrl" required defaultValue={defaultUrl} placeholder="https://meet.google.com/…" />
        </Field>
        {staff ? (
          <Field label="Экзаменатор">
            <Select name="examinerId" defaultValue={meId}>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
      <SubmitButton pendingLabel="Открываем…">Открыть слот</SubmitButton>
    </ActionForm>
  );
}

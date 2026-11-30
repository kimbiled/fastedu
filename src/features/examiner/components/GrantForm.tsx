"use client";

import { Field, Input, Select } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/features/classroom/components/forms";
import type { FormState } from "../actions";

/** Школа выдаёт ученику право на одну 15-минутную сессию (без оплаты). */
export function GrantForm({ action, students }: { action: (prev: FormState, fd: FormData) => Promise<FormState>; students: { id: string; name: string }[] }) {
  return (
    <ActionForm action={action}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ученик">
          <Select name="studentId" required defaultValue="">
            <option value="" disabled>
              Выберите ученика
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Основание" hint="Необязательно: «пакет Intensive», «оплатил в школе»">
          <Input name="note" maxLength={160} />
        </Field>
      </div>
      <SubmitButton tone="secondary" pendingLabel="Выдаём…">
        Выдать одну сессию
      </SubmitButton>
    </ActionForm>
  );
}

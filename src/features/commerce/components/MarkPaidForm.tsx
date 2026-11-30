"use client";

import { useActionState } from "react";
import { Input } from "@/components/app/ui";
import { SubmitButton } from "@/features/classroom/components/forms";
import type { FormState } from "../actions";

/** Ручная отметка оплаты с обязательной заметкой-основанием. */
export function MarkPaidForm({ action }: { action: (prev: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, null);
  if (state?.ok) return <span className="text-micro text-success-text">{state.message}</span>;
  return (
    <form action={formAction} className="flex min-w-[14rem] flex-col gap-2">
      <div className="flex gap-2">
        <Input name="note" required minLength={3} maxLength={200} placeholder="Основание: наличные, чек №" aria-label="Основание оплаты" className="min-h-9 py-1.5 text-small" />
        <SubmitButton tone="secondary" className="min-h-9 shrink-0 px-3" pendingLabel="…">
          Оплачен
        </SubmitButton>
      </div>
      {state?.error ? <span role="alert" className="text-micro text-alert-text">{state.error}</span> : null}
    </form>
  );
}

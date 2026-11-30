"use client";

import { useActionState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, cx, Notice } from "@/components/app/ui";
import type { FormState } from "../actions";

type StateAction = (prev: FormState, fd: FormData) => Promise<FormState>;

export function StateNotice({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <Notice tone="error">{state.error}</Notice>;
  if (state.message) return <Notice tone="success">{state.message}</Notice>;
  return null;
}

/** Кнопка отправки, которая сама знает, что форма отправляется. */
export function SubmitButton({ children, pendingLabel, disabled, ...p }: ComponentProps<typeof Button> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" {...p} disabled={pending || disabled}>
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}

/** Форма с серверным действием и плашкой результата. Поля передаются детьми. */
export function ActionForm({ action, children, className }: { action: StateAction; children: ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={cx("space-y-4", className)}>
      {children}
      <StateNotice state={state} />
    </form>
  );
}

/** Одна кнопка без полей (создать уроки, запросить черновик) с результатом рядом. */
export function ActionButton({
  action,
  children,
  pendingLabel,
  tone = "secondary",
}: {
  action: (prev: FormState) => Promise<FormState>;
  children: ReactNode;
  pendingLabel?: string;
  tone?: ComponentProps<typeof Button>["tone"];
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <SubmitButton tone={tone} pendingLabel={pendingLabel}>
        {children}
      </SubmitButton>
      <StateNotice state={state} />
    </form>
  );
}

/** Опасное действие: спрашивает подтверждение перед отправкой. */
export function ConfirmForm({ action, confirm, children, tone = "ghost" }: { action: () => Promise<void>; confirm: string; children: ReactNode; tone?: ComponentProps<typeof Button>["tone"] }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
    >
      <SubmitButton tone={tone} className="min-h-9 px-3">
        {children}
      </SubmitButton>
    </form>
  );
}

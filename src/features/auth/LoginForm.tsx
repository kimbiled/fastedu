"use client";

import { loginRoot, loginSchool, type FormState } from "./actions";
import { CredentialsFields, useAuthForm } from "./fields";
import type { Method } from "./schemas";
import { FormNotice, SubmitButton } from "./ui";

type ServerAction = (s: FormState, fd: FormData) => Promise<FormState>;

/**
 * Форма входа. where = "root" — корневой домен (после входа /mock или ?next=),
 * "school" — поддомен школы (после входа "/", только для членов школы).
 * Для страницы приглашения передаётся свой action.
 */
export function LoginForm({
  where,
  action: customAction,
  next,
  initial = "phone",
  defaultEmail,
  defaultPhone,
  notice,
  footer,
  submitLabel = "Войти",
}: {
  where: "root" | "school" | "custom";
  action?: ServerAction;
  next?: string;
  initial?: Method;
  defaultEmail?: string;
  defaultPhone?: string;
  notice?: React.ReactNode;
  footer?: React.ReactNode;
  submitLabel?: string;
}) {
  const serverAction: ServerAction = customAction ?? (where === "school" ? loginSchool : loginRoot);
  const { state, pending, formRef, onSubmit } = useAuthForm(serverAction);

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-[36rem] grid-cols-1 gap-y-8">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {notice}
      <CredentialsFields
        purpose="login"
        errors={state.errors}
        initial={initial}
        defaultEmail={defaultEmail}
        defaultPhone={defaultPhone}
      />
      <FormNotice>{state.formError}</FormNotice>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <SubmitButton pending={pending} pendingLabel="Входим…">
          {submitLabel}
        </SubmitButton>
        {footer}
      </div>
    </form>
  );
}

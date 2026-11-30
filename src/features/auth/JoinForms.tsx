"use client";

import { useState, type ReactNode } from "react";
import { consentText } from "@/content/platform";
import type { FormState } from "./actions";
import { BirthDateField, ConsentFields, CredentialsFields, useAuthForm } from "./fields";
import { LoginForm } from "./LoginForm";
import { Chips, FormNotice, SubmitButton, TextField } from "./ui";

type ServerAction = (s: FormState, fd: FormData) => Promise<FormState>;

/** Не вошёл: «Я здесь впервые» (регистрация) или «У меня есть аккаунт» (вход). */
export function JoinGuest({
  student,
  signup,
  signin,
}: {
  student: boolean;
  signup: ServerAction;
  signin: ServerAction;
}) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  return (
    <div className="grid max-w-[42rem] grid-cols-1 gap-y-8">
      <Chips
        name="joinMode"
        legend="Есть ли у вас аккаунт"
        options={[
          { value: "new", label: "Я здесь впервые" },
          { value: "existing", label: "У меня есть аккаунт" },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === "new" ? (
        <JoinSignupForm student={student} action={signup} />
      ) : (
        <LoginForm where="custom" action={signin} submitLabel="Войти и продолжить" />
      )}
    </div>
  );
}

function JoinSignupForm({ student, action }: { student: boolean; action: ServerAction }) {
  const { state, pending, formRef, onSubmit } = useAuthForm(action);
  const [minor, setMinor] = useState(false);
  const errors = state.errors;
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-y-8">
      <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <TextField id="name" label="Имя и фамилия" required autoComplete="name" placeholder="Как вас знает школа" error={errors?.name} />
        {student ? <BirthDateField errors={errors} onMinorChange={setMinor} /> : null}
      </div>
      <CredentialsFields purpose="signup" errors={errors} />
      <ConsentFields
        errors={errors}
        ai={student}
        minor={student && (minor || !!errors?.parentPhone || !!errors?.consentParent)}
        pdText={student ? consentText.pd_processing : consentText.staff_pd}
      />
      <FormNotice>{state.formError}</FormNotice>
      <div>
        <SubmitButton pending={pending} pendingLabel="Создаём аккаунт…">
          Зарегистрироваться и войти
        </SubmitButton>
      </div>
    </form>
  );
}

/** Уже вошёл: одна кнопка, плюс недостающие согласия, если их нет. */
export function JoinAccept({
  action,
  gaps,
  who,
}: {
  action: ServerAction;
  gaps: { pd: boolean; ai: boolean; birthDate: boolean; parent: boolean };
  who: ReactNode;
}) {
  const { state, pending, formRef, onSubmit } = useAuthForm(action);
  const [minor, setMinor] = useState(gaps.parent);
  const errors = state.errors;
  const needsConsent = gaps.pd || gaps.ai || gaps.birthDate || gaps.parent;
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-[42rem] grid-cols-1 gap-y-8">
      {who}
      {gaps.birthDate ? (
        <div className="max-w-[20rem]">
          <BirthDateField errors={errors} onMinorChange={(m) => setMinor(m || gaps.parent)} />
        </div>
      ) : null}
      {needsConsent ? (
        <ConsentFields
          errors={errors}
          pd={gaps.pd}
          ai={gaps.ai}
          minor={minor || !!errors?.parentPhone || !!errors?.consentParent}
        />
      ) : null}
      <FormNotice>{state.formError}</FormNotice>
      <div>
        <SubmitButton pending={pending} pendingLabel="Подключаем…">
          Принять приглашение
        </SubmitButton>
      </div>
    </form>
  );
}

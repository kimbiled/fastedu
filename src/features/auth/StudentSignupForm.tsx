"use client";

import { useState } from "react";
import { clearLocalDraft, useLocalDraft } from "@/components/app/useLocalDraft";
import { studentSignup as copy } from "@/content/platform";
import { signupStudent } from "./actions";
import { BirthDateField, ConsentFields, CredentialsFields, useAuthForm } from "./fields";
import { LocalDraftNote } from "./LocalDraftNote";
import { Chips, FormFootLink, FormNotice, SubmitButton, TextField } from "./ui";

type Exam = (typeof copy.exams)[number];

/** Введённое сохраняется только в этом браузере и только эти поля — без пароля, кода и согласий. */
const DRAFT_KEY = "draft:signup:student";
const DRAFT_FIELDS = ["name", "birthDate", "method", "email", "phone", "exam", "targetScore"] as const;

const signupAndForget: typeof signupStudent = async (prev, fd) => {
  const res = await signupStudent(prev, fd);
  if (res.redirectTo) clearLocalDraft(DRAFT_KEY);
  return res;
};

export function StudentSignupForm({ next }: { next?: string }) {
  const { state, pending, formRef, onSubmit } = useAuthForm(signupAndForget);
  const localDraft = useLocalDraft(formRef, DRAFT_KEY, DRAFT_FIELDS);
  const [minor, setMinor] = useState(false);
  const [exam, setExam] = useState<Exam | "">("");

  const errors = state.errors;
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-[42rem] grid-cols-1 gap-y-8">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <LocalDraftNote at={localDraft.restoredAt} onReset={localDraft.reset} />
      <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        <TextField id="name" label="Имя" required autoComplete="name" placeholder="Как к вам обращаться" error={errors?.name} />
        <BirthDateField errors={errors} onMinorChange={setMinor} />
      </div>

      <CredentialsFields purpose="signup" errors={errors} />

      {/* Цель — только для интерфейса: в схеме пока нет колонок под неё, на сервере не сохраняется. */}
      <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
        <Chips
          name="exam"
          legend="Какой экзамен"
          options={copy.exams.map((x) => ({ value: x, label: x }))}
          value={exam}
          onChange={setExam}
        />
        <TextField
          id="targetScore"
          label="Желаемый балл"
          inputMode="decimal"
          placeholder={exam === "SAT" ? "Например, 1400" : "Например, 7.0"}
        />
      </div>

      <ConsentFields errors={errors} minor={minor || !!errors?.parentPhone || !!errors?.consentParent} />

      <FormNotice>{state.formError}</FormNotice>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <SubmitButton pending={pending} pendingLabel="Создаём аккаунт…">
          {copy.submit}
        </SubmitButton>
        <FormFootLink text="Уже есть аккаунт?" href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} label="Войти" />
      </div>
    </form>
  );
}

"use client";

import { useParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { DraftIndicator } from "@/components/app/DraftIndicator";
import { Field, Input, Select, Textarea } from "@/components/app/ui";
import type { AssignmentKind } from "@/lib/db/schema";
import type { FormState } from "../actions";
import { KIND_LABEL } from "../labels";
import { DraftRestored } from "./DraftRestored";
import { StateNotice, SubmitButton } from "./forms";
import { useRestoredDraft } from "./useRestoredDraft";

type AssignmentDraft = { title: string; kind: AssignmentKind; testId: string; dueAt: string; instructions: string };
const EMPTY: AssignmentDraft = { title: "", kind: "writing_task2", testId: "", dueAt: "", instructions: "" };

/** Новое задание группы. Черновик: draft:assignment:new:<groupId>. */
export function AssignmentForm({
  action,
  tests,
  groupId: groupIdProp,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  tests: { id: string; title: string; isDemo: boolean }[];
  /** Если не передан — из адреса /groups/<groupId>/… */
  groupId?: string;
}) {
  const params = useParams<{ groupId?: string }>();
  const groupId = groupIdProp ?? params.groupId ?? "";
  const [state, formAction] = useActionState(action, null);
  const draft = useRestoredDraft<AssignmentDraft>(`draft:assignment:new:${groupId}`, EMPTY, { enabled: Boolean(groupId) });
  const v = draft.value;
  const patch = (p: Partial<AssignmentDraft>) => draft.set((d) => ({ ...d, ...p }));
  const { reset } = draft;
  /** Ошибки показываем у поля, а не системными всплывающими подсказками браузера. */
  const [errors, setErrors] = useState<Partial<Record<"title" | "testId" | "dueAt", string>>>({});
  const validate = () => {
    const e: typeof errors = {};
    if (v.title.trim().length < 2) e.title = "Назовите задание — хотя бы два символа";
    if (v.kind === "test" && !v.testId) e.testId = "Выберите тест";
    if (v.dueAt && Number.isNaN(Date.parse(v.dueAt))) e.dueAt = "Проверьте дату и время";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Задание создано — форма снова пустая, черновик удалён.
  useEffect(() => {
    if (state?.ok) reset(EMPTY);
  }, [state, reset]);

  return (
    <form
      action={formAction}
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        if (!validate()) e.preventDefault();
      }}
    >
      <DraftRestored at={draft.restoredAt} onReset={() => draft.reset(EMPTY)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Название" hint="Например: Opinion essay: remote work" error={errors.title}>
          <Input
            name="title"
            maxLength={160}
            aria-invalid={errors.title ? true : undefined}
            value={v.title}
            onChange={(e) => {
              patch({ title: e.target.value });
              if (errors.title) setErrors((x) => ({ ...x, title: undefined }));
            }}
          />
        </Field>
        <Field label="Тип">
          <Select name="kind" value={v.kind} onChange={(e) => patch({ kind: e.target.value as AssignmentKind })}>
            {(Object.keys(KIND_LABEL) as AssignmentKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        {v.kind === "test" ? (
          <Field label="Тест" error={errors.testId}>
            <Select
              name="testId"
              aria-invalid={errors.testId ? true : undefined}
              value={v.testId}
              onChange={(e) => {
                patch({ testId: e.target.value });
                setErrors((x) => ({ ...x, testId: undefined }));
              }}
            >
              <option value="" disabled>
                Выберите тест
              </option>
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                  {t.isDemo && !/демо/i.test(t.title) ? " (демо)" : ""}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <Field label="Срок" hint="По времени школы (Астана). Можно оставить пустым" error={errors.dueAt}>
          <Input name="dueAt" type="datetime-local" value={v.dueAt} onChange={(e) => patch({ dueAt: e.target.value })} />
        </Field>
      </div>
      <Field label="Задание для ученика" hint="Текст задания, вопросы для Speaking или что прислать файлом">
        <Textarea
          name="instructions"
          maxLength={5000}
          value={v.instructions}
          onChange={(e) => patch({ instructions: e.target.value })}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Создаём…">Создать задание</SubmitButton>
        <DraftIndicator status={draft.status} savedAt={draft.savedAt} />
      </div>
      <StateNotice state={state} />
    </form>
  );
}

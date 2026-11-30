"use client";

import { useActionState, useState } from "react";
import { Button, Field, Input, Select } from "@/components/app/ui";
import type { Role } from "@/lib/db/schema";
import type { FormState } from "../actions";
import { StateNotice, SubmitButton } from "./forms";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "student", label: "Ученик" },
  { value: "parent", label: "Родитель" },
  { value: "teacher", label: "Преподаватель" },
  { value: "admin", label: "Администратор" },
];

export function InviteForm({
  action,
  groups,
  students,
  canInviteAdmin,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  groups: { id: string; name: string }[];
  students: { id: string; name: string }[];
  canInviteAdmin: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const [role, setRole] = useState<Role>("student");

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Кого зовём">
          <Select name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLE_OPTIONS.filter((o) => o.value !== "admin" || canInviteAdmin).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        {role === "student" || role === "teacher" ? (
          <Field label={role === "student" ? "Сразу в группу" : "Группа"} hint="Необязательно">
            <Select name="groupId" defaultValue="">
              <option value="">Без группы</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {role === "parent" ? (
          <Field label="Чей родитель" hint="Родитель увидит только этого ученика">
            <Select name="studentUserId" defaultValue="">
              <option value="">Укажет позже</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
      <SubmitButton pendingLabel="Создаём…" data-tour="invite-create">Создать ссылку</SubmitButton>
      <StateNotice state={state} />
    </form>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex min-w-0 items-stretch gap-0">
      <Input readOnly value={url} aria-label="Ссылка-приглашение" className="min-w-0 flex-1 py-2 text-small" onFocus={(e) => e.currentTarget.select()} />
      <Button
        type="button"
        tone="secondary"
        className="min-h-0 shrink-0 border-l-0 px-4"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Скопировано" : "Копировать"}
      </Button>
    </div>
  );
}

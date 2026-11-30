"use client";

import { useState } from "react";
import { Field, Select, Textarea } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/features/classroom/components/forms";
import { overallFromCriteria } from "@/features/grading/bands";
import type { FormState } from "../actions";
import { SPEAKING_CRITERIA } from "../rules";

const BANDS = Array.from({ length: 19 }, (_, i) => i / 2);

/** Оценка живого Speaking по четырём критериям; итог считается по правилам округления IELTS. */
export function ResultForm({
  action,
  initial,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial?: { criteria: Record<string, number>; summary: string } | null;
}) {
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(SPEAKING_CRITERIA.map((c) => [c.key, initial?.criteria[c.key] != null ? String(initial.criteria[c.key]) : ""])),
  );
  const filled = SPEAKING_CRITERIA.every((c) => vals[c.key] !== "");
  const overall = filled ? overallFromCriteria(Object.fromEntries(SPEAKING_CRITERIA.map((c) => [c.key, Number(vals[c.key])]))) : null;
  return (
    <ActionForm action={action}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SPEAKING_CRITERIA.map((c) => (
          <Field key={c.key} label={c.key} hint={c.label}>
            <Select name={c.key} required value={vals[c.key]} onChange={(e) => setVals((v) => ({ ...v, [c.key]: e.target.value }))}>
              <option value="" disabled>
                —
              </option>
              {BANDS.map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <p className="text-small">
        Итог: <span className="tnum font-[family-name:var(--font-display)] text-h4 font-bold">{overall != null ? overall.toFixed(1) : "—"}</span>
        <span className="ml-2 text-micro text-muted">среднее четырёх критериев, округление до 0.5</span>
      </p>
      <Field label="Комментарий для ученика" hint="Что получилось, что тренировать дальше">
        <Textarea name="comment" maxLength={2000} defaultValue={initial?.summary ?? ""} />
      </Field>
      <SubmitButton pendingLabel="Сохраняем…">Сохранить оценку</SubmitButton>
    </ActionForm>
  );
}

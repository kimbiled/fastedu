"use client";

import { useActionState, useState, useTransition } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/app/ui";
import type { Exam } from "@/lib/db/schema";
import { clearGoalAction, setGoalAction, type GoalState } from "../actions";
import { EXAM_SCALE, EXAMS } from "../forecast";

/** Форма цели: экзамен, балл, дата экзамена (необязательно). slug "" — B2C-тренажёр. */
export function GoalForm({
  slug,
  goal,
  today,
  onDone,
}: {
  slug: string;
  /** Сегодня YYYY-MM-DD по Казахстану (минимум для даты экзамена) */
  today: string;
  goal: { exam: Exam; target: number; examDate: string | null } | null;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(async (prev: GoalState, fd: FormData) => {
    const r = await setGoalAction(slug, prev, fd);
    if (r?.ok) onDone?.();
    return r;
  }, null);
  const [exam, setExam] = useState<Exam>(goal?.exam ?? "ielts_academic");
  const [clearing, startClear] = useTransition();
  const [cleared, setCleared] = useState<GoalState>(null);
  const s = EXAM_SCALE[exam];

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Экзамен">
          <Select name="exam" value={exam} onChange={(e) => setExam(e.target.value as Exam)}>
            {EXAMS.map((k) => (
              <option key={k} value={k}>
                {EXAM_SCALE[k].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Целевой балл" hint={s.hint}>
          <Input
            key={exam}
            name="target"
            type="number"
            inputMode="decimal"
            required
            min={s.min}
            max={s.max}
            step={s.step}
            defaultValue={goal && goal.exam === exam ? goal.target : undefined}
            placeholder={s.step === 0.5 ? "7" : s.max === 1600 ? "1400" : s.max === 50 ? "40" : "70"}
            className="tnum"
          />
        </Field>
        <Field label="Дата экзамена" hint="Необязательно">
          <Input name="examDate" type="date" min={today} defaultValue={goal?.examDate ?? ""} className="tnum" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Сохраняем…" : goal ? "Сохранить цель" : "Поставить цель"}
        </Button>
        {goal ? (
          <Button
            type="button"
            tone="ghost"
            disabled={clearing}
            onClick={() =>
              startClear(async () => {
                setCleared(await clearGoalAction(slug));
                onDone?.();
              })
            }
          >
            Удалить цель
          </Button>
        ) : null}
      </div>
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.message ? <Notice tone="success">{state.message}</Notice> : null}
      {cleared?.message ? <Notice tone="success">{cleared.message}</Notice> : null}
    </form>
  );
}

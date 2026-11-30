"use client";

import { useState } from "react";
import { Button } from "@/components/app/ui";
import type { Exam } from "@/lib/db/schema";
import { GoalForm } from "./GoalForm";

/** Кнопка «Изменить цель» → форма. Без цели форма открыта сразу. */
export function GoalEditor({
  slug,
  goal,
  today,
}: {
  slug: string;
  goal: { exam: Exam; target: number; examDate: string | null } | null;
  today: string;
}) {
  const [open, setOpen] = useState(!goal);
  if (!open)
    return (
      <Button tone="secondary" className="min-h-9 px-3" onClick={() => setOpen(true)}>
        Изменить цель
      </Button>
    );
  return (
    <div className="w-full border-t border-rule pt-4">
      <GoalForm slug={slug} goal={goal} today={today} onDone={goal ? () => setOpen(false) : undefined} />
    </div>
  );
}

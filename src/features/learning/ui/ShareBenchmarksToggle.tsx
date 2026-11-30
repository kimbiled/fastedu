"use client";

import { useActionState, useState } from "react";
import { Button, Notice } from "@/components/app/ui";
import { setShareBenchmarksAction, type GoalState } from "../actions";

/**
 * Переключатель «Участвовать в анонимном сравнении» для настроек школы
 * (owner/admin). Монтирует ведущий: <ShareBenchmarksToggle slug={slug} initial={school.shareBenchmarks} />.
 */
export function ShareBenchmarksToggle({ slug, initial }: { slug: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [state, action, pending] = useActionState((prev: GoalState, fd: FormData) => setShareBenchmarksAction(slug, prev, fd), null);
  return (
    <form action={action} className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="share"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[var(--color-blue)]"
        />
        <span>
          <span className="block text-small font-medium">Участвовать в анонимном сравнении школ</span>
          <span className="mt-1 block text-micro text-muted">
            Платформа считает медиану посещаемости, сдачи домашки, скорости проверки и доли учеников с ростом балла по школам-участникам.
            Уходят только агрегаты школы — без имён, учеников и групп; ваша школа не видна другим. Видеть сравнение могут только участники.
          </span>
        </span>
      </label>
      <Button type="submit" tone="secondary" disabled={pending || on === initial}>
        {pending ? "Сохраняем…" : "Сохранить"}
      </Button>
      {state?.message ? <Notice tone="success">{state.message}</Notice> : null}
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
    </form>
  );
}

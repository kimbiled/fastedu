"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Button, cx, Notice } from "@/components/app/ui";
import type { AttendanceStatus } from "@/lib/db/schema";
import { markAttendance, markRestPresent } from "../actions";

const ORDER: AttendanceStatus[] = ["present", "late", "absent", "excused"];
/** Подписи кнопок: короткие, но без непонятных сокращений. */
const LABEL: Record<AttendanceStatus, string> = { present: "Был", late: "Опоздал", absent: "Не был", excused: "Уваж. причина" };
const TITLE: Record<AttendanceStatus, string> = {
  present: "Был на уроке",
  late: "Опоздал, но был",
  absent: "Не был",
  excused: "Не был по уважительной причине",
};
const ACTIVE: Record<AttendanceStatus, string> = {
  present: "bg-blue text-chalk border-blue",
  late: "bg-ink-2 text-chalk border-chalk",
  absent: "bg-ink-2 text-chalk border-alert",
  excused: "bg-ink-2 text-chalk border-rule-strong",
};

/** Отметка посещаемости: одна кнопка на ученика, сохранение сразу. */
export function AttendanceMarker({
  slug,
  lessonId,
  students,
  marks,
}: {
  slug: string;
  lessonId: string;
  students: { id: string; name: string }[];
  marks: Record<string, AttendanceStatus>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(marks, (cur, patch: Record<string, AttendanceStatus>) => ({ ...cur, ...patch }));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const mark = (studentId: string, status: AttendanceStatus) =>
    start(async () => {
      setError(null);
      setOptimistic({ [studentId]: status });
      const r = await markAttendance(slug, lessonId, studentId, status);
      if (!r.ok) setError(r.error ?? "Не сохранилось");
    });

  const unmarked = students.filter((s) => !optimistic[s.id]);
  const markRest = () =>
    start(async () => {
      setError(null);
      setOptimistic(Object.fromEntries(unmarked.map((s) => [s.id, "present" as const])));
      const r = await markRestPresent(slug, lessonId);
      if (!r.ok) setError(r.error ?? "Не сохранилось");
    });

  if (!students.length) return <p className="text-small text-muted">В группе пока нет учеников.</p>;

  return (
    <div className="space-y-3">
      <ul className="@container divide-y divide-rule border-y border-rule">
        {students.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 py-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
            <span className="text-small">{s.name}</span>
            {/* Сегментированный переключатель: 2×2 в узкой колонке, 4 в ряд — в широкой. */}
            <div role="radiogroup" aria-label={`Посещаемость: ${s.name}`} className="grid grid-cols-2 gap-1 @md:grid-cols-4">
              {ORDER.map((st) => {
                const on = optimistic[s.id] === st;
                return (
                  <button
                    key={st}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={TITLE[st]}
                    onClick={() => mark(s.id, st)}
                    className={cx(
                      "min-h-9 border px-2 text-small leading-tight transition-colors duration-150",
                      on ? ACTIVE[st] : "border-rule-strong text-muted hover:border-chalk hover:text-chalk",
                    )}
                  >
                    {LABEL[st]}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        {unmarked.length === 0 ? (
          <span className="text-small font-medium">Все отмечены ✓</span>
        ) : (
          <Button type="button" tone="secondary" disabled={pending} onClick={markRest}>
            {unmarked.length === students.length ? "Все были" : `Остальные были (${unmarked.length})`}
          </Button>
        )}
        <span className="tnum text-micro text-muted" aria-live="polite">
          {pending ? "Сохраняем…" : `Отмечено ${students.length - unmarked.length} из ${students.length}`}
        </span>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}

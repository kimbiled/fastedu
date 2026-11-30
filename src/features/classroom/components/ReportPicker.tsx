"use client";

import { useState } from "react";
import { Field, Input, Select } from "@/components/app/ui";

/** Ученик + месяц → ссылка на PDF-отчёт (маршрут модуля reports). */
export function ReportPicker({ students, defaultMonth }: { students: { id: string; name: string }[]; defaultMonth: string }) {
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [month, setMonth] = useState(defaultMonth);
  const valid = Boolean(studentId) && /^\d{4}-\d{2}$/.test(month);
  const href = valid ? `/api/reports/student/${encodeURIComponent(studentId)}?month=${month}` : undefined;

  return (
    <div className="grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]">
      <Field label="Ученик">
        <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Месяц">
        <Input type="month" value={month} max={defaultMonth} onChange={(e) => setMonth(e.target.value)} />
      </Field>
      <a
        href={href}
        aria-disabled={!valid}
        target="_blank"
        rel="noopener"
        className="inline-flex min-h-11 items-center justify-center bg-blue px-5 text-small font-medium text-chalk transition-colors duration-150 hover:bg-blue-deep aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        Открыть PDF
      </a>
    </div>
  );
}

"use client";

import { useParams } from "next/navigation";
import { useActionState, useEffect } from "react";
import { DraftIndicator } from "@/components/app/DraftIndicator";
import { Button, Field, Input, Select } from "@/components/app/ui";
import type { Program, ScheduleSlot } from "@/lib/db/schema";
import type { FormState } from "../actions";
import { PROGRAM_LABEL } from "../labels";
import { WEEKDAYS } from "../time";
import { DraftRestored } from "./DraftRestored";
import { StateNotice, SubmitButton } from "./forms";
import { useRestoredDraft } from "./useRestoredDraft";

type Defaults = {
  name?: string;
  program?: Program;
  level?: string | null;
  teacherId?: string | null;
  maxStudents?: number;
  meetingUrl?: string | null;
  schedule?: ScheduleSlot[];
};

/** Время начала в 24-часовом формате, шаг 15 минут, 06:00–23:00 (системный time-input показал бы AM/PM). */
const TIMES = Array.from({ length: 69 }, (_, i) => {
  const m = 6 * 60 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
const timesWith = (t: string) => (TIMES.includes(t) ? TIMES : [...TIMES, t].sort());

type GroupDraft = {
  name: string;
  program: Program;
  level: string;
  teacherId: string;
  maxStudents: string;
  meetingUrl: string;
  schedule: ScheduleSlot[];
};

/**
 * Создание и настройки группы. Черновик ведётся только при создании
 * (нет defaults.name): draft:group:new:<slug школы>.
 */
export function GroupForm({
  action,
  teachers,
  defaults = {},
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  teachers: { id: string; name: string; role: string }[];
  defaults?: Defaults;
  submitLabel: string;
}) {
  const params = useParams<{ slug?: string }>();
  const creating = defaults.name == null;
  const [state, formAction] = useActionState(action, null);
  const draft = useRestoredDraft<GroupDraft>(
    `draft:group:new:${params.slug ?? ""}`,
    {
      name: defaults.name ?? "",
      program: defaults.program ?? "ielts",
      level: defaults.level ?? "",
      teacherId: defaults.teacherId ?? "",
      maxStudents: String(defaults.maxStudents ?? 6),
      meetingUrl: defaults.meetingUrl ?? "",
      schedule: defaults.schedule ?? [{ weekday: 1, time: "19:00", durationMin: 90 }],
    },
    { enabled: creating && Boolean(params.slug) },
  );
  const v = draft.value;
  const slots = v.schedule;
  const patch = (p: Partial<GroupDraft>) => draft.set((d) => ({ ...d, ...p }));
  const setSlots = (fn: (s: ScheduleSlot[]) => ScheduleSlot[]) => draft.set((d) => ({ ...d, schedule: fn(d.schedule) }));
  const { resave } = draft;

  // Создание уходит редиректом на страницу группы; черновик удаляем при отправке,
  // а если сервер вернул ошибку — сохраняем снова.
  useEffect(() => {
    if (creating && state?.error) resave();
  }, [creating, state, resave]);

  const update = (i: number, p: Partial<ScheduleSlot>) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <form
      action={formAction}
      className="space-y-5"
      onSubmit={() => {
        if (creating) void draft.clear();
      }}
    >
      <DraftRestored at={draft.restoredAt} onReset={() => draft.reset()} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Название" hint="Например: IELTS Standard · вечер">
          <Input name="name" required minLength={2} maxLength={80} value={v.name} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <Field label="Программа">
          <Select name="program" value={v.program} onChange={(e) => patch({ program: e.target.value as Program })}>
            {(Object.keys(PROGRAM_LABEL) as Program[]).map((p) => (
              <option key={p} value={p}>
                {PROGRAM_LABEL[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Уровень" hint="Например: B1+ или 6.0 → 7.0">
          <Input name="level" maxLength={40} value={v.level} onChange={(e) => patch({ level: e.target.value })} />
        </Field>
        <Field label="Преподаватель">
          <Select name="teacherId" value={v.teacherId} onChange={(e) => patch({ teacherId: e.target.value })}>
            <option value="">Не назначен</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.role !== "teacher" ? ` (${t.role === "owner" ? "владелец" : "админ"})` : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Мест в группе">
          <Input name="maxStudents" type="number" min={1} max={30} value={v.maxStudents} onChange={(e) => patch({ maxStudents: e.target.value })} />
        </Field>
        <Field label="Ссылка на урок" hint="Например: https://meet.google.com/… — ученик увидит её у себя">
          <Input name="meetingUrl" type="url" inputMode="url" value={v.meetingUrl} onChange={(e) => patch({ meetingUrl: e.target.value })} />
        </Field>
      </div>

      <fieldset>
        <legend className="u-label text-muted">Расписание на неделю</legend>
        <input type="hidden" name="schedule" value={JSON.stringify(slots)} />
        <div className="mt-2 divide-y divide-rule border border-rule">
          {slots.map((s, i) => (
            <div key={i} className="grid grid-cols-2 items-center gap-2 p-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Select aria-label="День" value={s.weekday} onChange={(e) => update(i, { weekday: Number(e.target.value) as ScheduleSlot["weekday"] })}>
                {WEEKDAYS.map((d, j) => (
                  <option key={d} value={j + 1}>
                    {d}
                  </option>
                ))}
              </Select>
              <Select aria-label="Время начала" value={s.time} onChange={(e) => update(i, { time: e.target.value })}>
                {timesWith(s.time).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
              <Select aria-label="Длительность" value={s.durationMin} onChange={(e) => update(i, { durationMin: Number(e.target.value) })}>
                {[45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>
                    {m} мин
                  </option>
                ))}
              </Select>
              <Button type="button" tone="ghost" className="px-3" aria-label="Убрать слот" onClick={() => setSlots((x) => x.filter((_, j) => j !== i))}>
                Убрать
              </Button>
            </div>
          ))}
          {slots.length === 0 ? <p className="p-3 text-small text-muted">Слотов нет — уроки можно добавлять вручную.</p> : null}
        </div>
        <Button
          type="button"
          tone="ghost"
          className="mt-2 px-0"
          onClick={() => setSlots((x) => [...x, { weekday: 3, time: x.at(-1)?.time ?? "19:00", durationMin: x.at(-1)?.durationMin ?? 90 }])}
        >
          + Добавить день
        </Button>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Сохраняем…">{submitLabel}</SubmitButton>
        {creating ? <DraftIndicator status={draft.status} savedAt={draft.savedAt} /> : null}
      </div>
      <StateNotice state={state} />
    </form>
  );
}

"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { DraftIndicator } from "@/components/app/DraftIndicator";
import { Button, Field, Input, Notice, Textarea } from "@/components/app/ui";
import { aiLessonPlan, saveLesson, type FormState } from "../actions";
import { DraftRestored } from "./DraftRestored";
import { StateNotice, SubmitButton } from "./forms";
import { useRestoredDraft } from "./useRestoredDraft";

type PlanDraft = { topic: string; plan: string };

/** План урока. Черновик: draft:lessonplan:<lessonId>; удаляется после «Сохранить план». */
export function LessonPlanEditor({
  slug,
  lessonId,
  topic,
  plan,
}: {
  slug: string;
  lessonId: string;
  topic: string;
  plan: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(saveLesson.bind(null, slug, lessonId), null);
  const draft = useRestoredDraft<PlanDraft>(`draft:lessonplan:${lessonId}`, { topic, plan });
  const v = draft.value;
  const [aiPending, startAi] = useTransition();
  const [aiNote, setAiNote] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  /** Вариант AI, когда в поле уже есть текст: спрашиваем «Заменить / Добавить в конец». */
  const [aiPlan, setAiPlan] = useState<string | null>(null);
  const { clear } = draft;

  useEffect(() => {
    if (state?.ok) void clear();
  }, [state, clear]);

  const askAi = () => {
    startAi(async () => {
      setAiNote(null);
      setAiPlan(null);
      const r = await aiLessonPlan(slug, lessonId);
      if (!r.plan) return setAiNote({ tone: "error", text: r.error ?? "AI не ответил" });
      if (v.plan.trim()) setAiPlan(r.plan);
      else {
        draft.set((d) => ({ ...d, plan: r.plan! }));
        setAiNote({ tone: "info", text: "План AI вставлен. Проверьте и сохраните." });
      }
    });
  };

  const applyAi = (mode: "replace" | "append") => {
    if (!aiPlan) return;
    draft.set((d) => ({ ...d, plan: mode === "replace" ? aiPlan : `${d.plan.trimEnd()}\n\n${aiPlan}` }));
    setAiPlan(null);
    setAiNote({ tone: "info", text: mode === "replace" ? "План заменён вариантом AI. Проверьте и сохраните." : "Вариант AI добавлен в конец. Проверьте и сохраните." });
  };

  return (
    <form action={formAction} className="space-y-4">
      <DraftRestored at={draft.restoredAt} onReset={() => draft.reset()} resetLabel="Вернуть сохранённый план" />
      <Field label="Тема урока" hint="Например: Writing Task 2 — opinion essay">
        <Input
          name="topic"
          maxLength={200}
          value={v.topic}
          onChange={(e) => draft.set((d) => ({ ...d, topic: e.target.value }))}
        />
      </Field>
      <Field label="План урока" hint="Пишите по пунктам: блоки урока, время, материалы. Оформление: «# Заголовок», «- пункт списка», «**жирный**».">
        <Textarea
          name="plan"
          value={v.plan}
          onChange={(e) => draft.set((d) => ({ ...d, plan: e.target.value }))}
          className="min-h-96 font-mono text-small"
        />
      </Field>
      {aiPlan ? (
        <div role="status" className="space-y-3 border-l-2 border-blue bg-ink-2 px-4 py-3">
          <p className="text-small">AI собрал план. В поле уже есть текст — что сделать?</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-9 px-3" onClick={() => applyAi("replace")}>
              Заменить
            </Button>
            <Button type="button" tone="secondary" className="min-h-9 px-3" onClick={() => applyAi("append")}>
              Добавить в конец
            </Button>
            <Button type="button" tone="ghost" className="min-h-9 px-3" onClick={() => setAiPlan(null)}>
              Отмена
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Сохраняем…">Сохранить план</SubmitButton>
        <Button type="button" tone="secondary" onClick={askAi} disabled={aiPending}>
          {aiPending ? "AI собирает план…" : "Собрать план с AI"}
        </Button>
        <DraftIndicator status={draft.status} savedAt={draft.savedAt} />
      </div>
      {aiNote ? <Notice tone={aiNote.tone}>{aiNote.text}</Notice> : null}
      <StateNotice state={state} />
    </form>
  );
}

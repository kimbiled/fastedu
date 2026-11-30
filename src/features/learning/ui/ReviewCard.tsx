"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Notice } from "@/components/app/ui";
import { Markdown } from "@/features/mock/ui/Markdown";
import { isAnswered, QuestionInput } from "@/features/mock/ui/QuestionInput";
import { VideoEmbed } from "@/features/mock/ui/VideoEmbed";
import { answerReviewAction, type ReviewResult } from "../actions";
import { inDaysWords, LAST_BOX } from "../leitner";
import type { FeedCard } from "../queries";

const RESULT = {
  right: { text: "верно", tone: "blue" as const },
  partial: { text: "частично", tone: "line" as const },
  wrong: { text: "неверно", tone: "alert" as const },
};

/**
 * Карточка повторения: вопрос без ответа → ученик отвечает → сервер проверяет
 * и только тогда присылает правильный ответ, объяснение и видеоразбор школы.
 */
export function ReviewCard({ slug, card }: { slug: string; card: FeedCard }) {
  const [value, setValue] = useState<string | string[]>(card.question.type === "multi_choice" ? [] : "");
  const [res, setRes] = useState<ReviewResult | null>(null);
  const [pending, start] = useTransition();
  const done = res?.ok === true;
  const q = card.question;

  const submit = () =>
    start(async () => {
      try {
        setRes(await answerReviewAction(slug, card.id, value));
      } catch {
        setRes({ ok: false, error: "Не получилось проверить ответ. Проверьте интернет и попробуйте ещё раз." });
      }
    });

  return (
    <li className="py-6 first:pt-0 last:pb-0" data-testid="review-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-micro text-muted">
        <Badge>{card.box === 0 ? "Новая ошибка" : `Повтор ${card.box} из ${LAST_BOX}`}</Badge>
        <span className="text-chalk">{card.skillLabel}</span>
        <span>{card.testTitle}</span>
        <span className="tnum">вопрос {q.number}</span>
      </div>

      <div className="mt-4 space-y-4">
        {card.container?.audioUrl ? (
          <div className="space-y-1">
            <p className="text-micro text-muted">Аудио: {card.container.title}</p>
            <audio controls preload="none" src={card.container.audioUrl} className="w-full max-w-xl" />
          </div>
        ) : null}
        {card.container?.text ? (
          <details className="border border-rule text-small">
            <summary className="cursor-pointer px-4 py-3 text-muted hover:text-chalk">Текст: {card.container.title}</summary>
            <Markdown text={card.container.text} className="max-w-[68ch] border-t border-rule px-4 py-4" />
          </details>
        ) : null}
        {q.stimulus ? (
          <div className="border-l border-rule pl-4 text-small">
            <Markdown text={q.stimulus} />
          </div>
        ) : null}
        {card.instructions ? (
          <div className="border-l-[3px] border-rule-strong bg-surface-2 px-4 py-3 text-small text-muted">
            <Markdown text={card.instructions} />
          </div>
        ) : null}

        <fieldset disabled={done || pending} className="min-w-0">
          <QuestionInput q={q} value={value} onChange={(v) => setValue(v)} />
        </fieldset>

        {!done ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={submit} disabled={pending || !isAnswered(value)}>
              {pending ? "Проверяем…" : "Проверить"}
            </Button>
            {!isAnswered(value) ? <span className="text-micro text-muted">Ответьте, потом откроется разбор</span> : null}
          </div>
        ) : null}
        {res && !res.ok ? <Notice tone="error">{res.error}</Notice> : null}

        {res?.ok ? (
          <div className="space-y-4 border-t border-rule pt-4" aria-live="polite">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={RESULT[res.result].tone}>{RESULT[res.result].text}</Badge>
              <span className="text-small text-muted">
                {res.mastered
                  ? "Освоено — этот вопрос больше не вернётся."
                  : res.result === "right"
                    ? `Вернётся ${inDaysWords(res.inDays)} — проверим, что запомнилось.`
                    : "Вернётся завтра — повторение с начала."}
              </span>
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-small sm:grid-cols-[auto_1fr]">
              <dt className="text-muted">Ваш ответ</dt>
              <dd>{res.yourAnswer}</dd>
              <dt className="text-muted">Правильный ответ</dt>
              <dd className="font-medium">{res.key}</dd>
            </dl>
            {res.explanation ? (
              <div className="border-l-2 border-blue pl-4 text-small">
                <Markdown text={res.explanation} />
              </div>
            ) : null}
            <div>
              <div className="u-label mb-2 text-muted">Видеоразбор школы</div>
              <VideoEmbed url={res.videoUrl} title={`Разбор вопроса ${q.number}`} />
            </div>
            {res.transcript ? (
              <details className="border border-rule text-small">
                <summary className="cursor-pointer px-4 py-3 text-muted hover:text-chalk">Расшифровка аудио</summary>
                <Markdown text={res.transcript} className="border-t border-rule px-4 py-4" />
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

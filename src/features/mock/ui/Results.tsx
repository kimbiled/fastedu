import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, PageHeader } from "@/components/app/ui";
import type { AnyQuestion, ExamQuestion, IeltsContent, QuestionGroup, SatContent, SatQuestion, SectionedContent } from "@/content/tests/types";
import type { FeedbackBody } from "@/lib/db/schema";
import { criterionLabel, dict, explanationFor } from "@/features/i18n/dict";
import { getMyLang } from "@/features/i18n/my-lang";
import { fileUrl } from "@/lib/storage";
import { reviewLockedUntil, type MockCtx } from "../access";
import { countWords, examNote, isSat, isSectioned, satModule, SECTION_LABEL } from "../content";
import { attemptFeedback, pickFeedback, readState, syncProductiveScores, type AttemptRow, type FeedbackRowT, type TestRowT } from "../engine";
import { choiceLetter, displayKey, marksFor, resolveSectionQuestions, scoreQuestion } from "../scoring";
import type { SectionResult, SpeakingAnswer, StageState } from "../types";
import { liveTranscriptFor, type LiveLine } from "../live/server";
import { fmtDate } from "./format";
import { Markdown } from "./Markdown";
import { VideoEmbed } from "./VideoEmbed";

const h2 = "font-[family-name:var(--font-display)] text-h3 font-bold";
const h3 = "font-[family-name:var(--font-display)] text-h4 font-bold";

/* ── Баллы ─────────────────────────────────────────────────────── */

function ScoreCell({ label, value, hint, pending }: { label: string; value?: ReactNode; hint?: ReactNode; pending?: boolean }) {
  return (
    <div className="min-w-44 flex-1 border-r border-b border-rule p-5 sm:max-w-64">
      <div className="u-label text-muted">{label}</div>
      <div className="tnum mt-3 font-[family-name:var(--font-display)] text-h2 font-bold">
        {pending ? <span className="text-h4 text-muted">проверяется</span> : (value ?? "—")}
      </div>
      {hint ? <div className="mt-2 text-micro text-muted">{hint}</div> : null}
    </div>
  );
}

function ieltsHint(r?: SectionResult) {
  if (!r) return undefined;
  return `${r.correct} из ${r.total} верно${r.estimated ? " · оценочно, пересчёт к 40" : ""}`;
}

/* ── Ответ ученика ─────────────────────────────────────────────── */

function showAnswer(q: AnyQuestion, v: unknown): string {
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.some((x) => x))) return "нет ответа";
  if (q.type === "match_pairs") {
    const list = Array.isArray(v) ? v : [];
    return q.items.map((_, i) => `${i + 1} → ${choiceLetter(q.options, list[i]) ?? "—"}`).join(" · ");
  }
  if (q.type === "single_choice" || q.type === "matching" || q.type === "multi_choice") {
    const list = Array.isArray(v) ? v : [v];
    return list
      .map((x) => {
        const L = choiceLetter(q.options, x);
        const i = L ? L.charCodeAt(0) - 65 : -1;
        return L ? `${L}${q.options[i] && q.type !== "multi_choice" ? ` · ${q.options[i]}` : ""}` : String(x);
      })
      .join(", ");
  }
  return String(v);
}

function keyWithText(q: AnyQuestion): string {
  const k = displayKey(q);
  if ((q.type === "single_choice" || q.type === "matching") && /^[A-Z]$/.test(k)) {
    const opt = q.options[k.charCodeAt(0) - 65];
    return opt ? `${k} · ${opt}` : k;
  }
  return k;
}

/** Объяснение на языке смотрящего (pref:lang): казахское, если оно есть в тесте. */
async function Explain({
  explanation: ru,
  explanationKk,
  imageUrl,
  videoUrl,
  title,
}: {
  explanation?: string;
  explanationKk?: string;
  imageUrl?: string;
  videoUrl?: string;
  title: string;
}) {
  const explanation = explanationFor({ explanation: ru, explanationKk }, await getMyLang());
  return (
    <div className="mt-4 space-y-4">
      {explanation ? (
        <div className="border-l-2 border-blue pl-4 text-small">
          <Markdown text={explanation} />
        </div>
      ) : null}
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- скан объяснения из файла теста
        <img src={imageUrl} alt={title} loading="lazy" className="max-w-full border border-rule bg-white" />
      ) : null}
      {/* Пустой блок «появится позже» под каждым вопросом только шумит — показываем разбор, когда он есть */}
      {videoUrl ? (
        <div>
          <div className="u-label mb-2 text-muted">Видеоразбор</div>
          <VideoEmbed url={videoUrl} title={title} />
        </div>
      ) : null}
    </div>
  );
}

function QuestionReview({ q, answers }: { q: AnyQuestion | SatQuestion | ExamQuestion; answers: Record<string, unknown> }) {
  const got = scoreQuestion(q, answers[q.id]);
  const max = marksFor(q);
  const text = "statement" in q ? q.statement : q.prompt;
  const sq = q as ExamQuestion;
  return (
    <li className="py-6" id={`review-${q.id}`}>
      <div className="flex flex-wrap items-start gap-4">
        <span className="tnum min-w-8 font-[family-name:var(--font-display)] text-small font-bold">{q.number}</span>
        <div className="min-w-0 flex-1 space-y-3">
          {sq.stimulus ? (
            <details className="text-small">
              <summary className="cursor-pointer text-muted hover:text-chalk">Текст к вопросу</summary>
              <Markdown text={sq.stimulus} className="mt-2 border-l border-rule pl-4" />
            </details>
          ) : null}
          {text ? <p className="text-body">{text}</p> : null}
          {sq.imageUrl ? (
            <details className="text-small" open={!text}>
              <summary className="cursor-pointer text-muted hover:text-chalk">Условие задания</summary>
              {/* eslint-disable-next-line @next/next/no-img-element -- условие из файла теста */}
              <img src={sq.imageUrl} alt={`Вопрос ${q.number}`} loading="lazy" className="mt-2 max-w-full border border-rule bg-white" />
            </details>
          ) : null}
          {q.type === "match_pairs" ? (
            <div className="grid gap-x-6 gap-y-1 text-small sm:grid-cols-2">
              <ol className="list-decimal space-y-1 pl-5">
                {q.items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ol>
              <ol className="space-y-1">
                {q.options.map((o, i) => (
                  <li key={i}>
                    <span className="tnum mr-2 font-bold text-muted">{String.fromCharCode(65 + i)}</span>
                    {o}
                  </li>
                ))}
              </ol>
            </div>
          ) : q.type === "multi_choice" && (q as ExamQuestion).anyNumber ? (
            <ol className="space-y-1 text-small">
              {q.options.map((o, i) => (
                <li key={i}>
                  <span className="tnum mr-2 font-bold text-muted">{String.fromCharCode(65 + i)}</span>
                  {o}
                </li>
              ))}
            </ol>
          ) : null}
          <dl className="grid gap-x-6 gap-y-1 text-small sm:grid-cols-[auto_1fr]">
            <dt className="text-muted">Ваш ответ</dt>
            <dd data-testid="your-answer">{showAnswer(q, answers[q.id])}</dd>
            <dt className="text-muted">Правильный ответ</dt>
            <dd className="font-medium" data-testid="correct-answer">{keyWithText(q)}</dd>
          </dl>
        </div>
        {/* «Пропущен» отдельно от «неверно»: это разные ошибки */}
        {showAnswer(q, answers[q.id]) === "нет ответа" ? (
          <Badge>пропущен</Badge>
        ) : (
          <Badge tone={got === max ? "blue" : got > 0 ? "line" : "alert"}>
            {got === max ? (max > 1 ? `верно · ${max} б.` : "верно") : got > 0 ? `${got} из ${max}` : "неверно"}
          </Badge>
        )}
      </div>
      <div className="sm:pl-12">
        <Explain
          explanation={q.explain.explanation}
          explanationKk={q.explain.explanationKk}
          imageUrl={q.explain.imageUrl}
          videoUrl={q.explain.videoUrl}
          title={`Разбор вопроса ${q.number}`}
        />
      </div>
    </li>
  );
}

function GroupsReview({ groups, answers }: { groups: QuestionGroup[]; answers: Record<string, unknown> }) {
  return (
    <>
      {groups.map((g) => (
        <div key={g.id} className="mt-6">
          <div className="border-l-[3px] border-rule-strong bg-surface-2 px-4 py-3 text-small text-muted">
            <Markdown text={g.instructions} />
          </div>
          <ol className="divide-y divide-rule border-b border-rule">
            {g.questions.map((q) => (
              <QuestionReview key={q.id} q={q} answers={answers} />
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

/* ── Writing / Speaking: оценка ───────────────────────────────── */

/** Подписи критериев и заголовки — на языке смотрящего (pref:lang); интерфейс вокруг — русский. */
async function FeedbackView({ f, staff }: { f: FeedbackRowT | null; staff: boolean }) {
  const lang = await getMyLang();
  const t = dict(lang);
  if (!f || !f.body) {
    return (
      <div className="flex flex-wrap items-center gap-3 border border-dashed border-rule-strong px-4 py-3" data-testid="feedback-pending">
        <Badge>проверяется</Badge>
        <span className="text-small text-muted">
          {f?.status === "failed" && staff ? "AI-проверка не удалась — оцените вручную в разделе «Проверка»." : "Оценка появится после проверки."}
        </span>
      </div>
    );
  }
  const b: FeedbackBody = f.body;
  return (
    <div className="border border-rule">
      <div className="flex flex-wrap items-center gap-3 border-b border-rule bg-ink-2 px-4 py-3">
        <span className="u-label text-muted">Оценка</span>
        <span className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{b.overall}</span>
        {f.status === "draft" ? <Badge>черновик — ученик не видит</Badge> : null}
        <span className="text-micro text-muted">{f.source === "teacher" ? "Преподаватель" : "AI, оценочно"}</span>
      </div>
      <div className="space-y-4 p-4 text-small">
        {Object.keys(b.criteria ?? {}).length ? (
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_auto]">
            {Object.entries(b.criteria).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{criterionLabel(lang, k)}</dt>
                <dd className="tnum font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {b.summary ? <p>{b.summary}</p> : null}
        {b.strengths?.length ? (
          <div>
            <div className="u-label text-muted">{t.pdf.attempt.strengths}</div>
            <ul className="mt-2 list-[square] space-y-1 pl-5">{b.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        ) : null}
        {b.improvements?.length ? (
          <div>
            <div className="u-label text-muted">{t.feedback.improvements}</div>
            <ul className="mt-2 list-[square] space-y-1 pl-5">{b.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        ) : null}
        {b.comments?.length ? (
          <div>
            <div className="u-label text-muted">{t.feedback.comments}</div>
            <ul className="mt-2 divide-y divide-rule border-y border-rule">
              {b.comments.map((c, i) => (
                <li key={i} className="py-2">
                  <q className="text-muted">{c.quote}</q> — {c.issue}
                  {c.suggestion ? <span className="block">→ {c.suggestion}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {b.transcript ? (
          <details>
            <summary className="cursor-pointer text-muted hover:text-chalk">{t.feedback.transcript}</summary>
            <p className="mt-2 whitespace-pre-wrap">{b.transcript}</p>
          </details>
        ) : null}
      </div>
    </div>
  );
}

function Sample({ answer }: { answer: string | string[] }) {
  const text = Array.isArray(answer) ? answer.join("\n\n") : answer;
  if (!text) return null;
  return (
    <details className="border border-rule">
      <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Образец ответа</summary>
      <Markdown text={text} className="border-t border-rule px-4 py-4 text-small" />
    </details>
  );
}

/* ── Страница результатов ─────────────────────────────────────── */

function Section({ id, title, children, note }: { id: string; title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-rule pt-8">
      <h2 id={id} className={h2}>
        {title}
      </h2>
      {note ? <p className="mt-2 text-small text-muted">{note}</p> : null}
      {children}
    </section>
  );
}

const timedOutNote = (st?: StageState) => (st?.timedOut ? "Время вышло — раздел закрыт автоматически." : undefined);

export async function Results({
  ctx,
  row,
  test,
  own,
  studentName,
}: {
  ctx: MockCtx;
  row: AttemptRow;
  test: TestRowT;
  own: boolean;
  studentName: string;
}) {
  const staff = ctx.kind === "school" && ctx.staff && !own;
  const c = test.content;
  const state = readState(row);
  const answers = row.answers as Record<string, unknown>;
  const fb = await attemptFeedback(row.id);
  const scores = (await syncProductiveScores(row, c, fb)) ?? {};
  const stage = (k: string) => state.stages.find((s) => s.key === k);
  const has = (s: string) => row.sections.includes(s);
  const lockedUntil = await reviewLockedUntil(ctx, row);

  return (
    <div className="space-y-10">
      <div>
        <Link href={ctx.base} className="text-small text-muted hover:text-chalk">
          ← Все пробные экзамены
        </Link>
      </div>
      <PageHeader
        title={test.title}
        lede={`${staff ? `${studentName} · ` : ""}Сдано ${fmtDate(row.submittedAt)}. Баллы оценочные.`}
        actions={
          <a
            href={`/api/reports/attempt/${row.id}`}
            className="inline-flex min-h-11 items-center justify-center border border-rule-strong px-5 text-small font-medium hover:border-chalk"
          >
            PDF-отчёт
          </a>
        }
      />

      {/* Сводка баллов */}
      {isSectioned(c) ? (
        <SectionedScores c={c} has={has} scores={scores} results={state.results} />
      ) : isSat(c) ? (
        <div className="flex w-fit max-w-full flex-wrap border-t border-l border-rule" data-testid="scores">
          {has("rw") ? (
            <ScoreCell
              label="Reading and Writing"
              value={scores.rw}
              hint={state.results?.rw ? `${state.results.rw.correct} из ${state.results.rw.total} верно · модуль 2: ${state.results.rw.route === "hard" ? "сложный" : "лёгкий"}` : undefined}
            />
          ) : null}
          {has("math") ? (
            <ScoreCell
              label="Math"
              value={scores.math}
              hint={state.results?.math ? `${state.results.math.correct} из ${state.results.math.total} верно · модуль 2: ${state.results.math.route === "hard" ? "сложный" : "лёгкий"}` : undefined}
            />
          ) : null}
          {has("rw") && has("math") ? <ScoreCell label="Итого" value={scores.total} hint="оценочный балл, 400–1600" /> : null}
        </div>
      ) : (
        <div className="flex w-fit max-w-full flex-wrap border-t border-l border-rule" data-testid="scores">
          {has("listening") ? <ScoreCell label="Listening" value={scores.listening} hint={ieltsHint(state.results?.listening)} /> : null}
          {has("reading") ? <ScoreCell label="Reading" value={scores.reading} hint={ieltsHint(state.results?.reading)} /> : null}
          {has("writing") ? <ScoreCell label="Writing" value={scores.writing} pending={scores.writing === undefined} /> : null}
          {has("speaking") ? <ScoreCell label="Speaking" value={scores.speaking} pending={scores.speaking === undefined} /> : null}
          {row.sections.length === 4 ? (
            <ScoreCell label="Overall" value={scores.overall} pending={scores.overall === undefined} hint="среднее четырёх, до 0.5" />
          ) : null}
        </div>
      )}
      <p className="max-w-3xl text-micro text-muted">
        {isSectioned(c)
          ? (c.scoreNote ?? "Баллы — сумма за задания по правилам раздела. Это пробный тест: результат оценочный.")
          : isSat(c)
          ? "Оценочный балл по нашей калибровке: учитываются доля верных ответов в обоих модулях и выданный второй модуль. Официальная шкала College Board не публикуется."
          : "Listening и Reading переведены в баллы по широко опубликованным таблицам пересчёта. Writing и Speaking оцениваются по критериям после проверки."}
      </p>

      {/* Разбор */}
      {lockedUntil ? (
        <section className="border-t border-rule pt-8" data-testid="review-locked">
          <h2 className={h2}>Разбор</h2>
          <p className="mt-2 text-small text-muted">
            Разбор откроется после срока сдачи — {fmtDate(lockedUntil)}. Пока видны только баллы.
          </p>
        </section>
      ) : isSectioned(c) ? (
        <SectionedReview c={c} has={has} stage={stage} answers={answers} />
      ) : !isSat(c) ? (
        <IeltsReview c={c} has={has} stage={stage} answers={answers} fb={fb} staff={staff} state={row.state} />
      ) : (
        <SatReview c={c} state={state} answers={answers} />
      )}

      <footer className="border-t border-rule pt-6">
        <p className="max-w-3xl text-micro text-muted">{examNote([c.exam])}</p>
      </footer>
    </div>
  );
}

/** Разговор с живым AI-экзаменатором по части — контекст к записи (оценка — по самой записи). */
function LiveTranscript({ lines }: { lines: LiveLine[] }) {
  if (!lines.length) return null;
  return (
    <details className="border border-rule">
      <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Разговор с AI-экзаменатором</summary>
      <ol className="space-y-2 border-t border-rule px-4 py-4 text-small">
        {lines.map((l, i) => (
          <li key={i} className={l.role === "examiner" ? "text-muted" : ""}>
            <span className="u-label mr-2">{l.role === "examiner" ? "Экзаменатор" : "Ученик"}</span>
            {l.text}
          </li>
        ))}
      </ol>
    </details>
  );
}

function IeltsReview({
  c,
  has,
  stage,
  answers,
  fb,
  staff,
  state,
}: {
  c: IeltsContent;
  has: (s: string) => boolean;
  stage: (k: string) => StageState | undefined;
  answers: Record<string, unknown>;
  fb: FeedbackRowT[];
  staff: boolean;
  state: Record<string, unknown>;
}) {
  return (
    <>
      {has("listening") && c.listening ? (
        <Section id="rv-listening" title="Listening — разбор" note={timedOutNote(stage("listening"))}>
          {c.listening.parts.map((p) => (
            <div key={p.id} className="mt-6">
              <h3 className={h3}>{p.title}</h3>
              {p.videoUrl ? (
                <div className="mt-3">
                  <VideoEmbed url={p.videoUrl} title={`Разбор: ${p.title}`} />
                </div>
              ) : null}
              {p.transcript ? (
                <details className="mt-3 border border-rule">
                  <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Расшифровка аудио</summary>
                  <Markdown text={p.transcript} className="border-t border-rule px-4 py-4 text-small" />
                </details>
              ) : null}
              <GroupsReview groups={p.groups} answers={answers} />
            </div>
          ))}
        </Section>
      ) : null}

      {has("reading") && c.reading ? (
        <Section id="rv-reading" title="Reading — разбор" note={timedOutNote(stage("reading"))}>
          {c.reading.passages.map((p) => (
            <div key={p.id} className="mt-6">
              <h3 className={h3}>{p.title}</h3>
              {p.videoUrl ? (
                <div className="mt-3">
                  <VideoEmbed url={p.videoUrl} title={`Разбор: ${p.title}`} />
                </div>
              ) : null}
              <details className="mt-3 border border-rule">
                <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Текст пассажа</summary>
                <Markdown text={p.text} className="max-w-[68ch] border-t border-rule px-4 py-4 text-small" />
              </details>
              <GroupsReview groups={p.groups} answers={answers} />
            </div>
          ))}
        </Section>
      ) : null}

      {has("writing") && c.writing ? (
        <Section id="rv-writing" title="Writing — разбор" note={timedOutNote(stage("writing"))}>
          {c.writing.tasks.map((t) => {
            const text = typeof answers[t.id] === "string" ? (answers[t.id] as string) : "";
            const n = countWords(text);
            return (
              <div key={t.id} className="mt-8 space-y-4">
                <h3 className={h3}>{t.kind === "task1" ? "Task 1" : "Task 2"}</h3>
                <details className="border border-rule">
                  <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Задание</summary>
                  <Markdown text={t.prompt} className="border-t border-rule px-4 py-4 text-small" />
                </details>
                <div>
                  <div className="u-label text-muted">
                    Ваш ответ · <span className="tnum">{n} слов{n < t.minWords ? ` — меньше минимума ${t.minWords}` : ""}</span>
                  </div>
                  <div className="mt-2 border border-rule bg-ink-2 px-4 py-3 text-body whitespace-pre-wrap">
                    {text || <span className="text-muted">Ответ не написан</span>}
                  </div>
                </div>
                <FeedbackView f={pickFeedback(fb, `writing.${t.id}`, staff)} staff={staff} />
                <Sample answer={t.explain.answer} />
                <Explain explanation={t.explain.explanation} explanationKk={t.explain.explanationKk} videoUrl={t.explain.videoUrl} title={`Разбор Writing ${t.kind}`} />
              </div>
            );
          })}
        </Section>
      ) : null}

      {has("speaking") && c.speaking ? (
        <Section id="rv-speaking" title="Speaking — разбор" note={timedOutNote(stage("speaking"))}>
          {pickFeedback(fb, "speaking", staff) ? <div className="mt-4"><FeedbackView f={pickFeedback(fb, "speaking", staff)} staff={staff} /></div> : null}
          {c.speaking.parts.map((p) => {
            const a = answers[p.id] as SpeakingAnswer | undefined;
            return (
              <div key={p.id} className="mt-8 space-y-4">
                <h3 className={h3}>Part {p.part}</h3>
                {p.cueCard ? <p className="text-small">{p.cueCard.topic}</p> : null}
                {p.questions.length ? (
                  <ol className="list-decimal space-y-1 pl-5 text-small text-muted">
                    {p.questions.map((q, i) => <li key={i}>{q}</li>)}
                  </ol>
                ) : null}
                <div>
                  <div className="u-label mb-2 text-muted">Ваша запись</div>
                  {a?.audioKey ? (
                    <audio controls preload="none" src={fileUrl(a.audioKey)} className="w-full max-w-xl" />
                  ) : (
                    <p className="text-small text-muted">Запись не сделана</p>
                  )}
                </div>
                <LiveTranscript lines={liveTranscriptFor(state, p.part)} />
                {pickFeedback(fb, "speaking", staff) ? null : <FeedbackView f={pickFeedback(fb, `speaking.${p.id}`, staff)} staff={staff} />}
                <Sample answer={p.explain.answer} />
                <Explain explanation={p.explain.explanation} explanationKk={p.explain.explanationKk} videoUrl={p.explain.videoUrl} title={`Разбор Speaking Part ${p.part}`} />
              </div>
            );
          })}
        </Section>
      ) : null}
    </>
  );
}

function SatReview({ c, state, answers }: { c: SatContent; state: ReturnType<typeof readState>; answers: Record<string, unknown> }) {
  return (
    <>
      {(["rw", "math"] as const).map((sec) => {
        const stages = state.stages.filter((s) => s.key.startsWith(`${sec}.`) && s.endedAt && s.module);
        if (!stages.length) return null;
        return (
          <Section key={sec} id={`rv-${sec}`} title={`${SECTION_LABEL[sec]} — разбор`}>
            {stages.map((st) => (
              <div key={st.key} className="mt-6">
                <h3 className={h3}>
                  {st.key.endsWith("m1") ? "Модуль 1" : `Модуль 2 · ${st.module === "module2Hard" ? "сложный" : "лёгкий"}`}
                </h3>
                {st.timedOut ? <p className="mt-1 text-small text-muted">Время вышло — модуль закрыт автоматически.</p> : null}
                <ol className="divide-y divide-rule border-b border-rule">
                  {satModule(c, st).questions.map((q) => (
                    <QuestionReview key={q.id} q={q} answers={answers} />
                  ))}
                </ol>
              </div>
            ))}
          </Section>
        );
      })}
    </>
  );
}

/* ── NUET, английский ЕНТ ─────────────────────────────────────── */

function SectionedScores({
  c,
  has,
  scores,
  results,
}: {
  c: SectionedContent;
  has: (s: string) => boolean;
  scores: Record<string, number>;
  results: ReturnType<typeof readState>["results"];
}) {
  const secs = c.sections.filter((s) => has(s.id));
  const totalMax = secs.reduce((n, s) => n + (results?.[s.id]?.total ?? 0), 0);
  return (
    <div className="flex w-fit max-w-full flex-wrap border-t border-l border-rule" data-testid="scores">
      {secs.map((s) => {
        const r = results?.[s.id];
        return (
          <ScoreCell
            key={s.id}
            label={s.title}
            value={
              r ? (
                <>
                  {scores[s.id] ?? r.correct}
                  <span className="text-h4 font-normal text-muted"> / {r.total}</span>
                </>
              ) : undefined
            }
            hint={
              r ? (
                <>
                  <span className="block">
                    {r.percent ?? 0}% баллов · верно {r.right ?? 0} из {r.count ?? 0} заданий
                  </span>
                  {r.scaleMax && r.estimated ? (
                    <span className="block">
                      ≈ {r.scaled} из {r.scaleMax} при пересчёте к полному тесту · оценочно
                    </span>
                  ) : (
                    <span className="block">оценочно</span>
                  )}
                </>
              ) : undefined
            }
          />
        );
      })}
      {secs.length > 1 ? (
        <ScoreCell
          label="Итого"
          value={
            typeof scores.total === "number" ? (
              <>
                {scores.total}
                <span className="text-h4 font-normal text-muted"> / {totalMax}</span>
              </>
            ) : undefined
          }
          hint={typeof scores.total === "number" && totalMax ? `${Math.round((scores.total / totalMax) * 100)}% · сумма разделов, оценочно` : undefined}
        />
      ) : null}
    </div>
  );
}

function SectionedReview({
  c,
  has,
  stage,
  answers,
}: {
  c: SectionedContent;
  has: (s: string) => boolean;
  stage: (k: string) => StageState | undefined;
  answers: Record<string, unknown>;
}) {
  return (
    <>
      {c.sections
        .filter((s) => has(s.id) && stage(s.id)?.endedAt)
        .map((s) => {
          // Вопросы с правилами раздела: баллы и частичный балл — как при подсчёте
          const resolved = new Map(resolveSectionQuestions(s).map((q) => [q.id, q]));
          return (
            <Section key={s.id} id={`rv-${s.id}`} title={`${s.title} — разбор`} note={timedOutNote(stage(s.id))}>
              {s.videoUrl ? (
                <div className="mt-4">
                  <VideoEmbed url={s.videoUrl} title={`Разбор: ${s.title}`} />
                </div>
              ) : null}
              {s.blocks.map((b) => (
                <div key={b.id} className="mt-6">
                  {b.title ? <h3 className={h3}>{b.title}</h3> : null}
                  {b.videoUrl ? (
                    <div className="mt-3">
                      <VideoEmbed url={b.videoUrl} title={`Разбор: ${b.title ?? s.title}`} />
                    </div>
                  ) : null}
                  {b.passage ? (
                    <details className="mt-3 border border-rule">
                      <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">Текст</summary>
                      <Markdown text={b.passage} className="max-w-[68ch] border-t border-rule px-4 py-4 text-small" />
                    </details>
                  ) : null}
                  {b.groups.map((g) => (
                    <div key={g.id} className="mt-6">
                      <div className="border-l-[3px] border-rule-strong bg-surface-2 px-4 py-3 text-small text-muted">
                        <Markdown text={g.instructions} />
                      </div>
                      <ol className="divide-y divide-rule border-b border-rule">
                        {g.questions.map((q) => (
                          <QuestionReview key={q.id} q={resolved.get(q.id) ?? q} answers={answers} />
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              ))}
            </Section>
          );
        })}
    </>
  );
}

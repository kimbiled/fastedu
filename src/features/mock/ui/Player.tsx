"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { beginStageAction, finishStageAction, saveAnswersAction, saveFlagsAction } from "../actions";
import type { ClientBlock, ClientGroup, ClientQuestion, ClientStage, StageIntro, StageKey } from "../types";
import { CdExam } from "./CdExam";
import { ExamSettings, SatFormulas, SidePanel, usePref, writePref, type ExamContrast, type ExamSize } from "./ExamTools";
import { PassageText } from "./Highlighter";
import { Markdown } from "./Markdown";
import { isAnswered, QuestionInput } from "./QuestionInput";
import { SpeakingView, type LiveOption } from "./Speaking";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export type PlayerProps = {
  attemptId: string;
  testTitle: string;
  stage: { key: StageKey; label: string; index: number; total: number; minutes: number; deadline?: string };
  /** Время сервера на момент рендера — от него считается таймер. */
  serverNow: string;
  /** null — раздел ещё не начат: задания придут в ответе beginStageAction. */
  content: ClientStage | null;
  intro: StageIntro;
  answers: Record<string, unknown>;
  audioPlayed: string[];
  nextLabel?: string;
  exitHref: string;
  /** Флажки «вернуться позже» этого раздела из attempt.state — переживают перезагрузку. */
  flags?: string[];
  theme?: "paper" | "board";
  /** Живой AI-экзаменатор в Speaking (решает сервер: liveExaminerMode). */
  speakingLive?: LiveOption;
  /** Имя ученика — в шапке IELTS Listening/Reading, как на компьютерном экзамене. */
  candidate?: string;
};

/** Переход к вопросу из навигатора или экрана сдачи: n растёт, чтобы повторный переход сработал. */
type Jump = { id: string; n: number } | null;

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const btn =
  "inline-flex min-h-10 items-center justify-center gap-2 px-4 text-small font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimary = `${btn} bg-blue text-white hover:bg-blue-deep`;
const btnLine = `${btn} border border-rule-strong bg-ink-2 text-chalk hover:border-chalk`;

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

const qLabel = (q: ClientQuestion) =>
  q.type === "multi_choice" && (q.pick ?? 1) > 1 ? `${q.number}–${q.number + (q.pick ?? 1) - 1}` : String(q.number);

export function Player(p: PlayerProps) {
  const router = useRouter();
  const { attemptId, stage } = p;
  const [answers, setAnswers] = useState<Record<string, unknown>>(p.answers);
  const [deadline, setDeadline] = useState(p.stage.deadline);
  const [content, setContent] = useState<ClientStage | null>(p.content);
  const [now, setNow] = useState<number | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tick, setTick] = useState(0);
  const [flags, setFlags] = useState<string[]>(p.flags ?? []);
  const [current, setCurrent] = useState<string | undefined>();
  const [jump, setJump] = useState<Jump>(null);
  const sizeRaw = usePref("exam:size");
  const contrastRaw = usePref("exam:contrast");
  const size: ExamSize = sizeRaw === "lg" || sizeRaw === "xl" ? sizeRaw : "md";
  const contrast: ExamContrast = contrastRaw === "high" ? "high" : "normal";
  const [hideTimer, setHideTimer] = useState(false);
  const [formulas, setFormulas] = useState(false);

  const offset = useRef(0);
  const pending = useRef<Record<string, unknown>>({});
  const finishing = useRef(false);

  // Часы, сверенные с сервером
  useEffect(() => {
    offset.current = Date.parse(p.serverNow) - Date.now();
    const t = () => setNow(Date.now() + offset.current);
    t();
    const i = setInterval(t, 500);
    return () => clearInterval(i);
  }, [p.serverNow]);

  const flush = useCallback(async () => {
    const patch = pending.current;
    if (!Object.keys(patch).length || finishing.current) return;
    pending.current = {};
    setSave("saving");
    const r = await saveAnswersAction(attemptId, stage.key, patch);
    if (r.ok) {
      setSave(Object.keys(pending.current).length ? "dirty" : "saved");
      setError(null);
    } else {
      pending.current = { ...patch, ...pending.current };
      setSave("error");
      setError(r.error);
      if (/истекло|закрыт|сдана/.test(r.error)) router.refresh();
      else setTimeout(() => setTick((x) => x + 1), 4000);
    }
  }, [attemptId, stage.key, router]);

  // Автосохранение: 800 мс после последнего изменения
  useEffect(() => {
    if (!tick) return;
    const t = setTimeout(() => void flush(), 800);
    return () => clearTimeout(t);
  }, [tick, flush]);

  const setAnswer = useCallback((id: string, v: unknown) => {
    setCurrent(id);
    setAnswers((a) => ({ ...a, [id]: v }));
    pending.current[id] = v;
    setSave("dirty");
    setTick((x) => x + 1);
  }, []);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    setConfirm(false);
    const patch = pending.current;
    pending.current = {};
    const r = await finishStageAction(attemptId, stage.key, patch);
    if (!r.ok) {
      pending.current = { ...patch, ...pending.current };
      finishing.current = false;
      setBusy(false);
      setError(r.error);
      return;
    }
    router.refresh();
  }, [attemptId, stage.key, router]);

  const remaining = deadline && now !== null ? Date.parse(deadline) - now : null;
  const expired = remaining !== null && remaining <= 0;
  useEffect(() => {
    if (expired) void finish();
  }, [expired, finish]);

  // Предупреждение при закрытии вкладки с несохранёнными ответами
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  async function begin() {
    setBusy(true);
    setError(null);
    const r = await beginStageAction(attemptId, stage.key);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      if (/закрыт|сдана/.test(r.error)) router.refresh();
      return;
    }
    offset.current = Date.parse(r.serverNow) - Date.now();
    setNow(Date.now() + offset.current);
    setContent(r.content);
    setDeadline(r.deadline);
  }

  const toggleFlag = useCallback((id: string) => {
    setCurrent(id);
    setFlags((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }, []);

  // Флажки сохраняются на сервере (attempt.state.flags) через 400 мс после изменения
  const flagsLoaded = useRef(true);
  useEffect(() => {
    if (flagsLoaded.current) {
      flagsLoaded.current = false;
      return;
    }
    const t = setTimeout(() => void saveFlagsAction(attemptId, stage.key, flags), 400);
    return () => clearTimeout(t);
  }, [flags, attemptId, stage.key]);

  // Размер текста и контраст — настройка этого браузера (localStorage)
  const pickSize = (v: ExamSize) => writePref("exam:size", v);
  const pickContrast = (v: ExamContrast) => writePref("exam:contrast", v);

  const goTo = useCallback((id: string) => {
    setCurrent(id);
    setJump((j) => ({ id, n: (j?.n ?? 0) + 1 }));
  }, []);

  const started = Boolean(deadline);
  const low = remaining !== null && remaining < 5 * 60_000;

  // Предупреждения за 10 и 5 минут до конца
  const bucket = remaining === null || !started ? null : remaining <= 5 * 60_000 ? 5 : remaining <= 10 * 60_000 ? 10 : null;
  // Переход через порог ловим при рендере (без эффекта): плашка висит 8 секунд
  const [lastBucket, setLastBucket] = useState(bucket);
  const [warnAt, setWarnAt] = useState<number | null>(null);
  if (bucket !== lastBucket) {
    setLastBucket(bucket);
    if (bucket !== null && now !== null) setWarnAt(now);
  }
  const warn = bucket !== null && warnAt !== null && now !== null && now - warnAt < 8000 ? `Осталось ${bucket} минут` : null;

  const review = useMemo(() => (content ? reviewItems(content, answers) : null), [content, answers]);
  // Справочник формул — только Math цифрового SAT (не Mathematics NUET)
  const isMath = /^math\.m[12]$/.test(stage.key);

  const showTimer = !hideTimer || low;

  const submitDialog =
    confirm && review ? (
      <SubmitReview
        items={review}
        flags={flags}
        busy={busy}
        last={!p.nextLabel}
        en={stage.key === "listening" || stage.key === "reading"}
        onGo={(id) => {
          setConfirm(false);
          goTo(id);
        }}
        onClose={() => setConfirm(false)}
        onFinish={() => void finish()}
      />
    ) : null;

  // IELTS Listening и Reading — вид компьютерного экзамена (своя шапка, навигатор, маркер с заметками)
  if (stage.key === "listening" || stage.key === "reading")
    return (
      <CdExam
        attemptId={attemptId}
        testTitle={p.testTitle}
        candidate={p.candidate ?? ""}
        stage={stage}
        intro={p.intro}
        exitHref={p.exitHref}
        audioPlayed={p.audioPlayed}
        content={content && (content.kind === "listening" || content.kind === "reading") ? content : null}
        started={started}
        now={now}
        remaining={remaining}
        busy={busy}
        error={error}
        save={save}
        warnMinutes={warn ? bucket : null}
        answers={answers}
        setAnswer={setAnswer}
        flags={flags}
        toggleFlag={toggleFlag}
        current={current}
        setCurrent={setCurrent}
        jump={jump}
        onBegin={() => void begin()}
        onSubmit={() => setConfirm(true)}
        onFinish={() => void finish()}
      >
        {submitDialog}
      </CdExam>
    );

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-ink text-chalk"
      data-exam-size={size}
      data-contrast={contrast === "high" ? "high" : undefined}
    >
      {/* Верхняя полоса: раздел · таймер · настройки · завершить */}
      <header className="flex items-stretch border-b border-rule">
        <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-2 sm:px-6">
          <span className="truncate text-micro text-muted">{p.testTitle}</span>
          <span className="truncate font-[family-name:var(--font-display)] text-small font-bold">
            {stage.label}
            <span className="tnum ml-2 font-normal text-muted">
              {stage.index + 1}/{stage.total}
            </span>
          </span>
        </div>
        <div
          className={cx("flex items-center gap-2 border-l px-3 sm:gap-3 sm:px-5", low && started ? "border-alert bg-alert text-white" : "border-rule")}
          aria-live="off"
          data-tour="timer"
        >
          <span className="u-label hidden opacity-80 sm:inline">Осталось</span>
          {showTimer ? (
            <time className="tnum font-[family-name:var(--font-display)] text-h4 font-bold sm:text-h3" data-testid="timer">
              {started && remaining !== null ? fmt(remaining) : `${stage.minutes}:00`}
            </time>
          ) : (
            <span className="text-small text-muted">скрыто</span>
          )}
          {started && !low ? (
            <button
              type="button"
              onClick={() => setHideTimer((x) => !x)}
              className="hidden min-h-9 px-1 text-micro text-muted underline-offset-4 hover:text-chalk hover:underline md:inline"
            >
              {hideTimer ? "Показать" : "Скрыть"}
            </button>
          ) : null}
        </div>
        <div className="hidden items-center border-l border-rule px-4 text-micro text-muted lg:flex" role="status" data-testid="save-status">
          {save === "saving" ? "Сохраняем…" : save === "saved" ? "Сохранено" : save === "dirty" ? "Изменения…" : save === "error" ? "Не сохранено" : "Автосохранение"}
        </div>
        {started && isMath ? (
          <button
            type="button"
            aria-pressed={formulas}
            onClick={() => setFormulas((x) => !x)}
            className="hidden items-center border-l border-rule px-4 text-small transition-colors hover:bg-ink-2 aria-pressed:bg-ink-2 sm:flex"
          >
            Формулы
          </button>
        ) : null}
        <div className="flex items-stretch border-l border-rule">
          <ExamSettings size={size} setSize={pickSize} contrast={contrast} setContrast={pickContrast} theme={p.theme ?? "paper"} />
        </div>
        {started ? (
          <div className="flex items-center border-l border-rule px-2 sm:px-3">
            <button type="button" className={btnLine} onClick={() => setConfirm(true)} disabled={busy} data-testid="finish-stage" data-tour="finish">
              {busy ? "Завершаем…" : (
                <span>
                  Завершить<span className="hidden sm:inline"> раздел</span>
                </span>
              )}
            </button>
          </div>
        ) : null}
      </header>

      {warn ? (
        <div className="border-b border-alert bg-surface-2 px-4 py-2 text-small font-medium sm:px-6" role="status">
          {warn}. Ответы сохраняются автоматически.
        </div>
      ) : null}

      {error ? (
        <div className="border-b border-alert bg-surface-2 px-4 py-2 text-small sm:px-6" role="alert">
          {error}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        {!started || !content ? (
          <Intro p={p} busy={busy} onBegin={begin} />
        ) : content.kind === "listening" || content.kind === "reading" ? null : content.kind === "writing" ? (
          <WritingView content={content} answers={answers} setAnswer={setAnswer} jump={jump} />
        ) : content.kind === "speaking" ? (
          <SpeakingView
            content={content}
            attemptId={attemptId}
            answers={answers}
            onSaved={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))}
            live={p.speakingLive}
          />
        ) : content.kind === "exam" ? (
          <ExamView
            content={content}
            answers={answers}
            setAnswer={setAnswer}
            flags={flags}
            toggleFlag={toggleFlag}
            current={current}
            jump={jump}
            goTo={goTo}
            attemptId={attemptId}
          />
        ) : (
          <SatView
            content={content}
            answers={answers}
            setAnswer={setAnswer}
            flags={flags}
            toggleFlag={toggleFlag}
            current={current}
            jump={jump}
            goTo={goTo}
          />
        )}
        <SidePanel title="Справочник формул" open={formulas && isMath} onClose={() => setFormulas(false)}>
          <SatFormulas />
        </SidePanel>
      </div>

      {submitDialog}
    </div>
  );
}

/* ── Экран сдачи раздела: что без ответа, что отмечено ─────────── */

type ReviewItem = { id: string; label: string; answered: boolean; note?: string };

function reviewItems(c: ClientStage, answers: Record<string, unknown>): ReviewItem[] {
  const qs = (list: ClientQuestion[]) => list.map((q) => ({ id: q.id, label: qLabel(q), answered: isAnswered(answers[q.id]) }));
  switch (c.kind) {
    case "listening":
      return qs(c.parts.flatMap((p) => p.groups.flatMap((g) => g.questions)));
    case "reading":
      return qs(c.passages.flatMap((p) => p.groups.flatMap((g) => g.questions)));
    case "sat":
      return qs(c.questions);
    case "exam":
      return qs(c.blocks.flatMap((b) => b.groups.flatMap((g) => g.questions)));
    case "writing":
      return c.tasks.map((t) => {
        const n = words(String(answers[t.id] ?? ""));
        return {
          id: t.id,
          label: t.kind === "task1" ? "Task 1" : "Task 2",
          answered: n > 0,
          note: n >= t.minWords ? `${n} слов` : `${n} из ${t.minWords} слов`,
        };
      });
    case "speaking":
      return c.parts.map((p) => ({ id: p.id, label: `Part ${p.part}`, answered: isSaved(answers[p.id]) }));
  }
}

const isSaved = (v: unknown) => Boolean(v && typeof v === "object" && "audioKey" in (v as object));

function SubmitReview({
  items,
  flags,
  busy,
  last,
  en = false,
  onGo,
  onClose,
  onFinish,
}: {
  items: ReviewItem[];
  flags: string[];
  busy: boolean;
  last: boolean;
  /** IELTS Listening/Reading: интерфейс экзамена на английском. */
  en?: boolean;
  onGo: (id: string) => void;
  onClose: () => void;
  onFinish: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  const missing = items.filter((i) => !i.answered);
  const flagged = items.filter((i) => flags.includes(i.id));
  const done = items.length - missing.length;
  const chip = "tnum inline-flex min-h-9 min-w-9 items-center justify-center border border-rule-strong bg-ink-2 px-2 text-small hover:border-chalk";

  return (
    <div className="fixed inset-0 z-[97] flex items-end justify-center bg-[rgb(10_12_17/0.6)] sm:items-center" data-veil>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-title"
        data-sheet
        className="w-full max-w-lg border border-rule-strong bg-ink-2 text-chalk"
      >
        <div className="border-b border-rule px-5 py-4 sm:px-6">
          <h2 id="submit-title" className="font-[family-name:var(--font-display)] text-h4 font-bold">
            {en ? (last ? "Submit the test?" : "Finish this section?") : last ? "Сдать тест?" : "Завершить раздел?"}
          </h2>
          <p className="tnum mt-1 text-small text-muted">
            {en
              ? `Answered ${done} of ${items.length}. ${last ? "You can't change your answers after submitting." : "You won't be able to return to this section."}`
              : `Отвечено ${done} из ${items.length}. ${last ? "После сдачи изменить ответы нельзя." : "Вернуться в этот раздел будет нельзя."}`}
          </p>
        </div>
        <div className="max-h-[50vh] space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          {missing.length ? (
            <div>
              <h3 className="text-small font-medium">
                <span className="tnum text-alert-text">{missing.length}</span> {en ? "not answered" : "без ответа"}
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {missing.map((i) => (
                  <button key={i.id} type="button" className={chip} onClick={() => onGo(i.id)} aria-label={en ? `Go to question ${i.label}` : `Перейти к ${i.label}`}>
                    {i.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-small">{en ? "All questions are answered." : "Ответы есть на все вопросы."}</p>
          )}
          {flagged.length ? (
            <div>
              <h3 className="text-small font-medium">
                <span className="tnum">{flagged.length}</span> {en ? "marked for review" : "отмечено, чтобы вернуться"}
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {flagged.map((i) => (
                  <button key={i.id} type="button" className={cx(chip, "relative")} onClick={() => onGo(i.id)} aria-label={en ? `Go to question ${i.label}` : `Перейти к ${i.label}`}>
                    {i.label}
                    <FlagCorner />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {items.some((i) => i.note) ? (
            <ul className="divide-y divide-rule border-y border-rule text-small">
              {items.map((i) => (
                <li key={i.id} className="tnum flex justify-between py-2">
                  <span>{i.label}</span>
                  <span className="text-muted">{i.note}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-rule px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button type="button" className={cx(btnLine, "min-h-11")} onClick={onFinish} disabled={busy}>
            {busy ? (en ? "Submitting…" : "Завершаем…") : en ? (last ? "Submit test" : "Finish section") : last ? "Сдать тест" : "Завершить раздел"}
          </button>
          <button ref={back} type="button" className={cx(btnPrimary, "min-h-11")} onClick={onClose}>
            {en ? "Back to questions" : "Вернуться к вопросам"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Экран перед началом раздела ───────────────────────────────── */

function Intro({ p, busy, onBegin }: { p: PlayerProps; busy: boolean; onBegin: () => void }) {
  const c = p.intro;
  const rules: string[] = [];
  if (c.kind === "listening")
    rules.push(
      "Аудио звучит один раз. Перемотки и паузы нет — как на экзамене.",
      "Отвечайте по ходу прослушивания. После аудио есть 2 минуты, чтобы проверить ответы.",
    );
  if (c.kind === "reading") rules.push("Текст слева, вопросы справа. Порядок ответов — любой.");
  if (c.kind === "writing")
    rules.push(
      "Task 1 — не меньше 150 слов, около 20 минут. Task 2 — не меньше 250 слов, около 40 минут.",
      "Между заданиями можно переключаться. Счётчик слов — под полем.",
    );
  if (c.kind === "speaking")
    rules.push(
      "Нужен микрофон: браузер спросит разрешение.",
      p.speakingLive
        ? "Можно пройти все части с живым AI-экзаменатором (лучше в наушниках) или записать каждую часть отдельно. Part 2: минута на подготовку, затем до 2 минут речи."
        : "Каждая часть записывается отдельно. Part 2: минута на подготовку, затем до 2 минут речи.",
      "Записи проверяются после сдачи; оценка появится позже.",
    );
  if (c.kind === "sat")
    rules.push(
      `${c.questionCount ?? 0} вопросов. Внутри модуля можно возвращаться к любому вопросу и отмечать вопросы для проверки.`,
      c.module === 1
        ? "Второй модуль подбирается по результату первого: сложнее или легче."
        : "Это второй модуль секции. После него вернуться к первому нельзя.",
    );
  if (c.kind === "exam")
    rules.push(
      `${c.questionCount ?? 0} заданий. Внутри раздела можно возвращаться к любому заданию и отмечать задания для проверки.`,
      ...(c.rules ?? []),
    );
  rules.push("Ответы сохраняются автоматически. Время идёт на сервере: если закрыть вкладку, таймер не остановится.");

  return (
    <div className="exam-zoom mx-auto flex h-full max-w-2xl flex-col justify-center overflow-y-auto px-5 py-10">
      <p className="u-label text-muted tnum">
        Раздел {p.stage.index + 1} из {p.stage.total}
      </p>
      <h1 className="u-display mt-3 text-h2">{p.stage.label}</h1>
      <p className="tnum mt-4 text-lead">
        Время: <strong>{p.stage.minutes} мин</strong>
      </p>
      <ul className="mt-6 space-y-3 border-t border-rule pt-6 text-body">
        {rules.map((r) => (
          <li key={r} className="flex gap-3">
            <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-blue" />
            {r}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className={`${btnPrimary} min-h-12 px-6`} onClick={onBegin} disabled={busy} data-testid="begin-stage">
          {busy ? "Запускаем…" : "Начать раздел"}
        </button>
        <a href={p.exitHref} className={`${btnLine} min-h-12 px-6`}>
          Выйти, начну позже
        </a>
      </div>
    </div>
  );
}

/* ── Общие куски ────────────────────────────────────────────────── */

type QProps = {
  answers: Record<string, unknown>;
  setAnswer: (id: string, v: unknown) => void;
  flags: string[];
  toggleFlag: (id: string) => void;
  current?: string;
  jump: Jump;
  goTo: (id: string) => void;
};

/** Уголок «отмечен» — тот же знак в навигаторе, на вопросе и на экране сдачи. */
function FlagCorner() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-0 right-0 size-0 border-t-[11px] border-l-[11px] border-t-alert-text border-l-transparent"
    />
  );
}

function FlagButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? "Снять отметку" : "Отметить, чтобы вернуться"}
      data-tour="flag"
      className={cx(
        "relative inline-flex min-h-9 shrink-0 items-center gap-2 border px-2.5 text-micro font-medium transition-colors duration-150",
        on ? "border-alert-text text-alert-text" : "border-transparent text-muted hover:border-rule-strong hover:text-chalk",
      )}
    >
      <svg aria-hidden viewBox="0 0 12 12" className="size-3">
        <path d="M2 1v10M2 1.5h7l-1.6 2.5L9 6.5H2" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" />
      </svg>
      <span className="hidden sm:inline">{on ? "Отмечен" : "Отметить"}</span>
    </button>
  );
}

/**
 * Навигатор по вопросам. Три состояния: есть ответ — синяя заливка;
 * текущий — толстая рамка; отмечен — красный уголок. Части — отдельными группами.
 */
function Navigator({
  sections,
  answers,
  flags,
  current,
  onGo,
}: {
  sections: { label?: string; questions: ClientQuestion[] }[];
  answers: Record<string, unknown>;
  flags: string[];
  current?: string;
  onGo: (q: ClientQuestion) => void;
}) {
  const all = sections.flatMap((s) => s.questions);
  const done = all.filter((q) => isAnswered(answers[q.id])).length;
  return (
    <nav aria-label="Вопросы" className="border-t border-rule bg-ink" data-tour="navigator">
      <div className="flex items-center gap-3 px-3 py-2 sm:gap-4 sm:px-6">
        <span className="tnum shrink-0 text-micro text-muted">
          <span className="hidden sm:inline">Отвечено </span>
          {done}/{all.length}
        </span>
        <div className="scroll-x-hint flex flex-1 items-center gap-1 overflow-x-auto py-1.5 [--hint:var(--color-ink)]">
          {sections.map((s, si) => (
            <div key={si} className="flex shrink-0 items-center gap-1">
              {s.label && sections.length > 1 ? (
                <span className={cx("u-label shrink-0 pr-1 text-muted", si > 0 && "ml-3 border-l border-rule pl-3")}>{s.label}</span>
              ) : null}
              {s.questions.map((q) => {
                const a = isAnswered(answers[q.id]);
                const f = flags.includes(q.id);
                const cur = current === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onGo(q)}
                    aria-label={`Вопрос ${qLabel(q)}${a ? ", есть ответ" : ", без ответа"}${f ? ", отмечен" : ""}`}
                    aria-current={cur ? "step" : undefined}
                    className={cx(
                      "tnum relative h-9 min-w-9 shrink-0 px-1.5 text-small transition-colors duration-150",
                      a ? "bg-blue text-white" : "border border-rule-strong bg-ink-2 text-chalk hover:border-chalk",
                      cur && "font-bold shadow-[inset_0_0_0_3px_var(--color-chalk)]",
                    )}
                  >
                    {qLabel(q)}
                    {f ? <FlagCorner /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="hidden items-center gap-5 border-t border-rule px-6 py-1.5 text-micro text-muted md:flex" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="size-3 bg-blue" /> есть ответ</span>
        <span className="flex items-center gap-1.5"><span className="size-3 border border-rule-strong bg-ink-2" /> без ответа</span>
        <span className="flex items-center gap-1.5"><span className="size-3 shadow-[inset_0_0_0_2px_var(--color-chalk)]" /> текущий</span>
        <span className="relative flex items-center gap-1.5"><span className="relative size-3 border border-rule-strong"><FlagCorner /></span> отмечен</span>
      </div>
    </nav>
  );
}

function Tabs({ items, active, onPick }: { items: { id: string; label: string }[]; active: string; onPick: (id: string) => void }) {
  if (items.length < 2) return null;
  return (
    <div role="tablist" className="flex overflow-x-auto border-b border-rule">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={active === it.id}
          onClick={() => onPick(it.id)}
          className={cx(
            "shrink-0 border-r border-rule px-5 py-3 text-small transition-colors duration-150",
            active === it.id ? "bg-ink-2 font-medium text-chalk shadow-[inset_0_-3px_0_var(--color-blue)]" : "text-muted hover:text-chalk",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** Реакция вида на переход из навигатора или экрана сдачи. */
function useJump(jump: Jump, go: (id: string) => void) {
  const seen = useRef(jump?.n ?? 0);
  useEffect(() => {
    if (!jump || jump.n === seen.current) return;
    seen.current = jump.n;
    go(jump.id);
  }, [jump, go]);
}


/* ── Writing ────────────────────────────────────────────────────── */

const words = (s: string) => (s.trim().match(/[^\s]+/g) ?? []).length;

function WritingView({
  content,
  answers,
  setAnswer,
  jump,
}: {
  content: Extract<ClientStage, { kind: "writing" }>;
  answers: Record<string, unknown>;
  setAnswer: (id: string, v: unknown) => void;
  jump: Jump;
}) {
  const [task, setTask] = useState(content.tasks[0]?.id ?? "");
  const go = useCallback((id: string) => {
    setTask(id);
    setTimeout(() => document.getElementById(`essay-${id}`)?.focus(), 30);
  }, []);
  useJump(jump, go);
  const cur = content.tasks.find((t) => t.id === task) ?? content.tasks[0];
  if (!cur) return null;
  const text = typeof answers[cur.id] === "string" ? (answers[cur.id] as string) : "";
  const n = words(text);
  return (
    <div className="flex h-full flex-col">
      <Tabs
        items={content.tasks.map((t) => ({ id: t.id, label: `${t.kind === "task1" ? "Task 1" : "Task 2"} · ${words(String(answers[t.id] ?? ""))} сл.` }))}
        active={cur.id}
        onPick={setTask}
      />
      <div className="grid min-h-0 flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
        <article className="exam-zoom max-h-[40vh] overflow-y-auto border-b border-rule px-4 py-6 sm:px-5 lg:max-h-none lg:border-r lg:border-b-0 lg:px-8">
          <h2 className="font-[family-name:var(--font-display)] text-h3 font-bold">{cur.kind === "task1" ? "Writing Task 1" : "Writing Task 2"}</h2>
          <p className="tnum mt-2 text-small text-muted">
            Около {cur.recommendedMinutes} минут · не меньше {cur.minWords} слов
          </p>
          <Markdown text={cur.prompt} className="mt-5 max-w-[68ch] text-body" />
          {cur.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- картинка задания из файла теста, размеры неизвестны
            <img src={cur.imageUrl} alt="Иллюстрация к заданию" className="mt-5 max-w-full border border-rule" />
          ) : null}
        </article>
        <div className="flex min-h-0 flex-col px-4 py-6 sm:px-5 lg:px-8">
          <label htmlFor={`essay-${cur.id}`} className="u-label text-muted">
            Ваш ответ
          </label>
          <textarea
            id={`essay-${cur.id}`}
            key={cur.id}
            value={text}
            onChange={(e) => setAnswer(cur.id, e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            style={{ fontSize: "calc(1rem * var(--exam-scale, 1))" }}
            className="mt-2 min-h-60 w-full flex-1 resize-none border border-rule-strong bg-ink-2 px-4 py-3 text-body leading-[1.7] text-chalk focus:border-focus focus:outline-none field-focus"
          />
          <p className="tnum mt-2 text-small" data-testid="word-count">
            Слов: <strong>{n}</strong>
            <span className={cx("ml-2", n >= cur.minWords ? "text-success-text" : "text-muted")}>
              {n >= cur.minWords ? "· минимум набран" : `· нужно ещё ${cur.minWords - n}`}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Digital SAT: по одному вопросу ─────────────────────────────── */

function SatView({ content, answers, setAnswer, flags, toggleFlag, current, jump, goTo }: QProps & { content: Extract<ClientStage, { kind: "sat" }> }) {
  const qs = content.questions;
  const idx = Math.max(0, qs.findIndex((x) => x.id === current));
  const [i, setI] = useState(idx);
  const go = useCallback((id: string) => setI(Math.max(0, qs.findIndex((y) => y.id === id))), [qs]);
  useJump(jump, go);
  const q = qs[i];
  if (!q) return null;
  const step = (d: number) => {
    const n = Math.min(qs.length - 1, Math.max(0, i + d));
    setI(n);
    goTo(qs[n].id);
  };
  const twoPane = Boolean(q.stimulus || q.imageUrl);
  const body: ReactNode = (
    <div className="exam-zoom">
      <div className="flex items-center justify-between gap-3 border-b border-rule pb-3">
        <span className="tnum inline-flex h-8 min-w-8 items-center justify-center bg-chalk px-2 font-[family-name:var(--font-display)] text-small font-bold text-ink">
          {q.number}
        </span>
        <FlagButton on={flags.includes(q.id)} onClick={() => toggleFlag(q.id)} />
      </div>
      <div className="mt-5" id={`q-${q.id}`}>
        <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
      </div>
    </div>
  );
  return (
    <div className="flex h-full flex-col">
      {twoPane ? (
        <div className="grid min-h-0 flex-1 grid-rows-2 lg:grid-cols-2 lg:grid-rows-1">
          <article className="min-h-0 overflow-y-auto border-b border-rule px-4 py-6 sm:px-5 lg:border-r lg:border-b-0 lg:px-8">
            <div className="exam-zoom">
              {q.stimulus ? <Markdown text={q.stimulus} className="max-w-[68ch] text-body leading-[1.7]" /> : null}
              {q.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- иллюстрация из файла теста
                <img src={q.imageUrl} alt="Иллюстрация к вопросу" className="mt-4 max-w-full border border-rule bg-white" />
              ) : null}
            </div>
          </article>
          <div className="min-h-0 overflow-y-auto px-4 py-6 sm:px-5 lg:px-8">{body}</div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl px-4 py-6 sm:px-5">{body}</div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-rule px-3 py-2 sm:px-6">
        <button type="button" className={btnLine} onClick={() => step(-1)} disabled={i === 0}>
          ← Назад
        </button>
        <span className="tnum text-small text-muted">
          Вопрос {i + 1} из {qs.length}
        </span>
        <button type="button" className={btnPrimary} onClick={() => step(1)} disabled={i === qs.length - 1}>
          Далее →
        </button>
      </div>
      <Navigator
        sections={[{ questions: qs }]}
        answers={answers}
        flags={flags}
        current={q.id}
        onGo={(x) => {
          go(x.id);
          goTo(x.id);
        }}
      />
    </div>
  );
}

/* ── NUET, английский ЕНТ: по одному заданию, текст или стимул слева ── */

type ExamItem = { q: ClientQuestion; block: ClientBlock; group: ClientGroup };

function ExamView({
  content,
  answers,
  setAnswer,
  flags,
  toggleFlag,
  current,
  jump,
  goTo,
  attemptId,
}: QProps & { content: Extract<ClientStage, { kind: "exam" }>; attemptId: string }) {
  const items = useMemo<ExamItem[]>(
    () => content.blocks.flatMap((block) => block.groups.flatMap((group) => group.questions.map((q) => ({ q, block, group })))),
    [content],
  );
  const [i, setI] = useState(() => Math.max(0, items.findIndex((x) => x.q.id === current)));
  // На телефоне общий текст блока и задание — вкладками (как в Reading)
  const [pane, setPane] = useState<"text" | "questions">("questions");
  const go = useCallback(
    (id: string) => {
      setI(Math.max(0, items.findIndex((y) => y.q.id === id)));
      setPane("questions");
    },
    [items],
  );
  useJump(jump, go);
  const it = items[i];
  if (!it) return null;
  const { q, block, group } = it;
  const step = (d: number) => {
    const n = Math.min(items.length - 1, Math.max(0, i + d));
    setI(n);
    goTo(items[n].q.id);
  };
  const shared = Boolean(block.passage || block.imageUrl);
  const own = Boolean(q.stimulus || q.imageUrl);
  const twoPane = shared || own;
  const seg = (on: boolean) =>
    cx("flex-1 py-2.5 text-small transition-colors", on ? "bg-chalk font-medium text-ink" : "text-muted hover:text-chalk");

  const left = (
    <div className="exam-zoom">
      {block.title ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-[family-name:var(--font-display)] text-h4 font-bold">{block.title}</h2>
          <span className="text-micro text-muted">Выделите фрагмент, чтобы отметить маркером</span>
        </div>
      ) : (
        <p className="text-micro text-muted">Выделите фрагмент, чтобы отметить маркером</p>
      )}
      <div className="mt-4" data-testid="passage">
        {shared ? (
          <>
            {block.passage ? <PassageText key={block.id} storageKey={`hl:${attemptId}:${block.id}`} text={block.passage} /> : null}
            {block.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- иллюстрация из файла теста
              <img src={block.imageUrl} alt="Иллюстрация к заданиям" className="mt-4 max-w-full border border-rule bg-white" />
            ) : null}
          </>
        ) : null}
        {own ? (
          <div className={cx(shared && "mt-6 border-t border-rule pt-6")}>
            {q.stimulus ? <PassageText key={q.id} storageKey={`hl:${attemptId}:${q.id}`} text={q.stimulus} /> : null}
            {q.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- иллюстрация из файла теста
              <img src={q.imageUrl} alt="Иллюстрация к заданию" className="mt-4 max-w-full border border-rule bg-white" />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  const body: ReactNode = (
    <div className="exam-zoom">
      <div className="border-l-[3px] border-blue bg-surface-2 px-4 py-3 text-small">
        <Markdown text={group.instructions} />
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-b border-rule pb-3">
        <span className="tnum inline-flex h-8 min-w-8 items-center justify-center bg-chalk px-2 font-[family-name:var(--font-display)] text-small font-bold text-ink">
          {q.number}
        </span>
        <FlagButton on={flags.includes(q.id)} onClick={() => toggleFlag(q.id)} />
      </div>
      <div className="mt-5" id={`q-${q.id}`}>
        <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      {twoPane ? (
        <>
          {shared ? (
            <div role="tablist" aria-label="Текст или задание" className="flex border-b border-rule lg:hidden">
              <button type="button" role="tab" aria-selected={pane === "text"} className={seg(pane === "text")} onClick={() => setPane("text")}>
                Текст
              </button>
              <button type="button" role="tab" aria-selected={pane === "questions"} className={seg(pane === "questions")} onClick={() => setPane("questions")}>
                Задание
              </button>
            </div>
          ) : null}
          {/* key: без общего текста каждое задание открывается с начала стимула (иначе на телефоне остаётся прокрутка прошлого) */}
          <div
            key={shared ? block.id : q.id}
            className={cx("min-h-0 flex-1 lg:grid lg:grid-cols-2 lg:grid-rows-1", shared ? "grid grid-rows-1" : "overflow-y-auto lg:overflow-hidden")}
          >
            <article
              className={cx(
                "min-h-0 px-4 py-6 sm:px-5 lg:overflow-y-auto lg:border-r lg:border-rule lg:px-8",
                shared ? cx("overflow-y-auto", pane !== "text" && "max-lg:hidden") : "border-b border-rule lg:border-b-0",
              )}
            >
              {left}
            </article>
            <div
              key={q.id}
              className={cx("min-h-0 px-4 py-6 sm:px-5 lg:overflow-y-auto lg:px-8", shared && cx("overflow-y-auto", pane !== "questions" && "max-lg:hidden"))}
            >
              {body}
            </div>
          </div>
        </>
      ) : (
        <div key={q.id} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl px-4 py-6 sm:px-5">{body}</div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-rule px-3 py-2 sm:px-6">
        <button type="button" className={btnLine} onClick={() => step(-1)} disabled={i === 0}>
          ← Назад
        </button>
        <span className="tnum text-small text-muted">
          Задание {i + 1} из {items.length}
        </span>
        <button type="button" className={btnPrimary} onClick={() => step(1)} disabled={i === items.length - 1}>
          Далее →
        </button>
      </div>
      <Navigator
        sections={content.blocks.map((b, bi) => ({ label: b.title ?? `Блок ${bi + 1}`, questions: b.groups.flatMap((g) => g.questions) }))}
        answers={answers}
        flags={flags}
        current={q.id}
        onGo={(x) => {
          go(x.id);
          goTo(x.id);
        }}
      />
    </div>
  );
}

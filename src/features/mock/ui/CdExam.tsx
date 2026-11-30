"use client";

import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { markAudioPlayedAction } from "../actions";
import type { ClientGroup, ClientQuestion, ClientStage, StageIntro, StageKey } from "../types";
import { CdGroup } from "./CdQuestions";
import { Markable } from "./CdMarks";
import { usePref, writePref } from "./ExamTools";
import { Markdown } from "./Markdown";
import { isAnswered } from "./QuestionInput";

/**
 * IELTS Listening и Reading в виде компьютерного экзамена: белый экран, шапка с
 * таймером «NN minutes left», серая полоса части, текст и вопросы рядом с
 * перетаскиваемой границей, маркер и заметки, навигатор частей внизу.
 * Интерфейс на английском, как на экзамене. Логотипов экзамена нет — только
 * название нашего теста и имя ученика.
 *
 * Логика (автосохранение, таймер сервера, флажки, сдача) — в Player; здесь только вид.
 */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Contrast = "bw" | "wb" | "yb";
type Size = "md" | "lg" | "xl";
type Jump = { id: string; n: number } | null;
type Part = { id: string; title: string; audioUrl?: string; text?: string; groups: ClientGroup[] };
type CdContent = Extract<ClientStage, { kind: "listening" | "reading" }>;

export type CdExamProps = {
  attemptId: string;
  testTitle: string;
  candidate: string;
  stage: { key: StageKey; label: string; minutes: number };
  intro: StageIntro;
  exitHref: string;
  audioPlayed: string[];
  content: CdContent | null;
  started: boolean;
  /** Время сервера (мс), null до первого тика. */
  now: number | null;
  remaining: number | null;
  busy: boolean;
  error: string | null;
  save: "idle" | "dirty" | "saving" | "saved" | "error";
  warnMinutes: number | null;
  answers: Record<string, unknown>;
  setAnswer: (id: string, v: unknown) => void;
  flags: string[];
  toggleFlag: (id: string) => void;
  current?: string;
  setCurrent: (id: string) => void;
  jump: Jump;
  onBegin: () => void;
  onSubmit: () => void;
  onFinish: () => void;
  /** Диалог сдачи раздела (рисует Player). */
  children?: ReactNode;
};

const REVIEW_MS = 2 * 60_000;

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function timeLeft(ms: number) {
  if (ms > 5 * 60_000) {
    const m = Math.ceil(ms / 60_000);
    return `${m} minutes left`;
  }
  return `${mmss(ms)} left`;
}

/** Сколько номеров у вопроса: «Choose TWO letters» занимает два номера. */
const numbersOf = (q: ClientQuestion) => (q.type === "multi_choice" && !q.anyNumber ? Math.max(1, q.pick ?? 2) : 1);

function scrollToQuestion(id: string) {
  setTimeout(() => {
    const el = document.getElementById(`q-${id}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.querySelector<HTMLElement>("input, select, textarea")?.focus({ preventScroll: true });
  }, 40);
}

export function CdExam(p: CdExamProps) {
  const sizeRaw = usePref("exam:size");
  const size: Size = sizeRaw === "lg" || sizeRaw === "xl" ? sizeRaw : "md";
  const contrastRaw = usePref("cd:contrast");
  const contrast: Contrast = contrastRaw === "wb" || contrastRaw === "yb" ? contrastRaw : "bw";
  const volRaw = usePref("cd:volume");
  const volume = volRaw !== null && Number.isFinite(Number(volRaw)) ? Math.min(1, Math.max(0, Number(volRaw))) : 0.8;
  const setVolume = (v: number) => writePref("cd:volume", String(v));
  const reviewRaw = usePref(`cd:review:${p.attemptId}`);
  const reviewEnd = reviewRaw ? Number(reviewRaw) : null;

  const listening = p.stage.key === "listening";
  const [hideTimer, setHideTimer] = useState(false);
  const [soundChecked, setSoundChecked] = useState(false);
  const [part, setPart] = useState(0);
  const [pane, setPane] = useState<"text" | "questions">("text");

  const parts = useMemo<Part[]>(() => {
    if (!p.content) return [];
    return p.content.kind === "listening"
      ? p.content.parts.map((x) => ({ id: x.id, title: x.title, audioUrl: x.audioUrl, groups: x.groups }))
      : p.content.passages.map((x) => ({ id: x.id, title: x.title, text: x.text, groups: x.groups }));
  }, [p.content]);
  const qPart = useMemo(() => new Map(parts.flatMap((pt, i) => pt.groups.flatMap((g) => g.questions.map((q) => [q.id, i] as const)))), [parts]);
  const flat = useMemo(() => parts.flatMap((pt) => pt.groups.flatMap((g) => g.questions)), [parts]);

  const { setCurrent } = p;
  const go = useCallback(
    (id: string) => {
      const i = qPart.get(id);
      if (i !== undefined) setPart(i);
      setPane("questions");
      setCurrent(id);
      scrollToQuestion(id);
    },
    [qPart, setCurrent],
  );

  // Переход с экрана сдачи (Player.goTo → jump)
  const seen = useRef(p.jump?.n ?? 0);
  useEffect(() => {
    if (!p.jump || p.jump.n === seen.current) return;
    seen.current = p.jump.n;
    go(p.jump.id);
  }, [p.jump, go]);

  // Listening: после аудио — 2 минуты на проверку, затем раздел сдаётся сам
  const reviewLeft = reviewEnd !== null && p.now !== null ? reviewEnd - p.now : null;
  const reviewOver = reviewLeft !== null && reviewLeft <= 0;
  const { onFinish } = p;
  useEffect(() => {
    if (reviewOver) onFinish();
  }, [reviewOver, onFinish]);

  const cur = parts[part];
  const partNums = cur ? cur.groups.flatMap((g) => g.questions.flatMap((q) => Array.from({ length: numbersOf(q) }, (_, k) => q.number + k))) : [];
  const range = partNums.length ? `${Math.min(...partNums)}–${Math.max(...partNums)}` : "";
  const low = p.remaining !== null && p.remaining <= 5 * 60_000;
  const showTimer = !hideTimer || low;
  const groupProps = { answers: p.answers, setAnswer: p.setAnswer, current: p.current, onFocusQ: setCurrent };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-ink text-chalk" data-cd={contrast} data-exam-size={size}>
      {/* Шапка: тест и ученик · таймер · громкость и настройки */}
      <header className="relative flex min-h-14 items-center gap-3 border-b border-rule-strong bg-ink-2 px-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-small font-bold">{p.testTitle}</p>
          <p className="truncate text-micro text-muted">
            {p.candidate ? `Candidate: ${p.candidate}` : p.stage.label}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 lg:absolute lg:left-1/2 lg:-translate-x-1/2" data-tour="timer" aria-live="off">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4 text-muted">
            <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 4.2V8l2.6 1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          {showTimer ? (
            <time
              data-testid="timer"
              className={cx("tnum text-small font-bold whitespace-nowrap sm:text-body", low && p.started && "cd-flash text-alert-text")}
            >
              {p.started && p.remaining !== null ? timeLeft(p.remaining) : `${p.stage.minutes} minutes`}
            </time>
          ) : (
            <span className="text-small text-muted">Timer hidden</span>
          )}
          {p.started && !low ? (
            <button
              type="button"
              onClick={() => setHideTimer((x) => !x)}
              className="hidden min-h-8 px-1 text-micro text-muted underline underline-offset-2 hover:text-chalk sm:inline"
            >
              {hideTimer ? "Show" : "Hide"}
            </button>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-2 sm:flex-1 sm:gap-4">
          {p.started ? (
            <span className="hidden text-micro text-muted xl:inline" role="status" data-testid="save-status">
              {p.save === "saving" ? "Saving…" : p.save === "saved" ? "Saved" : p.save === "dirty" ? "Saving…" : p.save === "error" ? "Not saved" : ""}
            </span>
          ) : null}
          {listening ? <Volume value={volume} onChange={setVolume} className="hidden sm:flex" /> : null}
          <Options size={size} contrast={contrast} />
        </div>
      </header>

      {p.warnMinutes ? (
        <div className="border-b border-rule-strong bg-surface-2 px-4 py-1.5 text-small font-bold sm:px-6" role="status">
          {p.warnMinutes} minutes left
        </div>
      ) : null}
      {p.error ? (
        <div className="border-b border-alert bg-surface-2 px-4 py-2 text-small sm:px-6" role="alert">
          {p.error}
        </div>
      ) : null}

      {/* Полоса части: номер и что сделать */}
      {p.started && cur ? (
        <div
          className={cx(
            "flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-b border-rule-strong px-4 py-2.5 sm:px-6",
            reviewLeft !== null && !reviewOver ? "bg-[var(--cd-warn)]" : "bg-surface-2",
          )}
        >
          {reviewLeft !== null ? (
            <p className="text-body" role="status">
              <b>Check your answers.</b> <span className="ml-1">The section ends automatically in </span>
              <b className="tnum">{mmss(reviewLeft)}</b>
            </p>
          ) : (
            <p className="text-body">
              <b>Part {part + 1}</b>
              <span className="ml-3">
                {listening ? "Listen and answer questions" : "Read the text and answer questions"} {range}.
              </span>
            </p>
          )}
          {listening ? (
            <ListeningAudio
              parts={parts}
              audioPlayed={p.audioPlayed}
              attemptId={p.attemptId}
              volume={volume}
              finished={reviewEnd !== null}
              onPartStart={(id) => {
                const i = parts.findIndex((x) => x.id === id);
                if (i >= 0) setPart(i);
              }}
              onAllDone={() => writePref(`cd:review:${p.attemptId}`, String((p.now ?? Date.now()) + REVIEW_MS))}
            />
          ) : null}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        {!p.started || !p.content ? (
          listening && !soundChecked ? (
            <SoundCheck volume={volume} setVolume={setVolume} onContinue={() => setSoundChecked(true)} />
          ) : (
            <CdIntro listening={listening} p={p} />
          )
        ) : cur && !listening ? (
          <CdReading key={cur.id} passage={cur} attemptId={p.attemptId} pane={pane} setPane={setPane} groupProps={groupProps} />
        ) : cur ? (
          <div className="h-full overflow-y-auto">
            <div className="exam-zoom mx-auto max-w-3xl px-4 py-6 sm:px-6">
              <Markable key={cur.id} storageKey={`hl:${p.attemptId}:${cur.id}:q`}>
                {cur.groups.map((g) => (
                  <CdGroup key={g.id} group={g} {...groupProps} />
                ))}
              </Markable>
            </div>
          </div>
        ) : null}
      </div>

      {p.started && p.content ? (
        <CdNav
          parts={parts}
          part={part}
          answers={p.answers}
          flags={p.flags}
          current={p.current}
          busy={p.busy}
          flat={flat}
          onPart={(i) => {
            setPart(i);
            const first = parts[i]?.groups[0]?.questions[0];
            if (first) setCurrent(first.id);
          }}
          onGo={go}
          toggleFlag={p.toggleFlag}
          onSubmit={p.onSubmit}
        />
      ) : null}

      {p.children}
    </div>
  );
}

/* ── Шапка: громкость и настройки ─────────────────────────────── */

function Volume({ value, onChange, className }: { value: number; onChange: (v: number) => void; className?: string }) {
  return (
    <label className={cx("items-center gap-2 text-muted", className)}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-4">
        <path d="M2 6h3l3.5-3v10L5 10H2z" fill="currentColor" />
        <path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.6a6 6 0 0 1 0 8.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
      </svg>
      <span className="sr-only">Volume</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-24 accent-[var(--color-focus)]"
      />
    </label>
  );
}

function Options({ size, contrast }: { size: Size; contrast: Contrast }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const row = (on: boolean) =>
    cx("flex min-h-10 w-full items-center gap-3 px-3 text-left text-small transition-colors", on ? "bg-[var(--cd-sel)] font-bold" : "hover:bg-surface-2");
  const dot = (on: boolean) => (
    <span aria-hidden className={cx("inline-flex size-4 items-center justify-center rounded-full border border-chalk")}>
      {on ? <span className="size-2 rounded-full bg-chalk" /> : null}
    </span>
  );
  return (
    <div className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((x) => !x)}
        className="inline-flex min-h-10 items-center gap-2 border border-transparent px-2 text-small hover:border-rule-strong aria-expanded:border-rule-strong"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4">
          <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <span className="hidden sm:inline">Options</span>
        <span className="sr-only sm:hidden">Options</span>
      </button>
      {open ? (
        <div
          ref={box}
          id={id}
          className="absolute top-full right-0 z-[96] mt-1 w-72 border border-rule-strong bg-ink-2 py-2 text-chalk shadow-[0_6px_20px_rgb(0_0_0/0.18)] max-sm:fixed max-sm:inset-x-2 max-sm:top-14 max-sm:w-auto"
        >
          <p className="px-3 pt-1 pb-1.5 text-micro font-bold tracking-wide uppercase">Contrast</p>
          <div role="radiogroup" aria-label="Contrast">
            {(
              [
                ["bw", "Black on white", "#fff", "#000"],
                ["wb", "White on black", "#000", "#fff"],
                ["yb", "Yellow on black", "#000", "#ff0"],
              ] as const
            ).map(([v, label, bg, fg]) => (
              <button key={v} type="button" role="radio" aria-checked={contrast === v} onClick={() => writePref("cd:contrast", v)} className={row(contrast === v)}>
                {dot(contrast === v)}
                <span aria-hidden className="inline-flex h-6 w-8 items-center justify-center border border-rule-strong text-micro font-bold" style={{ background: bg, color: fg }}>
                  Aa
                </span>
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 border-t border-rule px-3 pt-3 pb-1.5 text-micro font-bold tracking-wide uppercase">Text size</p>
          <div role="radiogroup" aria-label="Text size">
            {(
              [
                ["md", "Standard"],
                ["lg", "Large"],
                ["xl", "Extra large"],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={size === v} onClick={() => writePref("exam:size", v)} className={row(size === v)}>
                {dot(size === v)}
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ── До начала: проверка звука и инструкция ───────────────────── */

function SoundCheck({ volume, setVolume, onContinue }: { volume: number; setVolume: (v: number) => void; onContinue: () => void }) {
  const [played, setPlayed] = useState(false);
  function beep() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t = ctx.currentTime;
    // Короткая мелодия из трёх нот — громкость как у ползунка
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const s = t + i * 0.35;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.3 * volume, s + 0.04);
      g.gain.linearRampToValueAtTime(0, s + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(s);
      o.stop(s + 0.65);
    });
    setTimeout(() => void ctx.close(), 1600);
    setPlayed(true);
  }
  return (
    <div className="h-full overflow-y-auto">
      <div className="exam-zoom mx-auto max-w-xl px-5 py-12">
        <h1 className="text-h3 font-bold">Test sound</h1>
        <p className="mt-4 text-body">Put on your headphones and click the Play sound button to play a sample sound.</p>
        <div className="mt-6 flex flex-wrap items-center gap-5 border border-rule-strong px-4 py-4">
          <button
            type="button"
            onClick={beep}
            className="inline-flex min-h-11 items-center gap-2 border border-chalk px-4 text-body font-bold hover:bg-surface-2"
          >
            <svg aria-hidden viewBox="0 0 12 12" className="size-3">
              <path d="M2 1l9 5-9 5z" fill="currentColor" />
            </svg>
            Play sound
          </button>
          <Volume value={volume} onChange={setVolume} className="flex" />
        </div>
        <p className="mt-4 text-small text-muted">If you cannot hear the sound clearly, adjust the volume or check your headphones.</p>
        <p className="mt-2 text-small text-muted" lang="ru">
          Наденьте наушники и проверьте звук. Аудио теста прозвучит один раз — паузы и перемотки нет.
        </p>
        <button
          type="button"
          onClick={onContinue}
          className={cx("mt-8 inline-flex min-h-11 items-center px-6 text-body font-bold", played ? "bg-chalk text-ink hover:opacity-90" : "border border-chalk hover:bg-surface-2")}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

function CdIntro({ listening, p }: { listening: boolean; p: CdExamProps }) {
  const n = p.intro.questionCount ?? 0;
  const info = listening
    ? [
        n ? `There are ${n} questions in this test.` : null,
        "Each question carries one mark.",
        "The audio is played once only. Each part starts automatically.",
        "You will have 2 minutes at the end to check your answers.",
      ]
    : [
        n ? `There are ${n} questions in this test.` : null,
        "Each question carries one mark.",
        "The test clock will show you when there are 10 minutes and 5 minutes remaining.",
        "To highlight text or add a note, select the text and choose Highlight or Notes.",
      ];
  return (
    <div className="h-full overflow-y-auto">
      <div className="exam-zoom mx-auto max-w-2xl px-5 py-12">
        <h1 className="text-h2 font-bold">{listening ? "Listening" : "Reading"}</h1>
        <p className="mt-3 text-body">
          Time: <b>{p.stage.minutes} minutes</b>
        </p>
        <h2 className="mt-8 text-small font-bold tracking-wide uppercase">Instructions to candidates</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body">
          <li>Answer all the questions.</li>
          <li>You can change your answers at any time during the test.</li>
        </ul>
        <h2 className="mt-6 text-small font-bold tracking-wide uppercase">Information for candidates</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body">
          {info.filter(Boolean).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="mt-8 border-t border-rule pt-4 text-small text-muted" lang="ru">
          Интерфейс на английском — как на компьютерном экзамене. Ответы сохраняются автоматически; время идёт на сервере, даже если закрыть вкладку.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={p.onBegin}
            disabled={p.busy}
            data-testid="begin-stage"
            className="inline-flex min-h-11 items-center bg-chalk px-6 text-body font-bold text-ink hover:opacity-90 disabled:opacity-50"
          >
            {p.busy ? "Starting…" : "Start test"}
          </button>
          <a href={p.exitHref} className="inline-flex min-h-11 items-center border border-rule-strong px-6 text-body hover:border-chalk">
            Exit, continue later
          </a>
        </div>
      </div>
    </div>
  );
}

/* ── Reading: текст | граница | вопросы ───────────────────────── */

const PassageMd = memo(function PassageMd({ text }: { text: string }) {
  return <Markdown text={text} className="cd-passage text-body leading-[1.75]" />;
});

function CdReading({
  passage,
  attemptId,
  pane,
  setPane,
  groupProps,
}: {
  passage: Part;
  attemptId: string;
  pane: "text" | "questions";
  setPane: (v: "text" | "questions") => void;
  groupProps: Omit<React.ComponentProps<typeof CdGroup>, "group">;
}) {
  const box = useRef<HTMLDivElement>(null);
  const splitRaw = usePref("cd:split");
  const saved = Math.min(75, Math.max(25, Number(splitRaw) || 50));
  const [drag, setDrag] = useState<number | null>(null);
  const split = drag ?? saved;
  const seg = (on: boolean) => cx("flex-1 py-2.5 text-small", on ? "bg-chalk font-bold text-ink" : "text-chalk hover:bg-surface-2");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="tablist" aria-label="Text or questions" className="flex border-b border-rule-strong lg:hidden">
        <button type="button" role="tab" aria-selected={pane === "text"} className={seg(pane === "text")} onClick={() => setPane("text")}>
          Passage
        </button>
        <button type="button" role="tab" aria-selected={pane === "questions"} className={seg(pane === "questions")} onClick={() => setPane("questions")}>
          Questions
        </button>
      </div>
      <div ref={box} className="flex min-h-0 flex-1" style={{ ["--split" as string]: `${split}%` }}>
        <article
          className={cx(
            "min-h-0 overflow-y-auto px-4 py-6 sm:px-6 max-lg:flex-1 lg:shrink-0 lg:grow-0 lg:basis-[var(--split)] lg:px-8",
            pane !== "text" && "max-lg:hidden",
          )}
          data-testid="passage"
        >
          <div className="exam-zoom">
            <h2 className="text-h4 font-bold">{passage.title}</h2>
            <Markable storageKey={`hl:${attemptId}:${passage.id}`} className="mt-4">
              <PassageMd text={passage.text ?? ""} />
            </Markable>
          </div>
        </article>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize passage and questions"
          aria-valuemin={25}
          aria-valuemax={75}
          aria-valuenow={Math.round(split)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              const v = Math.min(75, Math.max(25, saved + (e.key === "ArrowLeft" ? -5 : 5)));
              writePref("cd:split", String(v));
            }
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(split);
          }}
          onPointerMove={(e) => {
            if (drag === null || !box.current) return;
            const r = box.current.getBoundingClientRect();
            setDrag(Math.min(75, Math.max(25, ((e.clientX - r.left) / r.width) * 100)));
          }}
          onPointerUp={() => {
            if (drag !== null) writePref("cd:split", String(Math.round(drag)));
            setDrag(null);
          }}
          onPointerCancel={() => setDrag(null)}
          className="group relative z-10 hidden w-3 shrink-0 cursor-col-resize touch-none focus-visible:outline-none lg:block"
        >
          <span aria-hidden className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-rule-strong" />
          <span
            aria-hidden
            className="absolute top-1/2 left-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-rule-strong bg-ink-2 text-muted group-hover:border-chalk group-hover:text-chalk group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-focus"
          >
            <svg viewBox="0 0 16 16" className="size-4">
              <path d="M1.5 8h13M4.5 5L1.5 8l3 3M11.5 5l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </span>
        </div>
        <div className={cx("min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8", pane !== "questions" && "max-lg:hidden")}>
          <div className="exam-zoom">
            <Markable storageKey={`hl:${attemptId}:${passage.id}:q`}>
              {passage.groups.map((g) => (
                <CdGroup key={g.id} group={g} {...groupProps} />
              ))}
            </Markable>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Listening: аудио частей по очереди, один раз ─────────────── */

function ListeningAudio({
  parts,
  audioPlayed,
  attemptId,
  volume,
  finished,
  onPartStart,
  onAllDone,
}: {
  parts: Part[];
  audioPlayed: string[];
  attemptId: string;
  volume: number;
  finished: boolean;
  onPartStart: (id: string) => void;
  onAllDone: () => void;
}) {
  const playable = useMemo(() => parts.filter((x) => x.audioUrl), [parts]);
  // Части, уже запущенные до перезагрузки, повторно не играют (правило «один раз» хранит сервер)
  const [first] = useState(() => playable.findIndex((x) => !audioPlayed.includes(x.id)));
  const [idx, setIdx] = useState(first === -1 ? playable.length : first);
  const [status, setStatus] = useState<"loading" | "playing" | "blocked" | "error">("loading");
  const ref = useRef<HTMLAudioElement>(null);
  const cur = playable[idx];
  const curId = cur?.id;
  const interrupted = first !== 0 && playable.length > 0;

  const volRef = useRef(volume);
  const startRef = useRef(onPartStart);
  useEffect(() => {
    volRef.current = volume;
    startRef.current = onPartStart;
    if (ref.current) ref.current.volume = volume;
  });

  const play = useCallback(() => {
    const a = ref.current;
    if (!a || !curId) return () => {};
    let gone = false;
    a.volume = volRef.current;
    a.play()
      .then(() => {
        if (gone) return;
        setStatus("playing");
        startRef.current(curId);
        void markAudioPlayedAction(attemptId, curId);
      })
      .catch(() => {
        if (!gone) setStatus("blocked");
      });
    return () => {
      gone = true;
    };
  }, [curId, attemptId]);

  // Каждая часть стартует сама, как на экзамене
  useEffect(() => play(), [play]);

  const label = (id?: string) => `Part ${parts.findIndex((x) => x.id === id) + 1}`;

  if (!playable.length)
    return (
      <p className="text-small text-muted" role="status">
        Audio isn&apos;t available for this demo — practise the question format.
      </p>
    );

  return (
    <div className="flex flex-wrap items-center gap-3 text-small" role="status">
      {cur ? (
        <audio
          ref={ref}
          src={cur.audioUrl}
          preload="auto"
          onEnded={() => {
            if (idx + 1 < playable.length) {
              setStatus("loading");
              setIdx(idx + 1);
            } else {
              setIdx(playable.length);
              onAllDone();
            }
          }}
          onError={() => setStatus("error")}
        />
      ) : null}
      {!cur ? (
        <span className="text-muted">{finished || !interrupted ? "Audio finished" : "Audio was interrupted and can't be replayed"}</span>
      ) : status === "playing" ? (
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="cd-eq inline-flex h-3 items-end gap-0.5">
            <span />
            <span />
            <span />
          </span>
          Audio playing: <b>{label(curId)}</b>
        </span>
      ) : status === "blocked" || status === "error" ? (
        <>
          <span>
            {status === "error" ? "The audio could not be loaded." : interrupted ? "Earlier audio can't be replayed." : "Audio is ready."}
          </span>
          <button type="button" onClick={() => void play()} className="inline-flex min-h-9 items-center gap-2 bg-chalk px-3 font-bold text-ink hover:opacity-90">
            <svg aria-hidden viewBox="0 0 12 12" className="size-3">
              <path d="M2 1l9 5-9 5z" fill="currentColor" />
            </svg>
            Play {label(curId)}
          </button>
        </>
      ) : (
        <span className="text-muted">Starting audio: {label(curId)}…</span>
      )}
    </div>
  );
}

/* ── Нижний навигатор частей и вопросов ───────────────────────── */

function CdNav({
  parts,
  part,
  answers,
  flags,
  current,
  busy,
  flat,
  onPart,
  onGo,
  toggleFlag,
  onSubmit,
}: {
  parts: Part[];
  part: number;
  answers: Record<string, unknown>;
  flags: string[];
  current?: string;
  busy: boolean;
  flat: ClientQuestion[];
  onPart: (i: number) => void;
  onGo: (id: string) => void;
  toggleFlag: (id: string) => void;
  onSubmit: () => void;
}) {
  const qs = (i: number) => parts[i]?.groups.flatMap((g) => g.questions) ?? [];
  const inPart = qs(part);
  const curId = current && inPart.some((q) => q.id === current) ? current : current && flat.some((q) => q.id === current) ? current : inPart[0]?.id;
  const ci = flat.findIndex((q) => q.id === curId);
  const flagged = curId ? flags.includes(curId) : false;

  // Номера: «Choose TWO letters» — два номера, отвеченные считаются по выбранным буквам
  const nums = (q: ClientQuestion) => {
    const n = numbersOf(q);
    const v = answers[q.id];
    const picked = Array.isArray(v) ? v.length : isAnswered(v) ? n : 0;
    return Array.from({ length: n }, (_, k) => ({ n: q.number + k, answered: k < picked }));
  };
  const tally = (i: number) => {
    const all = qs(i).flatMap(nums);
    return { done: all.filter((x) => x.answered).length, total: all.length };
  };

  const square = "flex min-w-12 items-center justify-center border-l border-rule-strong px-3 transition-colors disabled:opacity-40";

  return (
    <nav aria-label="Questions" className="flex min-h-14 items-stretch border-t border-rule-strong bg-ink-2" data-tour="navigator">
      <button
        type="button"
        aria-pressed={flagged}
        aria-label={flagged ? "Remove review mark" : "Mark this question for review"}
        disabled={!curId}
        onClick={() => curId && toggleFlag(curId)}
        data-tour="flag"
        className={cx(
          "flex shrink-0 items-center gap-2 border-r border-rule-strong px-3 text-small transition-colors sm:px-4",
          flagged ? "bg-[var(--cd-sel)] font-bold" : "hover:bg-surface-2",
        )}
      >
        <svg aria-hidden viewBox="0 0 12 12" className="size-3.5">
          <path d="M2 1v10M2 1.5h7l-1.6 2.5L9 6.5H2" fill={flagged ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" />
        </svg>
        <span className="hidden sm:inline">Review</span>
      </button>

      <div className="flex min-w-0 flex-1 overflow-x-auto">
        {parts.map((pt, i) => {
          const t = tally(i);
          if (i !== part)
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => onPart(i)}
                className="flex shrink-0 items-center gap-3 border-r border-rule px-4 text-small transition-colors hover:bg-surface-2"
              >
                <b className="whitespace-nowrap">Part {i + 1}</b>
                <span className="tnum whitespace-nowrap text-muted">
                  {t.done} of {t.total}
                </span>
              </button>
            );
          return (
            <div key={pt.id} className="flex shrink-0 items-center gap-1 border-r border-rule px-3">
              <b className="mr-2 text-small whitespace-nowrap">Part {i + 1}</b>
              {qs(i).flatMap((q) =>
                nums(q).map(({ n, answered }) => {
                  const isCur = q.id === curId && current !== undefined;
                  const f = flags.includes(q.id);
                  return (
                    <button
                      key={`${q.id}-${n}`}
                      type="button"
                      onClick={() => onGo(q.id)}
                      aria-label={`Question ${n}${answered ? ", answered" : ", not answered"}${f ? ", marked for review" : ""}`}
                      aria-current={isCur ? "step" : undefined}
                      className={cx(
                        "tnum relative h-9 min-w-8 px-1 text-small transition-colors",
                        isCur ? "font-bold outline outline-2 -outline-offset-2 outline-focus" : "hover:bg-surface-2",
                      )}
                    >
                      {n}
                      {answered ? <span aria-hidden className="absolute inset-x-1.5 bottom-1 h-[3px] bg-chalk" /> : null}
                      {f ? (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute top-0 right-0 size-0 border-t-[9px] border-l-[9px] border-t-alert-text border-l-transparent"
                        />
                      ) : null}
                    </button>
                  );
                }),
              )}
              <span className="tnum ml-2 text-micro whitespace-nowrap text-muted">
                {t.done} of {t.total}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-stretch">
        <button type="button" className={cx(square, "hover:bg-surface-2")} aria-label="Previous question" disabled={ci <= 0} onClick={() => ci > 0 && onGo(flat[ci - 1].id)}>
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
        <button
          type="button"
          className={cx(square, "hover:bg-surface-2")}
          aria-label="Next question"
          disabled={ci < 0 || ci >= flat.length - 1}
          onClick={() => ci >= 0 && ci < flat.length - 1 && onGo(flat[ci + 1].id)}
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={busy}
          data-testid="finish-stage"
          data-tour="finish"
          aria-label="Submit section"
          className="flex items-center gap-2 bg-chalk px-4 text-small font-bold text-ink transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span className="hidden sm:inline">{busy ? "Submitting…" : "Submit"}</span>
        </button>
      </div>
    </nav>
  );
}

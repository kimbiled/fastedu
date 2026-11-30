"use client";

import { useEffect, useRef, useState } from "react";
import type { ClientStage, SpeakingAnswer } from "../types";
import { LiveExaminer } from "./LiveExaminer";

type Part = Extract<ClientStage, { kind: "speaking" }>["parts"][number];
type Phase = "idle" | "prep" | "recording" | "uploading" | "error";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-small font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;

function pickMime(): { mime?: string; type: string } {
  const cands: [string, string][] = [
    ["audio/webm;codecs=opus", "audio/webm"],
    ["audio/webm", "audio/webm"],
    ["audio/mp4", "audio/mp4"],
    ["audio/ogg;codecs=opus", "audio/ogg"],
  ];
  if (typeof MediaRecorder === "undefined") return { type: "audio/webm" };
  for (const [m, t] of cands) if (MediaRecorder.isTypeSupported(m)) return { mime: m, type: t };
  return { type: "audio/webm" };
}

function isSaved(v: unknown): v is SpeakingAnswer {
  return Boolean(v && typeof v === "object" && "audioKey" in (v as object));
}

function PartRecorder({
  part,
  attemptId,
  saved,
  onSaved,
}: {
  part: Part;
  attemptId: string;
  saved?: SpeakingAnswer;
  onSaved: (v: SpeakingAnswer) => void;
}) {
  const prepTotal = part.part === 2 ? (part.prepSeconds ?? 60) : 0;
  const speakTotal = part.speakSeconds ?? (part.part === 2 ? 120 : 300);
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function upload(blob: Blob, type: string, sec: number) {
    setPhase("uploading");
    try {
      const res = await fetch(`/api/mock/attempts/${attemptId}/speaking?part=${encodeURIComponent(part.id)}&duration=${sec}`, {
        method: "POST",
        headers: { "Content-Type": type },
        body: blob,
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; audioKey?: string; durationSec?: number };
      if (!res.ok || !j.ok || !j.audioKey) throw new Error(j.error ?? "Не удалось сохранить запись");
      onSaved({ audioKey: j.audioKey, durationSec: j.durationSec ?? sec });
      setPhase("idle");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось сохранить запись");
      setPhase("error");
    }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }

  async function record() {
    setErr(null);
    try {
      const s = stream.current ?? (await navigator.mediaDevices.getUserMedia({ audio: true }));
      stream.current = s;
      const { mime, type } = pickMime();
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        stream.current = null;
        const sec = Math.round((Date.now() - started.current) / 1000);
        void upload(new Blob(chunks, { type }), type, sec);
      };
      rec.current = r;
      started.current = Date.now();
      r.start(1000);
      setPhase("recording");
      setElapsed(0);
      timer.current = setInterval(() => {
        const sec = (Date.now() - started.current) / 1000;
        setElapsed(sec);
        if (sec >= speakTotal) stop();
      }, 250);
    } catch {
      setErr("Нет доступа к микрофону. Разрешите микрофон в настройках браузера и попробуйте снова.");
      setPhase("error");
    }
  }

  async function prepare() {
    setErr(null);
    // Микрофон спрашиваем заранее, чтобы после подготовки запись началась сразу
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr("Нет доступа к микрофону. Разрешите микрофон в настройках браузера и попробуйте снова.");
      setPhase("error");
      return;
    }
    const end = Date.now() + prepTotal * 1000;
    setPhase("prep");
    setLeft(prepTotal);
    timer.current = setInterval(() => {
      const l = (end - Date.now()) / 1000;
      setLeft(l);
      if (l <= 0) {
        if (timer.current) clearInterval(timer.current);
        void record();
      }
    }, 250);
  }

  const busy = phase === "prep" || phase === "recording" || phase === "uploading";

  return (
    <div className="border border-rule">
      <div className="flex flex-wrap items-center gap-4 px-4 py-3">
        {phase === "prep" ? (
          <>
            <span className="u-label text-muted">Подготовка</span>
            <span className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">{mmss(Math.ceil(left))}</span>
            <button type="button" className={cx(btn, "border border-rule-strong hover:border-chalk")} onClick={() => {
              if (timer.current) clearInterval(timer.current);
              void record();
            }}>
              Начать говорить сейчас
            </button>
          </>
        ) : phase === "recording" ? (
          <>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="h-2.5 w-2.5 bg-chalk motion-safe:animate-pulse" />
              <span className="u-label">Идёт запись</span>
            </span>
            <span className="tnum font-[family-name:var(--font-display)] text-h3 font-bold">
              {mmss(elapsed)} <span className="text-small font-normal text-muted">/ {mmss(speakTotal)}</span>
            </span>
            <button type="button" className={cx(btn, "bg-blue text-white hover:bg-blue-deep")} onClick={stop}>
              Остановить и сохранить
            </button>
          </>
        ) : phase === "uploading" ? (
          <span className="text-small text-muted" role="status">
            Сохраняем запись…
          </span>
        ) : saved ? (
          <>
            <span className="u-label">Запись сохранена</span>
            <span className="tnum text-small text-muted">{mmss(saved.durationSec)}</span>
            <button type="button" className={cx(btn, "text-muted hover:text-chalk")} onClick={() => void record()}>
              Записать заново
            </button>
          </>
        ) : (
          <button
            type="button"
            className={cx(btn, "bg-blue text-white hover:bg-blue-deep")}
            disabled={busy}
            onClick={() => void (prepTotal ? prepare() : record())}
          >
            {prepTotal ? `Начать подготовку (${mmss(prepTotal)})` : "Начать запись"}
          </button>
        )}
      </div>
      {err ? (
        <div className="border-t border-alert px-4 py-2 text-small" role="alert">
          {err}
        </div>
      ) : null}
    </div>
  );
}

/** Живой AI-экзаменатор: есть только когда сервер его включил (OpenAI + REALTIME_ENABLED=1 или демо). */
export type LiveOption = { mode: "real" | "fake" };

export function SpeakingView({
  content,
  attemptId,
  answers,
  onSaved,
  live,
}: {
  content: Extract<ClientStage, { kind: "speaking" }>;
  attemptId: string;
  answers: Record<string, unknown>;
  onSaved: (partId: string, v: SpeakingAnswer) => void;
  live?: LiveOption;
}) {
  const [cur, setCur] = useState(content.parts[0]?.id ?? "");
  // Живой экзаменатор предлагается, пока ни одна часть не записана; иначе — обычная запись по частям.
  const [flow, setFlow] = useState<"live" | "parts">(() =>
    live && !content.parts.some((p) => isSaved(answers[p.id])) ? "live" : "parts",
  );
  const [notice, setNotice] = useState<string | null>(null);
  // Актуальные ответы для колбэков живого экзаменатора (они завершаются после нескольких рендеров).
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  const part = content.parts.find((p) => p.id === cur) ?? content.parts[0];
  if (!part) return null;

  if (flow === "live" && live) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-2xl px-5 py-8">
          <h2 className="u-display text-h2">Speaking</h2>
          <p className="mt-2 text-small text-muted">
            Три части подряд с AI-экзаменатором, около 11–14 минут. Или запишите каждую часть сами — как удобнее.
          </p>
          <div className="mt-6">
            <LiveExaminer
              attemptId={attemptId}
              parts={content.parts}
              mode={live.mode}
              onSaved={onSaved}
              onFallback={(msg) => {
                setNotice(msg ? `${msg} Сохранённые части остались — запишите остальные здесь.` : null);
                setFlow("parts");
              }}
              onDone={(savedIds) => {
                const missing = content.parts.filter((p) => !savedIds.includes(p.id) && !isSaved(answersRef.current[p.id]));
                if (missing.length) setCur(missing[0].id);
                setNotice(
                  missing.length
                    ? `Разговор завершён. Не записаны: ${missing.map((p) => `Part ${p.part}`).join(", ")} — запишите здесь, затем нажмите «Завершить раздел» вверху.`
                    : "Разговор завершён, записи всех частей сохранены. Можно переписать любую часть. Затем нажмите «Завершить раздел» вверху.",
                );
                setFlow("parts");
              }}
            />
          </div>
        </div>
      </div>
    );
  }
  const idx = content.parts.indexOf(part);
  const next = content.parts[idx + 1];
  return (
    <div className="flex h-full flex-col">
      <div role="tablist" className="flex border-b border-rule">
        {content.parts.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === part.id}
            onClick={() => setCur(p.id)}
            className={cx(
              "flex items-center gap-2 border-r border-rule px-5 py-3 text-small",
              p.id === part.id ? "bg-ink-2 text-chalk shadow-[inset_0_-2px_0_var(--color-blue)]" : "text-muted hover:text-chalk",
            )}
          >
            Part {p.part}
            {isSaved(answers[p.id]) ? <span aria-label="записано" className="h-1.5 w-1.5 bg-chalk" /> : null}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-5 py-8">
          {notice ? (
            <p className="mb-6 border-l-2 border-blue pl-4 text-small" role="status">
              {notice}
            </p>
          ) : null}
          <h2 className="u-display text-h2">Part {part.part}</h2>
          <p className="mt-2 text-small text-muted">
            {part.part === 1
              ? "Короткие вопросы о вас. Отвечайте по очереди, 2–3 предложения на вопрос. Вся часть — одна запись."
              : part.part === 2
                ? "Карточка с темой. Минута на подготовку (можно делать заметки на бумаге), затем говорите до 2 минут."
                : "Вопросы для обсуждения по теме Part 2. Развёрнутые ответы с примерами. Вся часть — одна запись."}
          </p>
          {part.cueCard ? (
            <div className="mt-6 border border-rule-strong bg-ink-2 px-5 py-5">
              <p className="font-[family-name:var(--font-display)] text-h4 font-bold">{part.cueCard.topic}</p>
              <p className="mt-3 text-small text-muted">You should say:</p>
              <ul className="mt-2 space-y-1.5">
                {part.cueCard.points.map((pt) => (
                  <li key={pt} className="flex gap-3 text-body">
                    <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-blue" />
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {part.questions.length ? (
            <ol className="mt-6 divide-y divide-rule border-y border-rule">
              {part.questions.map((q, i) => (
                <li key={i} className="flex gap-4 py-3 text-body">
                  <span className="tnum min-w-6 text-muted">{i + 1}</span>
                  {q}
                </li>
              ))}
            </ol>
          ) : null}
          <div className="mt-6">
            <PartRecorder key={part.id} part={part} attemptId={attemptId} saved={isSaved(answers[part.id]) ? answers[part.id] as SpeakingAnswer : undefined} onSaved={(v) => onSaved(part.id, v)} />
          </div>
          {next ? (
            <button
              type="button"
              onClick={() => setCur(next.id)}
              className={cx(btn, "mt-6 border border-rule-strong hover:border-chalk")}
            >
              Дальше: Part {next.part}
            </button>
          ) : (
            <p className="mt-6 text-small text-muted">Когда все части записаны, нажмите «Завершить раздел» вверху.</p>
          )}
        </div>
      </div>
    </div>
  );
}

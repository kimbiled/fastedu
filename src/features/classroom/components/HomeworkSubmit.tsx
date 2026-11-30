"use client";

import { useParams, useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { DraftIndicator } from "@/components/app/DraftIndicator";
import { Button, Field, Input, Notice, Textarea } from "@/components/app/ui";
import type { FormState } from "../actions";
import { countWords } from "../labels";
import { DraftRestored } from "./DraftRestored";
import { StateNotice, SubmitButton } from "./forms";
import { useRestoredDraft } from "./useRestoredDraft";

/** Writing: текст с живым счётчиком слов. Черновик сохраняется сам: draft:homework:<assignmentId>. */
export function WritingSubmit({
  action,
  minWords,
  initial,
  assignmentId: assignmentIdProp,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  minWords: number;
  initial: string;
  /** Если не передан — берётся из адреса /homework/<assignmentId>. */
  assignmentId?: string;
}) {
  const params = useParams<{ assignmentId?: string }>();
  const assignmentId = assignmentIdProp ?? params.assignmentId ?? "";
  const [state, formAction] = useActionState(action, null);
  const draft = useRestoredDraft<string>(`draft:homework:${assignmentId}`, initial, { enabled: Boolean(assignmentId) });
  const text = draft.value;
  const words = countWords(text);
  const short = words < minWords;
  const { clear } = draft;

  // Сдано — черновик больше не нужен.
  useEffect(() => {
    if (state?.ok) void clear();
  }, [state, clear]);

  return (
    <form action={formAction} className="space-y-4">
      <DraftRestored at={draft.restoredAt} onReset={() => draft.reset()} />
      <Field label="Ваш ответ">
        <Textarea
          name="text"
          value={text}
          onChange={(e) => draft.set(e.target.value)}
          onBlur={() => void (draft.status === "dirty" && draft.flush())}
          className="min-h-[28rem] text-body"
          spellCheck={false}
          placeholder="Пишите здесь. Черновик сохраняется сам — можно закрыть страницу и вернуться."
        />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="tnum text-small" aria-live="polite">
          <span className={short ? "text-muted" : "text-chalk"}>{words} слов</span>
          <span className="text-muted"> · минимум {minWords}</span>
          {short && words > 0 ? <span className="text-muted"> · ещё {minWords - words}</span> : null}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <DraftIndicator status={draft.status} savedAt={draft.savedAt} />
          <SubmitButton disabled={words === 0} pendingLabel="Сдаём…">
            {initial ? "Сдать заново" : "Сдать работу"}
          </SubmitButton>
        </div>
      </div>
      <StateNotice state={state} />
    </form>
  );
}

async function upload(assignmentId: string, slug: string, file: Blob, name: string) {
  const fd = new FormData();
  fd.set("file", file, name);
  fd.set("slug", slug);
  const res = await fetch(`/api/classroom/homework/${assignmentId}`, { method: "POST", body: fd });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error ?? "Не удалось отправить");
}

const fmtSec = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Speaking: запись в браузере (MediaRecorder, audio/webm) и отправка. */
export function SpeakingRecorder({ assignmentId, slug, hasPrevious }: { assignmentId: string; slug: string; hasPrevious: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "recording" | "ready" | "sending" | "done">("idle");
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const start = async () => {
    setError(null);
    if (typeof MediaRecorder === "undefined") return setError("Браузер не умеет записывать звук. Откройте страницу в Chrome.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const r = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mime) ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: "audio/webm" });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setPhase("ready");
      };
      rec.current = r;
      r.start(1000);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
      setPhase("recording");
    } catch {
      setError("Нет доступа к микрофону. Разрешите его в настройках браузера.");
    }
  };

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    rec.current?.stop();
  };

  const send = async () => {
    if (!blob) return;
    setPhase("sending");
    setError(null);
    try {
      await upload(assignmentId, slug, blob, "speaking.webm");
      setPhase("done");
      router.refresh();
    } catch (e) {
      setPhase("ready");
      setError(e instanceof Error ? e.message : "Не удалось отправить");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 border border-rule p-4">
        {phase === "recording" ? (
          <>
            <span className="inline-block size-3 bg-blue" aria-hidden />
            <span className="tnum font-[family-name:var(--font-display)] text-h3 font-bold" aria-live="polite">
              {fmtSec(seconds)}
            </span>
            <Button type="button" onClick={stop}>
              Остановить
            </Button>
          </>
        ) : (
          <Button type="button" tone={phase === "ready" ? "secondary" : "primary"} onClick={start} disabled={phase === "sending"}>
            {phase === "ready" || phase === "done" ? "Записать заново" : hasPrevious ? "Записать новую попытку" : "Начать запись"}
          </Button>
        )}
        {phase === "ready" || phase === "sending" ? (
          <Button type="button" onClick={send} disabled={phase === "sending"}>
            {phase === "sending" ? "Отправляем…" : `Сдать запись · ${fmtSec(seconds)}`}
          </Button>
        ) : null}
      </div>
      {url && phase !== "recording" ? <audio controls src={url} className="w-full" /> : null}
      {phase === "done" ? <Notice tone="success">Запись сдана. Преподаватель проверит её.</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}

/** Файл: эссе в Word, фото тетради, PDF. */
export function FileSubmit({ assignmentId, slug }: { assignmentId: string; slug: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem("file") as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return setNote({ tone: "error", text: "Выберите файл" });
        setPending(true);
        setNote(null);
        try {
          await upload(assignmentId, slug, file, file.name);
          setNote({ tone: "success", text: "Файл сдан." });
          input.value = "";
          router.refresh();
        } catch (err) {
          setNote({ tone: "error", text: err instanceof Error ? err.message : "Не удалось отправить" });
        } finally {
          setPending(false);
        }
      }}
    >
      <Field label="Файл" hint="PDF, Word, фото или аудио — до 20 МБ">
        <Input name="file" type="file" required accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.mp3,.m4a,.mp4,.webm,.ogg,.wav" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Отправляем…" : "Сдать файл"}
      </Button>
      {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
    </form>
  );
}

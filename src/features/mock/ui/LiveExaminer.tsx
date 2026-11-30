"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientStage, SpeakingAnswer } from "../types";
import {
  DEFAULT_LONG_TURN_SEC,
  DEFAULT_PREP_SEC,
  initialLiveState,
  liveStep,
  mapServerEvent,
  partIdFor,
  segmentDuration,
  type LiveCommand,
  type LiveEvent,
  type LiveState,
  type TranscriptLine,
} from "../live/script";

/**
 * «Живой AI-экзаменатор»: разговор с OpenAI Realtime по WebRTC.
 *
 * Браузер шлёт SDP-предложение нашему серверу (/api/mock/attempts/<id>/live), сервер с ключом
 * создаёт звонок в OpenAI и возвращает только SDP-ответ. Медиа идёт браузер ↔ OpenAI напрямую,
 * события — по каналу «oai-events» (https://developers.openai.com/api/docs/guides/realtime-webrtc).
 *
 * Оценку экзаменатор НЕ ставит: микрофон пишется локально (MediaRecorder) отдельно на каждую
 * часть, и каждая часть загружается обычным путём → распознавание → проверка.
 * Обрыв связи → onFallback: сохранённые части остаются, остальные пишутся по частям.
 */

type Part = Extract<ClientStage, { kind: "speaking" }>["parts"][number];
type PartNo = 1 | 2 | 3;
type SaveStatus = "recording" | "uploading" | "saved" | "error";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-small font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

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

/* ── Транспорт: настоящий (WebRTC) и демо-сценарий ──────────────── */

type Transport = { send: (e: Record<string, unknown>) => void; close: () => void; setMic: (on: boolean) => void };
type Connect = (h: { onEvent: (raw: unknown) => void; onFail: (msg: string) => void; onOpen: () => void }) => Promise<Transport>;

class StartError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function connectReal(
  attemptId: string,
  mic: MediaStream,
  h: { onEvent: (raw: unknown) => void; onFail: (msg: string) => void; onOpen: () => void },
): Promise<Transport & { deadline: number }> {
  const pc = new RTCPeerConnection();
  const audio = document.createElement("audio");
  audio.autoplay = true;
  pc.ontrack = (e) => {
    audio.srcObject = e.streams[0];
  };
  // К экзаменатору — копия дорожки: её можно глушить (подготовка Part 2), не прерывая локальную запись.
  const sendTrack = mic.getAudioTracks()[0].clone();
  pc.addTrack(sendTrack, new MediaStream([sendTrack]));
  const dc = pc.createDataChannel("oai-events");
  let closing = false;
  dc.onopen = () => h.onOpen();
  dc.onmessage = (m) => {
    try {
      h.onEvent(JSON.parse(String(m.data)));
    } catch {
      /* не JSON — пропускаем */
    }
  };
  dc.onclose = () => {
    if (!closing) h.onFail("Связь с экзаменатором прервалась");
  };
  let lostTimer: ReturnType<typeof setTimeout> | null = null;
  pc.onconnectionstatechange = () => {
    if (closing) return;
    if (pc.connectionState === "failed") h.onFail("Связь с экзаменатором прервалась");
    else if (pc.connectionState === "disconnected") {
      // Короткие провалы сеть переживает сама; 8 с без связи — уходим на запись по частям.
      lostTimer ??= setTimeout(() => {
        if (pc.connectionState !== "connected") h.onFail("Связь с экзаменатором прервалась");
      }, 8000);
    } else if (pc.connectionState === "connected" && lostTimer) {
      clearTimeout(lostTimer);
      lostTimer = null;
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const t0 = Date.now();
  const res = await fetch(`/api/mock/attempts/${attemptId}/live`, {
    method: "POST",
    headers: { "Content-Type": "application/sdp" },
    body: offer.sdp,
  });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; sdp?: string; deadline?: string; serverNow?: string };
  if (!res.ok || !j.ok || !j.sdp || !j.deadline) {
    closing = true;
    pc.close();
    sendTrack.stop();
    throw new StartError(j.error ?? "Не удалось подключить экзаменатора", res.status);
  }
  await pc.setRemoteDescription({ type: "answer", sdp: j.sdp });
  const skew = j.serverNow ? Date.parse(j.serverNow) - (t0 + Date.now()) / 2 : 0;
  return {
    deadline: Date.parse(j.deadline) - skew,
    send: (e) => {
      if (dc.readyState === "open") dc.send(JSON.stringify(e));
    },
    setMic: (on) => {
      sendTrack.enabled = on;
    },
    close: () => {
      closing = true;
      if (lostTimer) clearTimeout(lostTimer);
      try {
        dc.close();
      } catch {}
      pc.close();
      sendTrack.stop();
      audio.srcObject = null;
    },
  };
}

/**
 * Демо-сценарий (REALTIME_FAKE=1, только разработка): отвечает теми же событиями, что OpenAI,
 * по вопросам теста. Голос — speechSynthesis браузера, если есть. Никуда ничего не отправляет.
 */
function fakeConnect(parts: Part[]): Connect {
  return async (h) => {
    type Step = { say?: string; tool?: { name: string; args: Record<string, unknown> }; answer?: "short" | "long" };
    const p1 = parts.find((p) => p.part === 1);
    const p2 = parts.find((p) => p.part === 2);
    const p3 = parts.find((p) => p.part === 3);
    const steps: Step[] = [];
    p1?.questions.forEach((q, i) =>
      steps.push({ say: i === 0 ? `Good morning. I'm your examiner today. In this first part, I'd like to ask you some questions about yourself. ${q}` : q, answer: "short" }),
    );
    if (p2) {
      steps.push({ tool: { name: "start_part", args: { part: 2 } } });
      steps.push({
        say: `Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. ${p2.cueCard ? `${p2.cueCard.topic.replace(/[.!?]+$/, "")}. ` : ""}You have one minute to prepare.`,
        tool: { name: "start_preparation", args: {} },
      });
      steps.push({ say: "All right. Remember you have one to two minutes for this. Can you start speaking now, please?", answer: "long" });
      steps.push({ say: "Thank you.", tool: { name: "start_part", args: { part: 3 } } });
    }
    p3?.questions.forEach((q, i) =>
      steps.push({ say: i === 0 ? `We've been talking about that topic. Now I'd like to ask you some more general questions. ${q}` : q, answer: "short" }),
    );
    steps.push({ say: "Thank you. That is the end of the speaking test.", tool: { name: "end_test", args: {} } });

    let i = 0;
    let autoRespond = true;
    let closed = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, f: () => void) => {
      const t = setTimeout(() => {
        timers.delete(t);
        if (!closed) f();
      }, ms);
      timers.add(t);
    };
    const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    let callN = 0;

    const run = () => {
      const step = steps[i++];
      if (!step) return;
      const afterSay = () => {
        if (step.tool) {
          h.onEvent({ type: "response.function_call_arguments.done", name: step.tool.name, call_id: `fake_${++callN}`, arguments: JSON.stringify(step.tool.args) });
          return;
        }
        if (!step.answer) return;
        later(1500, () => h.onEvent({ type: "input_audio_buffer.speech_started" }));
        if (step.answer === "long") return; // монолог: ждём таймер или «Я закончил(а)»
        later(7000, () => {
          h.onEvent({ type: "input_audio_buffer.speech_stopped" });
          h.onEvent({ type: "conversation.item.input_audio_transcription.completed", transcript: "(демо) Здесь будет расшифровка ответа ученика." });
          if (autoRespond) later(600, run);
        });
      };
      if (!step.say) return afterSay();
      h.onEvent({ type: "output_audio_buffer.started" });
      const ms = Math.max(1500, step.say.split(/\s+/).length * 330);
      if (synth) {
        try {
          const u = new SpeechSynthesisUtterance(step.say);
          u.lang = "en-GB";
          synth.speak(u);
        } catch {}
      }
      later(ms, () => {
        h.onEvent({ type: "response.output_audio_transcript.done", transcript: step.say });
        h.onEvent({ type: "output_audio_buffer.stopped" });
        afterSay();
      });
    };

    later(400, h.onOpen);
    return {
      send: (e) => {
        if (e.type === "response.create") later(300, run);
        if (e.type === "response.cancel") synth?.cancel();
        if (e.type === "session.update") {
          const td = (e.session as { audio?: { input?: { turn_detection?: { create_response?: boolean } } } })?.audio?.input?.turn_detection;
          if (td) autoRespond = td.create_response !== false;
        }
      },
      setMic: () => {},
      close: () => {
        closed = true;
        timers.forEach(clearTimeout);
        synth?.cancel();
      },
    };
  };
}

/* ── Запись микрофона по частям ─────────────────────────────────── */

type Segment = { part: PartNo; rec: MediaRecorder; chunks: Blob[]; from: number };

/* ── Компонент ──────────────────────────────────────────────────── */

export function LiveExaminer({
  attemptId,
  parts,
  mode,
  onSaved,
  onFallback,
  onDone,
}: {
  attemptId: string;
  parts: Part[];
  mode: "real" | "fake";
  onSaved: (partId: string, v: SpeakingAnswer) => void;
  /** Связь не поднялась или оборвалась: перейти к записи по частям (сохранённое остаётся). */
  onFallback: (message: string) => void;
  /** Разговор закончен; savedIds — части, записи которых сохранены в этой сессии. */
  onDone: (savedIds: string[]) => void;
}) {
  const p2 = parts.find((p) => p.part === 2);
  const opts = { prepSec: p2?.prepSeconds ?? DEFAULT_PREP_SEC, longTurnSec: p2?.speakSeconds ?? DEFAULT_LONG_TURN_SEC };
  const [view, setView] = useState<LiveState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saves, setSaves] = useState<Partial<Record<PartNo, SaveStatus>>>({});
  const [startErr, setStartErr] = useState<string | null>(null);
  const [lastExaminer, setLastExaminer] = useState("");

  const stateRef = useRef<LiveState | null>(null);
  const transport = useRef<Transport | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const seg = useRef<Segment | null>(null);
  const uploads = useRef<Promise<void>>(Promise.resolve());
  const pendingLines = useRef<TranscriptLine[]>([]);
  const finishing = useRef(false);
  const savedIds = useRef<string[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const dispatchRef = useRef<(e: LiveEvent) => void>(() => {});
  /** Канал событий открылся раньше, чем транспорт и дедлайн готовы, — «connected» отложен. */
  const ready = useRef({ open: false, wired: false });

  const flushTranscript = useCallback(async () => {
    const lines = pendingLines.current.splice(0);
    if (!lines.length) return;
    await fetch(`/api/mock/attempts/${attemptId}/live`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines }),
      keepalive: true,
    }).catch(() => {});
  }, [attemptId]);

  const upload = useCallback(
    async (part: PartNo, blob: Blob, type: string, from: number, to: number) => {
      const partId = partIdFor(parts, part);
      if (!partId || blob.size < 1000) {
        setSaves((s) => ({ ...s, [part]: undefined }));
        return;
      }
      const sec = segmentDuration(stateRef.current?.speech ?? [], from, to);
      setSaves((s) => ({ ...s, [part]: "uploading" }));
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await fetch(`/api/mock/attempts/${attemptId}/speaking?part=${encodeURIComponent(partId)}&duration=${sec}`, {
            method: "POST",
            headers: { "Content-Type": type },
            body: blob,
          });
          const j = (await res.json().catch(() => ({}))) as { ok?: boolean; audioKey?: string; durationSec?: number };
          if (res.ok && j.ok && j.audioKey) {
            onSaved(partId, { audioKey: j.audioKey, durationSec: j.durationSec ?? sec });
            savedIds.current = [...savedIds.current, partId];
            setSaves((s) => ({ ...s, [part]: "saved" }));
            return;
          }
          if (res.status < 500) break;
        } catch {
          /* сеть — повторим */
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
      setSaves((s) => ({ ...s, [part]: "error" }));
    },
    [attemptId, parts, onSaved],
  );

  /** Закрыть запись текущей части (загрузка в очередь) и начать новую. */
  const rotate = useCallback(
    (part: PartNo | null) => {
      const cur = seg.current;
      seg.current = null;
      if (cur && cur.rec.state !== "inactive") {
        const done = new Promise<void>((resolve) => {
          cur.rec.onstop = () => {
            const type = (cur.rec.mimeType || pickMime().type).split(";")[0];
            const to = Date.now();
            uploads.current = uploads.current.then(() => upload(cur.part, new Blob(cur.chunks, { type }), type, cur.from, to));
            resolve();
          };
        });
        cur.rec.stop();
        void done;
      }
      void flushTranscript();
      if (part && mic.current) {
        const { mime } = pickMime();
        const rec = new MediaRecorder(new MediaStream(mic.current.getAudioTracks()), mime ? { mimeType: mime } : undefined);
        const s: Segment = { part, rec, chunks: [], from: Date.now() };
        rec.ondataavailable = (e) => {
          if (e.data.size) s.chunks.push(e.data);
        };
        rec.start(1000);
        seg.current = s;
        setSaves((x) => ({ ...x, [part]: "recording" }));
      }
    },
    [upload, flushTranscript],
  );

  const finish = useCallback(
    async (reason: NonNullable<LiveState["endReason"]>) => {
      if (finishing.current) return;
      finishing.current = true;
      if (tick.current) clearInterval(tick.current);
      // Дать прозвучать прощальной фразе.
      if (reason === "examiner") {
        const t0 = Date.now();
        while (stateRef.current?.examinerSpeaking && Date.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 200));
      }
      transport.current?.close();
      transport.current = null;
      void fetch(`/api/mock/attempts/${attemptId}/live?reason=${reason}`, { method: "DELETE", keepalive: true }).catch(() => {});
      // onstop последней записи ставит загрузку в очередь асинхронно — подождём его.
      await new Promise((r) => setTimeout(r, 300));
      await uploads.current;
      await flushTranscript();
      mic.current?.getTracks().forEach((t) => t.stop());
      mic.current = null;
      if (reason === "failed") onFallback(stateRef.current?.error ?? "Связь с экзаменатором прервалась");
      else {
        setView((v) => (v ? { ...v, phase: "done" } : v));
        onDone(savedIds.current);
      }
    },
    [attemptId, flushTranscript, onDone, onFallback],
  );

  const run = useCallback(
    (cmds: LiveCommand[]) => {
      for (const c of cmds) {
        if (c.type === "send") transport.current?.send(c.event);
        else if (c.type === "segment") rotate(c.part);
        else if (c.type === "mic") transport.current?.setMic(c.enabled);
        else if (c.type === "finish") void finish(c.reason);
      }
    },
    [rotate, finish],
  );

  const dispatch = useCallback(
    (e: LiveEvent) => {
      const s = stateRef.current;
      if (!s) return;
      const r = liveStep(s, e, opts);
      stateRef.current = r.state;
      if (e.type === "transcript" && r.state.transcript.length > s.transcript.length) {
        const line = r.state.transcript[r.state.transcript.length - 1];
        pendingLines.current.push(line);
        if (line.role === "examiner") setLastExaminer(line.text);
      }
      setView(r.state);
      run(r.commands);
    },
    // opts — числа из props, стабильны в пределах сессии
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run],
  );
  useEffect(() => {
    dispatchRef.current = dispatch;
  }, [dispatch]);

  async function start() {
    setStartErr(null);
    finishing.current = false;
    try {
      mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      setStartErr("Нет доступа к микрофону. Разрешите микрофон в настройках браузера и попробуйте снова.");
      return;
    }
    const placeholder = initialLiveState(Date.now() + 60_000);
    stateRef.current = placeholder;
    setView(placeholder);
    const handlers = {
      onEvent: (raw: unknown) => {
        const ev = mapServerEvent(raw, Date.now());
        if (ev) dispatchRef.current(ev);
      },
      onFail: (msg: string) => dispatchRef.current({ type: "error", message: msg, fatal: true, now: Date.now() }),
      onOpen: () => {
        ready.current.open = true;
        if (ready.current.wired) dispatchRef.current({ type: "connected", now: Date.now() });
      },
    };
    ready.current = { open: false, wired: false };
    try {
      let deadline: number;
      if (mode === "real") {
        const t = await connectReal(attemptId, mic.current, handlers);
        deadline = t.deadline;
        transport.current = t;
      } else {
        // Демо: сервер всё равно проверяет доступ и пишет сессию в журнал попытки.
        const res = await fetch(`/api/mock/attempts/${attemptId}/live`, { method: "POST" });
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; deadline?: string };
        if (!res.ok || !j.ok || !j.deadline) throw new StartError(j.error ?? "Не удалось начать", res.status);
        deadline = Date.parse(j.deadline);
        transport.current = await fakeConnect(parts)(handlers);
      }
      stateRef.current = { ...stateRef.current!, deadline };
      ready.current.wired = true;
      if (ready.current.open) dispatchRef.current({ type: "connected", now: Date.now() });
      tick.current = setInterval(() => {
        setNow(Date.now());
        dispatchRef.current({ type: "tick", now: Date.now() });
      }, 250);
    } catch (e) {
      mic.current?.getTracks().forEach((t) => t.stop());
      mic.current = null;
      stateRef.current = null;
      setView(null);
      const msg = e instanceof Error ? e.message : "Не удалось подключить экзаменатора";
      // Не настроено / лимит / нет согласия — сразу к записи по частям с объяснением.
      if (e instanceof StartError && [403, 429, 503].includes(e.status)) onFallback(msg);
      else setStartErr(msg);
    }
  }

  useEffect(
    () => () => {
      if (tick.current) clearInterval(tick.current);
      transport.current?.close();
      if (seg.current && seg.current.rec.state !== "inactive") seg.current.rec.stop();
      mic.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  /* ── Экран ── */

  if (!view)
    return (
      <div className="border border-rule-strong">
        <div className="px-5 py-5">
          <p className="u-label text-muted">Живой AI-экзаменатор{mode === "fake" ? " · демо-сценарий" : ""}</p>
          <p className="mt-3 max-w-xl text-body">
            Экзаменатор задаёт вопросы голосом, вы отвечаете — как на настоящем Speaking, все три части подряд. Баллы ставит не он: ваши ответы
            записываются по частям и проверяются так же, как обычная запись.
          </p>
          <ul className="mt-4 space-y-1.5 text-small text-muted">
            <li>Наденьте наушники — так голос экзаменатора не попадёт в запись.</li>
            <li>Part 2: минута на подготовку, затем до 2 минут речи. Экзаменатор скажет, когда начинать.</li>
            {mode === "real" ? <li>Голос передаётся в OpenAI (США) по вашему согласию на AI-проверку, без имени и контактов.</li> : null}
            {mode === "fake" ? <li>Демо: экзаменатор — сценарий в браузере, в сеть ничего не уходит. Запись и проверка — настоящие.</li> : null}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={cx(btn, "bg-blue text-white hover:bg-blue-deep")} onClick={() => void start()}>
              Начать разговор
            </button>
            <button type="button" className={cx(btn, "border border-rule-strong hover:border-chalk")} onClick={() => onFallback("")}>
              Записывать по частям
            </button>
          </div>
        </div>
        {startErr ? (
          <div className="border-t border-alert px-5 py-3 text-small" role="alert">
            {startErr}
          </div>
        ) : null}
      </div>
    );

  const st = view;
  const left = st.deadline - now;
  const partNo = st.part || 1;
  const status =
    st.phase === "connecting"
      ? "Подключаем экзаменатора…"
      : st.phase === "prep"
        ? "Подготовка"
        : st.phase === "longturn"
          ? "Говорите"
          : st.phase === "ending" || st.phase === "done"
            ? st.phase === "done"
              ? "Разговор завершён"
              : "Сохраняем записи…"
            : st.examinerSpeaking
              ? "Говорит экзаменатор"
              : st.studentSpeaking
                ? "Слушаю вас"
                : "Ваша очередь";

  const showCue = p2?.cueCard && st.part === 2;

  return (
    <div className="border border-rule-strong" aria-live="polite">
      {/* Части и общее время */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3">
        <ol className="flex items-center gap-1 text-small" aria-label="Части экзамена">
          {([1, 2, 3] as const).filter((n) => parts.some((p) => p.part === n)).map((n) => (
            <li
              key={n}
              aria-current={n === partNo ? "step" : undefined}
              className={cx(
                "flex items-center gap-2 px-3 py-1.5",
                n === partNo ? "bg-ink-2 text-chalk shadow-[inset_0_-2px_0_var(--color-blue)]" : n < partNo ? "text-chalk" : "text-muted",
              )}
            >
              Part {n}
              {saves[n] === "saved" ? <span aria-label="запись сохранена" className="h-1.5 w-1.5 bg-chalk" /> : null}
            </li>
          ))}
        </ol>
        {st.phase !== "done" && st.phase !== "ending" ? (
          <span className="tnum text-small text-muted">
            Осталось <span className="text-chalk">{mmss(left)}</span>
          </span>
        ) : null}
      </div>

      {/* Состояние */}
      <div className="px-5 py-6">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={cx(
              "h-3 w-3 shrink-0",
              st.phase === "connecting" || st.phase === "ending"
                ? "bg-muted motion-safe:animate-pulse"
                : st.examinerSpeaking
                  ? "bg-blue motion-safe:animate-pulse"
                  : st.phase === "prep"
                    ? "bg-muted"
                    : "bg-lime motion-safe:animate-pulse",
            )}
          />
          <p className="font-[family-name:var(--font-display)] text-h3 font-bold" role="status">
            {status}
          </p>
          {st.phase === "prep" && st.prepEndsAt ? <span className="tnum text-h3 font-bold">{mmss(st.prepEndsAt - now)}</span> : null}
          {st.phase === "longturn" && st.longTurnEndsAt ? (
            <span className="tnum text-h3 font-bold">
              {mmss(opts.longTurnSec * 1000 - (st.longTurnEndsAt - now))}
              <span className="text-small font-normal text-muted"> / {mmss(opts.longTurnSec * 1000)}</span>
            </span>
          ) : null}
        </div>

        {st.phase === "connecting" ? (
          <p className="mt-2 text-small text-muted">Если браузер спросит про микрофон — разрешите.</p>
        ) : st.phase === "talk" && !st.examinerSpeaking ? (
          <p className="mt-2 text-small text-muted">Отвечайте вслух. Экзаменатор продолжит, когда вы закончите мысль.</p>
        ) : st.phase === "prep" ? (
          <p className="mt-2 text-small text-muted">Подумайте над ответом, можно делать заметки на бумаге. Экзаменатор вас не слышит.</p>
        ) : null}

        {lastExaminer && st.phase !== "done" ? (
          <p className="mt-4 max-w-xl border-l-2 border-rule-strong pl-4 text-small text-muted">
            <span className="u-label mr-2">Экзаменатор</span>
            {lastExaminer}
          </p>
        ) : null}

        {showCue ? (
          <div className="mt-5 border border-rule-strong bg-ink-2 px-5 py-5">
            <p className="font-[family-name:var(--font-display)] text-h4 font-bold">{p2!.cueCard!.topic}</p>
            <p className="mt-3 text-small text-muted">You should say:</p>
            <ul className="mt-2 space-y-1.5">
              {p2!.cueCard!.points.map((pt) => (
                <li key={pt} className="flex gap-3 text-body">
                  <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-blue" />
                  {pt}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {st.phase === "ending" || st.phase === "done" ? (
          <ul className="mt-4 space-y-1 text-small">
            {([1, 2, 3] as const).filter((n) => parts.some((p) => p.part === n)).map((n) => (
              <li key={n} className="tnum">
                Part {n}:{" "}
                {saves[n] === "saved" ? (
                  <span className="text-success-text">запись сохранена</span>
                ) : saves[n] === "error" ? (
                  <span className="text-alert-text">не сохранилась — запишите её по частям</span>
                ) : saves[n] === "uploading" || saves[n] === "recording" ? (
                  <span className="text-muted">сохраняем…</span>
                ) : (
                  <span className="text-muted">записи нет</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Действия */}
      {st.phase !== "ending" && st.phase !== "done" ? (
        <div className="flex flex-wrap gap-3 border-t border-rule px-4 py-3">
          {st.phase === "prep" ? (
            <button type="button" className={cx(btn, "bg-blue text-white hover:bg-blue-deep")} onClick={() => dispatch({ type: "student_done", now: Date.now() })}>
              Начать говорить сейчас
            </button>
          ) : null}
          {st.phase === "longturn" ? (
            <button type="button" className={cx(btn, "bg-blue text-white hover:bg-blue-deep")} onClick={() => dispatch({ type: "student_done", now: Date.now() })}>
              Я закончил(а)
            </button>
          ) : null}
          <button type="button" className={cx(btn, "border border-rule-strong hover:border-chalk")} onClick={() => dispatch({ type: "stop", now: Date.now() })}>
            Завершить разговор
          </button>
        </div>
      ) : null}
    </div>
  );
}

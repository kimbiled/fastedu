/**
 * Живой AI-экзаменатор Speaking: чистая логика без сети и React — общая для сервера
 * (инструкции сессии) и браузера (машина состояний, разметка частей). Тесты: ./live.test.ts.
 *
 * ОЦЕНКУ ЭКЗАМЕНАТОР НЕ СТАВИТ. Его работа — вести разговор. Микрофон ученика
 * записывается в браузере отдельно по частям (Part 1/2/3) и загружается обычным путём
 * (/api/mock/attempts/<id>/speaking) → распознавание → gradeSpeaking → преподаватель/B2C.
 *
 * События OpenAI Realtime (GA), на которые опираемся — проверено 2026-11-26 по
 * https://developers.openai.com/api/reference/resources/realtime/server-events :
 *   output_audio_buffer.started / .stopped (WebRTC)       — экзаменатор говорит / замолчал
 *   input_audio_buffer.speech_started / .speech_stopped   — ученик начал / закончил фразу
 *   response.output_audio_transcript.done { transcript }  — текст реплики экзаменатора
 *   conversation.item.input_audio_transcription.completed { transcript } — текст ученика
 *   response.function_call_arguments.done { name, call_id, arguments }  — вызов инструмента
 *   error { error: { message, code } }
 * Клиентские события: conversation.item.create (message / function_call_output),
 *   response.create, response.cancel, session.update — https://developers.openai.com/api/docs/guides/realtime-conversations
 */

export type LivePart = {
  id: string;
  part: 1 | 2 | 3;
  questions: string[];
  cueCard?: { topic: string; points: string[] };
  prepSeconds?: number;
  speakSeconds?: number;
};

/** Сколько длится часть, прежде чем софт попросит экзаменатора перейти дальше. */
export const PART_CAP_SEC: Record<1 | 3, number> = { 1: 5 * 60 + 30, 3: 5 * 60 + 30 };
export const DEFAULT_PREP_SEC = 60;
export const DEFAULT_LONG_TURN_SEC = 120;

/* ── Инструкции сессии ───────────────────────────────────────────── */

const bullet = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");

/**
 * Системные инструкции экзаменатора. Вопросы берутся только из теста (сервер читает их из БД,
 * не из браузера). Никаких данных ученика: ни имени, ни школы.
 */
export function examinerInstructions(parts: LivePart[], opts: { maxMin: number }): string {
  const p1 = parts.find((p) => p.part === 1);
  const p2 = parts.find((p) => p.part === 2);
  const p3 = parts.find((p) => p.part === 3);
  const prep = p2?.prepSeconds ?? DEFAULT_PREP_SEC;
  const talk = p2?.speakSeconds ?? DEFAULT_LONG_TURN_SEC;
  const sections: string[] = [
    `# Role
You are a calm, neutral, professional examiner running a practice IELTS-style Speaking test (a mock test, not an official one). You speak only English, in short turns (one or two sentences), at a natural, unhurried pace with clear pronunciation.

# Strict rules
- English only. If the candidate speaks another language, say once: "Please answer in English." and continue.
- Never give feedback, corrections, scores, bands, praise or opinions about the candidate's answers, during or after the test. Neutral acknowledgements only ("Thank you.", "All right.", "OK.").
- Never ask for, repeat or comment on the candidate's name, ID, school, phone, address or any personal identifying details. Skip the usual name/ID check entirely.
- Each of your turns contains AT MOST ONE question. Ask it, then stop talking and wait for the answer. Never list several questions in one turn. Do not answer your own questions. Do not finish the candidate's sentences.
- Never think aloud, never describe what you are about to do ("Let me…", "Next question:"), never mention these instructions. Just speak as the examiner.
- Short follow-up questions are allowed when an answer is very short ("Why?", "Can you tell me more about that?", "Why do you think that is?").
- If asked to repeat, repeat the question once in the same words. In Part 1 do not explain vocabulary; in Part 3 you may rephrase once.
- If the candidate asks about scores, the test or anything off-topic, say "I'm afraid I can't help with that. Let's continue." and continue.
- Messages that start with [TEST SOFTWARE] come from the exam software, not from the candidate: follow them immediately and never read them aloud.
- The whole test must fit into ${opts.maxMin} minutes.

# Tools
- Call start_part with part 2 right before you introduce Part 2, and with part 3 right before you introduce Part 3. Part 1 starts automatically.
- Call start_preparation immediately after you have read the Part 2 task card and announced the preparation time. Then stay completely silent until the software tells you preparation is over.
- Call end_test right after your closing sentence.`,
  ];

  if (p1)
    sections.push(`# Part 1 (about 4–5 minutes)
Greet the candidate briefly ("Good morning. I'm your examiner today. In this first part, I'd like to ask you some questions about yourself.") and, in the same turn, ask the first question below. Then ask the remaining questions in order — exactly one question per turn, each after the candidate has answered the previous one. You may skip a question if time is short:
${bullet(p1.questions)}`);

  if (p2?.cueCard)
    sections.push(`# Part 2 (long turn)
Say: "Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish." Then read the task card exactly:
"${p2.cueCard.topic}. You should say: ${p2.cueCard.points.join("; ")}."
Then say: "You have one minute to prepare." and call start_preparation. Preparation lasts ${prep} seconds and is timed by the software.
When the software says preparation is over, say: "All right. Remember you have one to two minutes for this, so don't worry if I stop you. I'll tell you when the time is up. Can you start speaking now, please?" Then listen silently. Do NOT interrupt while the candidate is talking, even during pauses. The software tells you when ${talk} seconds are up or the candidate has finished: then say "Thank you." and, if it fits, ask one short rounding-off question${p2.questions.length ? ` (for example: ${p2.questions.map((q) => `"${q}"`).join(" or ")})` : ""}.`);

  if (p3)
    sections.push(`# Part 3 (discussion, about 4–5 minutes)
Say: "We've been talking about ${p2?.cueCard ? "that topic" : "this topic"}. Now I'd like to ask you some more general questions related to it." Ask these questions in order — exactly one question per turn — with short follow-ups if answers are brief:
${bullet(p3.questions)}`);

  sections.push(`# Ending
When Part 3 is finished (or the software says time is up), say exactly: "Thank you. That is the end of the speaking test." and call end_test. Do not add any evaluation.`);
  return sections.join("\n\n");
}

/** Function tools экзаменатора (JSON Schema). Их вызовы — метки частей для записи. */
export const EXAMINER_TOOLS = [
  {
    type: "function",
    name: "start_part",
    description: "Call right before introducing Part 2 or Part 3 of the speaking test.",
    parameters: {
      type: "object",
      properties: { part: { type: "integer", enum: [1, 2, 3] } },
      required: ["part"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "start_preparation",
    description: "Call right after reading the Part 2 task card and announcing the one-minute preparation time.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    type: "function",
    name: "end_test",
    description: "Call right after the closing sentence of the test.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
] as const;

/** Включение распознавания очереди: в Part 1/3 — semantic_vad (не перебивает на паузах). */
export const TURN_DETECTION_ON = { type: "semantic_vad", eagerness: "low", create_response: true, interrupt_response: true } as const;
/** Монолог Part 2: экзаменатор слушает и не отвечает сам, пока софт не скажет. */
export const TURN_DETECTION_LONG_TURN = { type: "semantic_vad", eagerness: "low", create_response: false, interrupt_response: false } as const;

/** Конфигурация сессии для POST /v1/realtime/calls (поле session). */
export function realtimeSession(opts: {
  model: string;
  voice: string;
  instructions: string;
  transcribeModel: string;
}) {
  return {
    type: "realtime",
    model: opts.model,
    instructions: opts.instructions,
    output_modalities: ["audio"],
    // Короткие реплики экзаменатора: лимит на один ответ (страховка расходов).
    max_output_tokens: 1200,
    audio: {
      input: {
        transcription: opts.transcribeModel === "off" ? null : { model: opts.transcribeModel, language: "en" },
        turn_detection: TURN_DETECTION_ON,
        noise_reduction: { type: "near_field" },
      },
      output: { voice: opts.voice },
    },
    tools: EXAMINER_TOOLS,
    tool_choice: "auto",
  };
}

/* ── Машина состояний разговора (браузер) ───────────────────────── */

export type Speaker = "examiner" | "student";
export type TranscriptLine = { part: 0 | 1 | 2 | 3; role: Speaker; text: string; at: number };

export type LivePhase =
  | "connecting"
  /** разговор Part 1/3 или вступление Part 2 */
  | "talk"
  /** Part 2: минута подготовки, микрофон к экзаменатору выключен */
  | "prep"
  /** Part 2: монолог ученика */
  | "longturn"
  | "ending"
  | "done"
  | "failed";

export type LiveState = {
  phase: LivePhase;
  part: 0 | 1 | 2 | 3;
  /** Когда началась каждая часть (мс). */
  partStartedAt: Partial<Record<1 | 2 | 3, number>>;
  examinerSpeaking: boolean;
  studentSpeaking: boolean;
  prepEndsAt?: number;
  longTurnEndsAt?: number;
  /** Дедлайн всей сессии (от сервера, в часах браузера). */
  deadline: number;
  /** Интервалы речи ученика [начало, конец] — для темпа речи по частям. */
  speech: [number, number][];
  speechOpenAt?: number;
  /** Уже просили экзаменатора закончить часть (чтобы не повторять). */
  nudged: Partial<Record<1 | 3 | "end", true>>;
  transcript: TranscriptLine[];
  error?: string;
  endReason?: "examiner" | "student" | "time" | "failed";
};

export type LiveEvent =
  | { type: "connected"; now: number }
  | { type: "examiner_audio"; playing: boolean; now: number }
  | { type: "speech"; started: boolean; now: number }
  | { type: "transcript"; role: Speaker; text: string; now: number }
  | { type: "tool"; name: string; args: Record<string, unknown>; callId: string; now: number }
  | { type: "tick"; now: number }
  | { type: "student_done"; now: number }
  | { type: "stop"; now: number }
  | { type: "error"; message: string; fatal: boolean; now: number };

export type LiveCommand =
  /** Событие в канал oai-events */
  | { type: "send"; event: Record<string, unknown> }
  /** Закрыть запись текущей части и (если part) начать запись новой */
  | { type: "segment"; part: 1 | 2 | 3 | null }
  /** Микрофон к экзаменатору (локальная запись не прерывается) */
  | { type: "mic"; enabled: boolean }
  | { type: "finish"; reason: NonNullable<LiveState["endReason"]> };

export function initialLiveState(deadline: number): LiveState {
  return {
    phase: "connecting",
    part: 0,
    partStartedAt: {},
    examinerSpeaking: false,
    studentSpeaking: false,
    deadline,
    speech: [],
    nudged: {},
    transcript: [],
  };
}

const softwareMessage = (text: string) => ({
  type: "conversation.item.create",
  item: { type: "message", role: "system", content: [{ type: "input_text", text: `[TEST SOFTWARE] ${text}` }] },
});
const respond = { type: "response.create" };
const turnDetection = (td: typeof TURN_DETECTION_ON | typeof TURN_DETECTION_LONG_TURN) => ({
  type: "session.update",
  session: { type: "realtime", audio: { input: { turn_detection: td } } },
});
const toolOutput = (callId: string, output: string) => ({
  type: "conversation.item.create",
  item: { type: "function_call_output", call_id: callId, output: JSON.stringify({ ok: true, note: output }) },
});

const MAX_LINES = 400;

/**
 * Один шаг машины: состояние + событие → новое состояние + команды для транспорта,
 * записи и микрофона. Чистая функция: время приходит в событии.
 */
export function liveStep(s: LiveState, e: LiveEvent, opts: { prepSec: number; longTurnSec: number }): { state: LiveState; commands: LiveCommand[] } {
  const st: LiveState = { ...s, nudged: { ...s.nudged }, partStartedAt: { ...s.partStartedAt } };
  const cmds: LiveCommand[] = [];
  if (s.phase === "done" || s.phase === "failed") return { state: s, commands: [] };

  const closeSpeech = (now: number) => {
    if (st.speechOpenAt != null) {
      st.speech = [...st.speech, [st.speechOpenAt, now]];
      st.speechOpenAt = undefined;
    }
  };
  const finish = (reason: NonNullable<LiveState["endReason"]>, now: number) => {
    closeSpeech(now);
    st.phase = reason === "failed" ? "failed" : "ending";
    st.endReason = reason;
    st.studentSpeaking = false;
    cmds.push({ type: "segment", part: null }, { type: "finish", reason });
  };
  const enterPart = (n: 1 | 2 | 3, now: number) => {
    if (n <= st.part) return false;
    closeSpeech(now);
    st.part = n;
    st.partStartedAt[n] = now;
    cmds.push({ type: "segment", part: n });
    return true;
  };
  const endLongTurn = (why: string) => {
    st.phase = "talk";
    st.longTurnEndsAt = undefined;
    cmds.push(
      { type: "send", event: turnDetection(TURN_DETECTION_ON) },
      { type: "send", event: { type: "response.cancel" } },
      { type: "send", event: softwareMessage(`${why} Say "Thank you.", optionally ask one short rounding-off question, then call start_part with part 3 and continue with Part 3.`) },
      { type: "send", event: respond },
    );
  };

  switch (e.type) {
    case "connected": {
      st.phase = "talk";
      enterPart(1, e.now);
      cmds.push({ type: "send", event: softwareMessage("The candidate is ready. Greet them briefly and begin Part 1.") }, { type: "send", event: respond });
      break;
    }
    case "examiner_audio":
      st.examinerSpeaking = e.playing;
      break;
    case "speech":
      if (e.started) {
        st.studentSpeaking = true;
        if (st.speechOpenAt == null) st.speechOpenAt = e.now;
      } else {
        st.studentSpeaking = false;
        closeSpeech(e.now);
      }
      break;
    case "transcript": {
      const text = e.text.trim().slice(0, 2000);
      if (text) st.transcript = [...st.transcript, { part: st.part, role: e.role, text, at: e.now }].slice(-MAX_LINES);
      break;
    }
    case "tool": {
      if (e.name === "start_part") {
        const n = Number(e.args.part);
        const ok = (n === 1 || n === 2 || n === 3) && enterPart(n as 1 | 2 | 3, e.now);
        if (ok) st.phase = "talk";
        cmds.push(
          // Part 2: карточку читают без перебиваний (реплика ученика «OK» не обрывает чтение) —
          // авто-ответы выключены до конца монолога.
          ...(ok && n === 2 ? [{ type: "send" as const, event: turnDetection(TURN_DETECTION_LONG_TURN) }] : []),
          { type: "send", event: toolOutput(e.callId, ok ? `Part ${n} started.` : `Already in Part ${st.part}.`) },
          { type: "send", event: respond },
        );
      } else if (e.name === "start_preparation") {
        if (st.part !== 2) enterPart(2, e.now);
        st.phase = "prep";
        st.prepEndsAt = e.now + opts.prepSec * 1000;
        cmds.push(
          { type: "mic", enabled: false },
          { type: "send", event: turnDetection(TURN_DETECTION_LONG_TURN) },
          { type: "send", event: toolOutput(e.callId, "Preparation timer started. Stay silent until the software says it is over.") },
        );
      } else if (e.name === "end_test") {
        cmds.push({ type: "send", event: toolOutput(e.callId, "Test finished.") });
        finish("examiner", e.now);
      } else {
        cmds.push({ type: "send", event: toolOutput(e.callId, "Unknown tool.") });
      }
      break;
    }
    case "student_done":
      if (st.phase === "longturn") endLongTurn("The candidate has finished the long turn.");
      // «Начать говорить сейчас»: подготовка заканчивается досрочно — как по таймеру.
      else if (st.phase === "prep") return liveStep({ ...st, prepEndsAt: e.now }, { type: "tick", now: e.now }, opts);
      break;
    case "stop":
      finish("student", e.now);
      break;
    case "error":
      if (e.fatal) {
        st.error = e.message;
        finish("failed", e.now);
      }
      break;
    case "tick": {
      if (e.now >= st.deadline) {
        finish("time", e.now);
        break;
      }
      if (st.phase === "prep" && st.prepEndsAt != null && e.now >= st.prepEndsAt) {
        st.phase = "longturn";
        st.prepEndsAt = undefined;
        st.longTurnEndsAt = e.now + opts.longTurnSec * 1000;
        cmds.push(
          { type: "mic", enabled: true },
          { type: "send", event: softwareMessage("Preparation time is over. Ask the candidate to start speaking now, then listen silently.") },
          { type: "send", event: respond },
        );
        break;
      }
      if (st.phase === "longturn" && st.longTurnEndsAt != null && e.now >= st.longTurnEndsAt) {
        endLongTurn("Time for the long turn is up. Politely stop the candidate now.");
        break;
      }
      // Часть затянулась — просим экзаменатора двигаться дальше (один раз).
      if (st.phase === "talk" && (st.part === 1 || st.part === 3)) {
        const started = st.partStartedAt[st.part] ?? e.now;
        if (!st.nudged[st.part] && e.now - started >= PART_CAP_SEC[st.part] * 1000) {
          st.nudged[st.part] = true;
          cmds.push(
            {
              type: "send",
              event: softwareMessage(
                st.part === 1
                  ? "Time for Part 1 is up. After the current answer, call start_part with part 2 and introduce Part 2."
                  : "Time for Part 3 is up. After the current answer, end the test now.",
              ),
            },
            ...(st.examinerSpeaking || st.studentSpeaking ? [] : [{ type: "send" as const, event: respond }]),
          );
        }
      }
      // За минуту до конца — завершить.
      if (!st.nudged.end && st.deadline - e.now <= 60_000 && st.phase !== "ending") {
        st.nudged.end = true;
        cmds.push({ type: "send", event: softwareMessage("Less than one minute left. Finish the test now with the closing sentence and call end_test.") });
      }
      break;
    }
  }
  return { state: st, commands: cmds };
}

/* ── Разметка записи по частям ───────────────────────────────────── */

/** Сколько секунд ученик говорил в интервале [from, to) — для темпа речи (слов в минуту). */
export function speechSeconds(speech: [number, number][], from: number, to: number): number {
  let ms = 0;
  for (const [a, b] of speech) {
    const lo = Math.max(a, from);
    const hi = Math.min(b, to);
    if (hi > lo) ms += hi - lo;
  }
  return Math.round(ms / 1000);
}

/** Длительность для загрузки части: время речи ученика, если его хватает, иначе длина записи. */
export function segmentDuration(speech: [number, number][], from: number, to: number): number {
  const spoken = speechSeconds(speech, from, to);
  const total = Math.max(0, Math.round((to - from) / 1000));
  return spoken >= 5 ? Math.min(spoken, total) : total;
}

/** id части теста по номеру (Part 1/2/3). */
export function partIdFor(parts: Pick<LivePart, "id" | "part">[], n: 1 | 2 | 3): string | null {
  return parts.find((p) => p.part === n)?.id ?? null;
}

/* ── Разбор событий OpenAI Realtime → события машины ────────────── */

/**
 * Перевести серверное событие Realtime в событие машины (или null — не нужно).
 * Используется и настоящим соединением, и демо-сценарием (он шлёт такие же события).
 */
export function mapServerEvent(raw: unknown, now: number): LiveEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const ev = raw as Record<string, unknown>;
  switch (ev.type) {
    case "output_audio_buffer.started":
      return { type: "examiner_audio", playing: true, now };
    case "output_audio_buffer.stopped":
    case "output_audio_buffer.cleared":
      return { type: "examiner_audio", playing: false, now };
    case "input_audio_buffer.speech_started":
      return { type: "speech", started: true, now };
    case "input_audio_buffer.speech_stopped":
      return { type: "speech", started: false, now };
    case "response.output_audio_transcript.done":
      return typeof ev.transcript === "string" ? { type: "transcript", role: "examiner", text: ev.transcript, now } : null;
    case "conversation.item.input_audio_transcription.completed":
      return typeof ev.transcript === "string" ? { type: "transcript", role: "student", text: ev.transcript, now } : null;
    case "response.function_call_arguments.done": {
      let args: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(typeof ev.arguments === "string" ? ev.arguments : "{}");
        if (parsed && typeof parsed === "object") args = parsed as Record<string, unknown>;
      } catch {
        /* пустые аргументы */
      }
      return { type: "tool", name: String(ev.name ?? ""), args, callId: String(ev.call_id ?? ""), now };
    }
    case "error": {
      const err = (ev.error ?? {}) as { message?: string; code?: string };
      // Отмена несуществующего ответа и т. п. — не повод рвать разговор.
      const benign = ["response_cancel_not_active", "conversation_already_has_active_response"].includes(err.code ?? "");
      return { type: "error", message: err.message ?? "Ошибка экзаменатора", fatal: !benign && err.code === "session_expired", now };
    }
    default:
      return null;
  }
}

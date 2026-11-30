/**
 * Живой AI-экзаменатор: инструкции, машина состояний, разметка записи по частям. Запуск:
 *   npx tsx src/features/mock/live/live.test.ts
 * (без тестового фреймворка — node:assert)
 */
import assert from "node:assert/strict";
import {
  EXAMINER_TOOLS,
  examinerInstructions,
  initialLiveState,
  liveStep,
  mapServerEvent,
  partIdFor,
  realtimeSession,
  segmentDuration,
  speechSeconds,
  type LiveCommand,
  type LiveEvent,
  type LivePart,
  type LiveState,
} from "./script";

const parts: LivePart[] = [
  { id: "S1", part: 1, questions: ["Do you work or study?", "What do you like about your hometown?"] },
  {
    id: "S2",
    part: 2,
    questions: ["Would you like to go there again?"],
    cueCard: { topic: "Describe a place you visited recently", points: ["where it was", "who you went with", "why you liked it"] },
    prepSeconds: 60,
    speakSeconds: 120,
  },
  { id: "S3", part: 3, questions: ["Why do people travel?", "How has tourism changed?"] },
];

/* ── Инструкции ── */
{
  const ins = examinerInstructions(parts, { maxMin: 16 });
  for (const q of [...parts[0].questions, ...parts[2].questions]) assert.ok(ins.includes(q), `вопрос в инструкциях: ${q}`);
  assert.ok(ins.includes("Describe a place you visited recently"), "карточка Part 2");
  assert.ok(ins.includes("where it was; who you went with; why you liked it"), "пункты карточки");
  assert.ok(ins.includes("English only"), "только английский");
  assert.ok(/Never give feedback, corrections, scores/.test(ins), "без оценок и разборов");
  assert.ok(/Never ask for, repeat or comment on the candidate's name/.test(ins), "имя не спрашивать (ПД)");
  assert.ok(ins.includes("16 minutes"), "лимит времени");
  assert.ok(ins.includes("start_preparation") && ins.includes("end_test") && ins.includes("start_part"), "инструменты описаны");
  assert.ok(ins.includes("[TEST SOFTWARE]"), "сообщения софта");
  // Без Part 2 — нет раздела Part 2.
  const no2 = examinerInstructions([parts[0], parts[2]], { maxMin: 10 });
  assert.ok(!no2.includes("# Part 2"));
}

/* ── Конфигурация сессии ── */
{
  const s = realtimeSession({ model: "gpt-realtime-2.1-mini", voice: "marin", instructions: "x", transcribeModel: "gpt-4o-mini-transcribe" });
  assert.equal(s.type, "realtime");
  assert.deepEqual(s.output_modalities, ["audio"]);
  assert.equal(s.audio.input.turn_detection.type, "semantic_vad");
  assert.equal(s.audio.input.transcription?.language, "en");
  assert.equal(s.tools, EXAMINER_TOOLS);
  assert.ok(s.max_output_tokens > 0);
  const off = realtimeSession({ model: "m", voice: "v", instructions: "x", transcribeModel: "off" });
  assert.equal(off.audio.input.transcription, null);
}

/* ── Машина состояний: полный экзамен ── */
const OPTS = { prepSec: 60, longTurnSec: 120 };
function drive(s0: LiveState, events: LiveEvent[]) {
  let s = s0;
  const all: LiveCommand[] = [];
  for (const e of events) {
    const r = liveStep(s, e, OPTS);
    s = r.state;
    all.push(...r.commands);
  }
  return { s, all };
}
const segments = (cmds: LiveCommand[]) => cmds.filter((c) => c.type === "segment").map((c) => (c as { part: number | null }).part);
const sends = (cmds: LiveCommand[]) => cmds.filter((c) => c.type === "send").map((c) => (c as { event: Record<string, unknown> }).event);

{
  const T = 1_000_000;
  const deadline = T + 16 * 60_000;
  let { s, all } = drive(initialLiveState(deadline), [{ type: "connected", now: T }]);
  assert.equal(s.phase, "talk");
  assert.equal(s.part, 1, "Part 1 начинается сразу");
  assert.deepEqual(segments(all), [1], "запись Part 1 начата");
  assert.ok(sends(all).some((e) => e.type === "response.create"), "экзаменатор начинает");

  // Ученик отвечает 10 с
  ({ s, all } = drive(s, [
    { type: "speech", started: true, now: T + 5_000 },
    { type: "speech", started: false, now: T + 15_000 },
    { type: "transcript", role: "student", text: "I study economics.", now: T + 15_500 },
  ]));
  assert.deepEqual(s.speech, [[T + 5_000, T + 15_000]]);
  assert.equal(s.transcript.at(-1)?.part, 1);

  // Экзаменатор переходит к Part 2
  ({ s, all } = drive(s, [{ type: "tool", name: "start_part", args: { part: 2 }, callId: "c1", now: T + 60_000 }]));
  assert.equal(s.part, 2);
  assert.deepEqual(segments(all), [2], "запись Part 1 закрыта, Part 2 начата");
  const out = sends(all);
  assert.equal(out[0].type, "session.update", "Part 2: карточку не перебивают — авто-ответы выключены");
  assert.equal((out[0].session as { audio: { input: { turn_detection: { create_response: boolean } } } }).audio.input.turn_detection.create_response, false);
  assert.equal((out[1].item as { type: string; call_id: string }).type, "function_call_output");
  assert.equal((out[1].item as { call_id: string }).call_id, "c1");
  assert.equal(out[2].type, "response.create");

  // Повторный start_part 2 и откат к 1 — игнорируются
  ({ s, all } = drive(s, [
    { type: "tool", name: "start_part", args: { part: 2 }, callId: "c2", now: T + 61_000 },
    { type: "tool", name: "start_part", args: { part: 1 }, callId: "c3", now: T + 62_000 },
  ]));
  assert.equal(s.part, 2);
  assert.deepEqual(segments(all), []);

  // Подготовка: микрофон к экзаменатору выключен, VAD без авто-ответа
  ({ s, all } = drive(s, [{ type: "tool", name: "start_preparation", args: {}, callId: "c4", now: T + 70_000 }]));
  assert.equal(s.phase, "prep");
  assert.ok(all.some((c) => c.type === "mic" && !c.enabled));
  assert.ok(sends(all).some((e) => e.type === "session.update"));
  assert.ok(!sends(all).some((e) => e.type === "response.create"), "во время подготовки экзаменатор молчит");

  // Минута прошла → монолог
  ({ s, all } = drive(s, [{ type: "tick", now: T + 130_000 }]));
  assert.equal(s.phase, "longturn");
  assert.ok(all.some((c) => c.type === "mic" && c.enabled));
  assert.equal(s.longTurnEndsAt, T + 130_000 + 120_000);

  // 2 минуты → экзаменатор останавливает, возвращается обычный VAD
  ({ s, all } = drive(s, [{ type: "tick", now: T + 250_000 }]));
  assert.equal(s.phase, "talk");
  const ev = sends(all);
  assert.ok(ev.some((e) => e.type === "session.update"));
  assert.ok(ev.some((e) => e.type === "response.create"));

  // Part 3 и конец
  ({ s, all } = drive(s, [
    { type: "tool", name: "start_part", args: { part: 3 }, callId: "c5", now: T + 260_000 },
    { type: "speech", started: true, now: T + 270_000 },
    { type: "tool", name: "end_test", args: {}, callId: "c6", now: T + 500_000 },
  ]));
  assert.equal(s.phase, "ending");
  assert.equal(s.endReason, "examiner");
  assert.deepEqual(segments(all), [3, null], "Part 3 начата и закрыта");
  assert.ok(all.some((c) => c.type === "finish" && c.reason === "examiner"));
  assert.deepEqual(s.speech.at(-1), [T + 270_000, T + 500_000], "незакрытый интервал речи закрыт при завершении");

  // После завершения события игнорируются (но «ending» ещё принимает реплики)
  const after = liveStep({ ...s, phase: "done" }, { type: "tick", now: T + 600_000 }, OPTS);
  assert.deepEqual(after.commands, []);
}

/* ── «Начать говорить сейчас» и «Я закончил(а)» ── */
{
  const T = 0;
  let { s } = drive(initialLiveState(T + 900_000), [
    { type: "connected", now: T },
    { type: "tool", name: "start_preparation", args: {}, callId: "p", now: T + 1000 },
  ]);
  assert.equal(s.part, 2, "start_preparation без start_part — всё равно Part 2");
  ({ s } = drive(s, [{ type: "student_done", now: T + 5000 }]));
  assert.equal(s.phase, "longturn", "подготовка закончена досрочно");
  const r = drive(s, [{ type: "student_done", now: T + 30_000 }]);
  assert.equal(r.s.phase, "talk", "монолог закончен по кнопке");
  assert.ok(sends(r.all).some((e) => e.type === "response.create"));
}

/* ── Лимиты времени ── */
{
  const T = 0;
  let { s, all } = drive(initialLiveState(T + 16 * 60_000), [{ type: "connected", now: T }, { type: "tick", now: T + 5.6 * 60_000 }]);
  assert.ok(s.nudged[1], "Part 1 затянулась — подсказка экзаменатору");
  assert.ok(sends(all).some((e) => JSON.stringify(e).includes("Time for Part 1 is up")));
  ({ s, all } = drive(s, [{ type: "tick", now: T + 5.7 * 60_000 }]));
  assert.ok(!sends(all).some((e) => JSON.stringify(e).includes("Time for Part 1 is up")), "подсказка один раз");
  ({ s, all } = drive(s, [{ type: "tick", now: T + 16 * 60_000 }]));
  assert.equal(s.endReason, "time");
  assert.deepEqual(segments(all), [null]);
}

/* ── Ученик нажал «Завершить», сбой связи ── */
{
  const a = drive(initialLiveState(1e9), [{ type: "connected", now: 0 }, { type: "stop", now: 10 }]);
  assert.equal(a.s.endReason, "student");
  const b = drive(initialLiveState(1e9), [{ type: "connected", now: 0 }, { type: "error", message: "x", fatal: true, now: 10 }]);
  assert.equal(b.s.phase, "failed");
  assert.ok(b.all.some((c) => c.type === "finish" && c.reason === "failed"));
  assert.deepEqual(segments(b.all), [1, null], "запись части закрывается и при сбое — сохраняем, что успели");
  const c = drive(initialLiveState(1e9), [{ type: "connected", now: 0 }, { type: "error", message: "x", fatal: false, now: 10 }]);
  assert.equal(c.s.phase, "talk", "нефатальная ошибка не рвёт разговор");
}

/* ── Разметка по частям ── */
{
  const speech: [number, number][] = [
    [0, 10_000],
    [20_000, 50_000],
    [60_000, 65_000],
  ];
  assert.equal(speechSeconds(speech, 0, 30_000), 20);
  assert.equal(speechSeconds(speech, 30_000, 100_000), 25);
  assert.equal(segmentDuration(speech, 0, 120_000), 45, "время речи ученика, а не длина записи");
  assert.equal(segmentDuration([], 0, 90_000), 90, "без событий речи — длина записи");
  assert.equal(segmentDuration([[0, 2000]], 0, 90_000), 90, "речи меньше 5 с — длина записи");
  assert.equal(partIdFor(parts, 2), "S2");
  assert.equal(partIdFor([parts[0]], 3), null);
}

/* ── События OpenAI → события машины ── */
{
  assert.deepEqual(mapServerEvent({ type: "output_audio_buffer.started" }, 1), { type: "examiner_audio", playing: true, now: 1 });
  assert.deepEqual(mapServerEvent({ type: "input_audio_buffer.speech_stopped" }, 2), { type: "speech", started: false, now: 2 });
  assert.deepEqual(mapServerEvent({ type: "response.output_audio_transcript.done", transcript: "Hello" }, 3), {
    type: "transcript",
    role: "examiner",
    text: "Hello",
    now: 3,
  });
  assert.deepEqual(mapServerEvent({ type: "conversation.item.input_audio_transcription.completed", transcript: "Hi" }, 4), {
    type: "transcript",
    role: "student",
    text: "Hi",
    now: 4,
  });
  const tool = mapServerEvent({ type: "response.function_call_arguments.done", name: "start_part", call_id: "x", arguments: '{"part":3}' }, 5);
  assert.deepEqual(tool, { type: "tool", name: "start_part", args: { part: 3 }, callId: "x", now: 5 });
  const bad = mapServerEvent({ type: "response.function_call_arguments.done", name: "end_test", call_id: "y", arguments: "{oops" }, 6);
  assert.deepEqual(bad, { type: "tool", name: "end_test", args: {}, callId: "y", now: 6 });
  assert.equal(mapServerEvent({ type: "response.output_audio.delta" }, 7), null);
  assert.equal(mapServerEvent(null, 7), null);
  const benign = mapServerEvent({ type: "error", error: { code: "response_cancel_not_active", message: "no" } }, 8);
  assert.equal(benign?.type === "error" && benign.fatal, false);
}

console.log("live examiner tests: ok");

import "server-only";

/**
 * Распознавание речи (Speaking). Провайдер выбирается по env:
 *
 *   ELEVENLABS_API_KEY → ElevenLabs Scribe   (POST https://api.elevenlabs.io/v1/speech-to-text)
 *                        модель: ELEVENLABS_STT_MODEL (по умолчанию scribe_v1)
 *   OPENAI_API_KEY     → OpenAI transcription (POST https://api.openai.com/v1/audio/transcriptions)
 *                        модель: OPENAI_STT_MODEL (по умолчанию gpt-transcribe, $0.0045/мин — https://developers.openai.com/api/docs/pricing)
 *   ничего             → null (демо-режим: расшифровка «—»)
 *
 * Если заданы оба — используется ElevenLabs (отдаёт тайминги слов → темп и паузы).
 * В провайдер уходит только аудио ответа, без имени и контактов ученика.
 *
 * TODO(pronunciation): сюда же подключить API оценки произношения
 * (например, Azure Pronunciation Assessment / SpeechAce) и передавать его
 * результат в gradeSpeaking как SpeechMetrics.pronunciation. Пока критерий P
 * оценивается консервативно по косвенным признакам в расшифровке.
 */

export type SpeechMetrics = {
  durationSec?: number;
  wordsPerMinute?: number;
  /** Паузы длиннее 2 секунд между словами. */
  longPauses?: number;
  /** Слова-паразиты (um, uh, er, like…) по расшифровке. */
  fillers?: number;
  /** Оценка произношения внешним API (0–100), когда подключим. */
  pronunciation?: number;
};

export type Transcript = { text: string; provider: string; metrics: SpeechMetrics };

export interface SttProvider {
  name: string;
  transcribe(audio: Uint8Array, contentType: string): Promise<Transcript>;
}

const FILLERS = /\b(um+|uh+|er+|erm|ah+|hmm+|you know|i mean|like)\b/gi;

function textMetrics(text: string, durationSec?: number): SpeechMetrics {
  const words = text.split(/\s+/).filter(Boolean).length;
  return {
    durationSec,
    wordsPerMinute: durationSec ? Math.round((words / durationSec) * 60) : undefined,
    fillers: (text.match(FILLERS) ?? []).length,
  };
}

function extFor(contentType: string) {
  if (contentType.includes("webm")) return "webm";
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("wav")) return "wav";
  if (contentType.includes("mp4") || contentType.includes("m4a")) return "m4a";
  return "mp3";
}

const elevenLabs = (apiKey: string): SttProvider => ({
  name: "elevenlabs",
  async transcribe(audio, contentType) {
    const form = new FormData();
    form.append("model_id", process.env.ELEVENLABS_STT_MODEL || "scribe_v1");
    form.append("language_code", "en");
    form.append("tag_audio_events", "false");
    form.append("file", new Blob([new Uint8Array(audio)], { type: contentType }), `answer.${extFor(contentType)}`);
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": apiKey },
      body: form,
    });
    if (!res.ok) throw new Error(`ElevenLabs STT ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as {
      text: string;
      words?: { text: string; type: string; start?: number; end?: number }[];
    };
    const words = (json.words ?? []).filter((w) => w.type === "word" && w.start != null && w.end != null);
    let longPauses = 0;
    for (let i = 1; i < words.length; i++) if (words[i].start! - words[i - 1].end! > 2) longPauses++;
    const durationSec = words.length ? words[words.length - 1].end! - words[0].start! : undefined;
    return {
      text: json.text.trim(),
      provider: "elevenlabs",
      metrics: { ...textMetrics(json.text, durationSec), longPauses },
    };
  },
});

const openAi = (apiKey: string): SttProvider => ({
  name: "openai",
  async transcribe(audio, contentType) {
    const form = new FormData();
    form.append("model", process.env.OPENAI_STT_MODEL || "gpt-transcribe");
    form.append("language", "en");
    form.append("response_format", "json");
    form.append("file", new Blob([new Uint8Array(audio)], { type: contentType }), `answer.${extFor(contentType)}`);
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) throw new Error(`OpenAI STT ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as { text: string };
    return { text: json.text.trim(), provider: "openai", metrics: textMetrics(json.text) };
  },
});

export function getSttProvider(): SttProvider | null {
  if (process.env.ELEVENLABS_API_KEY) return elevenLabs(process.env.ELEVENLABS_API_KEY);
  if (process.env.OPENAI_API_KEY) return openAi(process.env.OPENAI_API_KEY);
  return null;
}

/** Дополнить метрики длительностью, известной из записи (durationSec из ответа). */
export function withDuration(t: Transcript, durationSec?: number): Transcript {
  if (!durationSec || t.metrics.durationSec) return t;
  return { ...t, metrics: { ...t.metrics, ...textMetrics(t.text, durationSec), longPauses: t.metrics.longPauses } };
}

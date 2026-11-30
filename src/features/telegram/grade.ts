import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { dailySpeaking, type FeedbackBody, type Lang } from "@/lib/db/schema";
import { sendMessage, telegramConfigured } from "@/lib/messaging";
import { telegramDownload } from "@/lib/messaging/providers";
import { newKey, putObject, sniffAudio, UPLOAD_TYPES } from "@/lib/storage";
// Публичный вход модуля grading: проверяет согласие, распознаёт речь и пишет разбор на языке ученика (pref:lang).
import { gradeSpeakingAnswer } from "@/features/grading";
import { promptText, type DailyPrompt } from "@/content/speaking-daily";
import { BOT } from "./texts";

/**
 * Голосовой ответ из Telegram → хранилище (РК) → распознавание → оценка → ответ в чат.
 * Согласие проверено до вызова (bot.ts). В AI уходит только аудио/расшифровка и текст вопроса.
 */

export const MAX_VOICE_BYTES = 10 * 1024 * 1024;

/** Демо-оценка (AI/STT не подключены): движок пишет об этом в summary. */
export const isDemoFeedback = (fb: FeedbackBody | null | undefined) => Boolean(fb?.summary?.includes("Демо-режим"));

/** В разработке без TELEGRAM_BOT_TOKEN «скачивание» берёт тестовую запись из scripts/fixtures. */
async function download(fileId: string): Promise<Uint8Array> {
  if (telegramConfigured()) return telegramDownload(fileId, MAX_VOICE_BYTES);
  if (process.env.NODE_ENV === "production") throw new Error("TELEGRAM_BOT_TOKEN не задан");
  const p = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "scripts/fixtures/speaking-sample.ogg");
  return new Uint8Array(await readFile(p));
}

export async function gradeVoiceAnswer(opts: {
  rowId: string;
  userId: string;
  chatId: string;
  fileId: string;
  durationSec: number;
  prompt: DailyPrompt;
  lang: Lang;
}) {
  const t = BOT[opts.lang];
  try {
    const audio = await download(opts.fileId);
    const ext = sniffAudio(audio);
    if (!ext) throw new Error("Не аудио: неизвестная сигнатура файла");
    const key = await putObject(newKey({ userId: opts.userId }, "daily-speaking", ext), audio, UPLOAD_TYPES[ext]);
    await db.update(dailySpeaking).set({ audioKey: key }).where(eq(dailySpeaking.id, opts.rowId));

    const result = await gradeSpeakingAnswer({
      userId: opts.userId,
      audioKey: key,
      prompt: promptText(opts.prompt),
      part: opts.prompt.part,
      durationSec: opts.durationSec,
    });
    const transcript = result.transcript;
    const body: FeedbackBody = result.body;
    await db
      .update(dailySpeaking)
      // Демо-оценка помечена в summary самим движком («Демо-режим: …») — см. isDemoFeedback.
      .set({ status: "graded", transcript: transcript ?? null, feedback: body })
      .where(and(eq(dailySpeaking.id, opts.rowId), eq(dailySpeaking.status, "pending")));

    await sendMessage({ channel: "telegram", to: opts.chatId, text: t.result(body, opts.prompt.part, result.model === "demo") });
  } catch (e) {
    console.error("[telegram] grade", opts.rowId, e);
    await db.update(dailySpeaking).set({ status: "failed" }).where(eq(dailySpeaking.id, opts.rowId));
    await sendMessage({ channel: "telegram", to: opts.chatId, text: t.failed });
  }
}

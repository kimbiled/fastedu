import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { dailySpeaking, telegramLink, user, type Lang } from "@/lib/db/schema";
import { putState } from "@/lib/user-state";
import { sendMessage } from "@/lib/messaging";
import { readLang } from "@/features/digest/prefs";
import { rootUrl } from "@/config/platform";
import { BOT } from "./texts";
import { aiIsExternal, cabinetUrl, ensureDay, hasAiConsent, kzDay, linkByChat, redeemLinkCode, sendDailyQuestion } from "./core";
import { gradeVoiceAnswer, MAX_VOICE_BYTES } from "./grade";

/**
 * Обработка обновлений Telegram (вебхук). Только личные чаты.
 * Минимум данных в Telegram: ответы бота не содержат ничего, кроме имени аккаунта при привязке,
 * вопроса и разбора ответа.
 */

type TgUser = { id: number; language_code?: string };
type TgVoice = { file_id: string; duration?: number; file_size?: number; mime_type?: string };
export type TgUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: TgUser;
    text?: string;
    voice?: TgVoice;
    audio?: TgVoice;
  };
};

/** Telegram может прислать одно обновление повторно — помним последние id (на процесс). */
const seen = ((globalThis as unknown as { __tgSeen?: Set<number> }).__tgSeen ??= new Set<number>());
function firstTime(id: number) {
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > 2000) seen.delete(seen.values().next().value!);
  return true;
}

const reply = (chatId: string, text: string) => sendMessage({ channel: "telegram", to: chatId, text });

/** Язык: выбор пользователя (pref:lang), для непривязанных — язык клиента Telegram. */
async function langFor(userId: string | null, from?: TgUser): Promise<Lang> {
  if (userId) return readLang(userId);
  return from?.language_code === "kk" ? "kk" : "ru";
}

/**
 * @param later — отложить тяжёлую работу (оценку голоса) до после ответа вебхуку
 *                (after() из next/server): Telegram ждёт 200 быстро, иначе повторяет.
 */
export async function handleUpdate(u: TgUpdate, later: (job: () => Promise<void>) => void) {
  const m = u.message;
  if (!m || m.chat.type !== "private" || !firstTime(u.update_id)) return;
  const chatId = String(m.chat.id);
  const link = await linkByChat(chatId);
  const userId = link?.userId ?? null;
  let lang = await langFor(userId, m.from);
  const t = () => BOT[lang];

  const text = m.text?.trim() ?? "";
  if (text.startsWith("/")) {
    const [rawCmd, ...args] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().replace(/@.*$/, "");
    const arg = args.join(" ").trim();

    if (cmd === "/start") {
      if (arg) {
        const linked = await redeemLinkCode(arg, chatId);
        if (!linked) return void (await reply(chatId, t().badCode));
        lang = await readLang(linked.userId);
        const u2 = await db.query.user.findFirst({ where: eq(user.id, linked.userId), columns: { name: true } });
        await reply(chatId, t().linked(u2?.name.split(/\s+/)[0] ?? ""));
        await sendDailyQuestion(linked.userId, chatId, { force: true, lang });
        return;
      }
      if (!userId) return void (await reply(chatId, t().notLinked(rootUrl("/signup"))));
      await db.update(telegramLink).set({ dailySpeaking: true }).where(eq(telegramLink.userId, userId));
      return void (await reply(chatId, t().resumed));
    }

    if (cmd === "/help") return void (await reply(chatId, userId ? t().help : t().notLinked(rootUrl("/signup"))));
    if (!userId) return void (await reply(chatId, t().notLinked(rootUrl("/signup"))));

    if (cmd === "/stop") {
      await db.update(telegramLink).set({ dailySpeaking: false }).where(eq(telegramLink.userId, userId));
      return void (await reply(chatId, t().stop));
    }
    if (cmd === "/lang") {
      const v = arg.toLowerCase();
      if (v !== "ru" && v !== "kk") return void (await reply(chatId, t().langUsage));
      await putState(userId, "pref:lang", v);
      lang = v;
      return void (await reply(chatId, t().langSet));
    }
    if (cmd === "/question" || cmd === "/today") {
      await sendDailyQuestion(userId, chatId, { force: true, lang });
      return;
    }
    return void (await reply(chatId, t().help));
  }

  if (!userId) return void (await reply(chatId, t().notLinked(rootUrl("/signup"))));

  const voice = m.voice ?? m.audio;
  if (!voice) return void (await reply(chatId, t().textOnly));

  const duration = voice.duration ?? 0;
  if (duration > 180 || (voice.file_size ?? 0) > MAX_VOICE_BYTES) return void (await reply(chatId, t().tooLong));
  if (duration < 3) return void (await reply(chatId, t().tooShort));

  // Закон РК о ПД: голос уходит в зарубежный AI только с согласием.
  if (aiIsExternal() && !(await hasAiConsent(userId))) {
    return void (await reply(chatId, t().noConsent(await cabinetUrl(userId))));
  }

  const day = kzDay();
  const existing = await db.query.dailySpeaking.findFirst({ where: and(eq(dailySpeaking.userId, userId), eq(dailySpeaking.day, day)) });
  if (!existing) {
    // Вопрос сегодня ещё не задан — не оцениваем ответ на неизвестный вопрос.
    await reply(chatId, t().askFirst);
    await sendDailyQuestion(userId, chatId, { day, force: true, lang });
    return;
  }
  if (existing.status === "graded") return void (await reply(chatId, t().alreadyGraded));

  const row = await ensureDay(userId, day);
  const [claimed] = await db
    .update(dailySpeaking)
    .set({ status: "pending" })
    .where(and(eq(dailySpeaking.id, row.id), inArray(dailySpeaking.status, ["asked", "failed"])))
    .returning({ id: dailySpeaking.id });
  if (!claimed) return void (await reply(chatId, t().pending));

  await reply(chatId, t().received);
  later(() =>
    gradeVoiceAnswer({ rowId: row.id, userId, chatId, fileId: voice.file_id, durationSec: duration, prompt: row.prompt, lang }),
  );
}

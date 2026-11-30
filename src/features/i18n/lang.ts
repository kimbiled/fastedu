import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userState, type Lang } from "@/lib/db/schema";
import { DEFAULT_LANG, isLang } from "./dict";

/** Ключ настройки в user_state. */
export const LANG_KEY = "pref:lang";

/**
 * Язык пользователя (разборы AI, PDF-отчёты, объяснения): pref:lang → «ru».
 * Читает настройку любого пользователя по id — нужно, когда AI пишет разбор
 * ученику или отчёт уходит родителю. Возвращает только язык, ничего личного.
 * Без зависимости от сессии — модуль можно импортировать из скриптов (tsx).
 * Язык текущего пользователя — getMyLang() в ./my-lang.
 */
export const getLang = cache(async (userId: string | null | undefined): Promise<Lang> => {
  if (!userId) return DEFAULT_LANG;
  const row = await db.query.userState
    .findFirst({ where: and(eq(userState.userId, userId), eq(userState.key, LANG_KEY)), columns: { value: true } })
    .catch(() => undefined);
  return isLang(row?.value) ? row.value : DEFAULT_LANG;
});

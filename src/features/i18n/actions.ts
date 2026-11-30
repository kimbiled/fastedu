"use server";
import { refresh } from "next/cache";
import { getSession } from "@/lib/session";
import { putState } from "@/lib/user-state";
import { isLang } from "./dict";
import { LANG_KEY } from "./lang";

/**
 * Сохранить язык разборов и отчётов (pref:lang). Только свой: id берётся из сессии,
 * поэтому action не привязан к школе и не требует requireSchoolAccess.
 */
export async function setLangAction(lang: string): Promise<{ ok: boolean }> {
  if (!isLang(lang)) return { ok: false };
  const session = await getSession();
  if (!session) return { ok: false };
  try {
    await putState(session.user.id, LANG_KEY, lang);
  } catch {
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

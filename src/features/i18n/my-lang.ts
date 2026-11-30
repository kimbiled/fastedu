import "server-only";
import type { Lang } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { getLang } from "./lang";

/** Язык текущего пользователя из сессии (pref:lang → «ru»). */
export async function getMyLang(): Promise<Lang> {
  const session = await getSession();
  return getLang(session?.user.id);
}

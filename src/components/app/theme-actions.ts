"use server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/session";
import { putState } from "@/lib/user-state";
import { isTheme, THEME_COOKIE } from "./theme";

/** Сохранить тему: cookie на этом хосте (рендер без мигания) + pref:theme в базе (на всех устройствах). */
export async function setThemeAction(theme: string): Promise<{ ok: boolean }> {
  if (!isTheme(theme)) return { ok: false };
  (await cookies()).set(THEME_COOKIE, theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const session = await getSession();
  if (!session) return { ok: true };
  try {
    await putState(session.user.id, "pref:theme", theme);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

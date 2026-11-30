import "server-only";
import { cookies } from "next/headers";
import { getState } from "@/lib/user-state";

export type Theme = "paper" | "board";
export const THEME_COOKIE = "theme";
export const isTheme = (v: unknown): v is Theme => v === "paper" || v === "board";

/**
 * Тема кабинета для серверного рендера — без мигания.
 * Порядок: cookie (быстро, на этом хосте) → pref:theme из базы
 * (выбор, сделанный на другом устройстве или хосте) → «Бумага».
 */
export async function getTheme(): Promise<Theme> {
  const c = (await cookies()).get(THEME_COOKIE)?.value;
  if (isTheme(c)) return c;
  const stored = await getState<Theme>("pref:theme").catch(() => null);
  return isTheme(stored?.value) ? stored.value : "paper";
}

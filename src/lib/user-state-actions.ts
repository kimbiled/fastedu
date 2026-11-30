"use server";
import { getSession } from "@/lib/session";
import { deleteState, putState, STATE_KEY_RE } from "@/lib/user-state";

/** Сохранить черновик/флаг текущего пользователя. Возвращает время сохранения (ISO). */
export async function saveStateAction(key: string, value: unknown): Promise<{ ok: true; savedAt: string } | { ok: false }> {
  const session = await getSession();
  if (!session || !STATE_KEY_RE.test(key)) return { ok: false };
  try {
    return { ok: true, savedAt: await putState(session.user.id, key, value) };
  } catch {
    return { ok: false };
  }
}

export async function clearStateAction(key: string): Promise<void> {
  const session = await getSession();
  if (!session || !STATE_KEY_RE.test(key)) return;
  await deleteState(session.user.id, key);
}

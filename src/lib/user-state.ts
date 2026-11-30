import "server-only";
import { and, eq, like, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { userState } from "@/lib/db/schema";
import { getSession } from "@/lib/session";

/**
 * Личное состояние пользователя: черновики, пройденные туры, настройки.
 * Только текущий пользователь из сессии — ключи чужих людей недоступны по построению.
 *
 * Ключи: draft:<что>:<id> · tour:<поверхность> · pref:<имя>
 */
export const STATE_KEY_RE = /^(draft|tour|pref):[a-z0-9:_-]{1,160}$/;
export const MAX_STATE_BYTES = 200_000;

export type Stored<T> = { value: T; updatedAt: string };

export async function getState<T>(key: string): Promise<Stored<T> | null> {
  if (!STATE_KEY_RE.test(key)) return null;
  const session = await getSession();
  if (!session) return null;
  const row = await db.query.userState.findFirst({
    where: and(eq(userState.userId, session.user.id), eq(userState.key, key)),
  });
  return row ? { value: row.value as T, updatedAt: row.updatedAt.toISOString() } : null;
}

/** Все ключи с префиксом (например, "draft:" — для карточки «Продолжить»). */
export async function listState(prefix: string) {
  const session = await getSession();
  if (!session || !/^(draft|tour|pref):[a-z0-9:_-]*$/.test(prefix)) return [];
  const rows = await db
    .select()
    .from(userState)
    .where(and(eq(userState.userId, session.user.id), like(userState.key, `${prefix}%`)));
  return rows.map((r) => ({ key: r.key, value: r.value, updatedAt: r.updatedAt.toISOString() }));
}

export async function putState(userId: string, key: string, value: unknown) {
  if (!STATE_KEY_RE.test(key)) throw new Error("bad state key");
  const json = JSON.stringify(value);
  if (json.length > MAX_STATE_BYTES) throw new Error("state too large");
  const now = new Date();
  await db
    .insert(userState)
    .values({ userId, key, value, updatedAt: now })
    .onConflictDoUpdate({ target: [userState.userId, userState.key], set: { value, updatedAt: now } });
  return now.toISOString();
}

export async function deleteState(userId: string, key: string) {
  await db.delete(userState).where(and(eq(userState.userId, userId), eq(userState.key, key)));
}

/* ── Серверные счётчики (квоты) ─────────────────────────────────────
 * Ключи quota:<что>:<период> НЕ проходят STATE_KEY_RE, поэтому их нельзя прочитать,
 * перезаписать или удалить из браузера (saveStateAction/clearStateAction/listState).
 * Меняются только здесь, атомарно.
 */
export const QUOTA_KEY_RE = /^quota:[a-z0-9:_-]{1,160}$/;

/**
 * Взять одну единицу квоты: +1, если счётчик ещё меньше limit. Атомарно (один upsert),
 * параллельные запросы не проскочат лимит. Возвращает { ok, used } — used после попытки.
 */
export async function takeQuota(userId: string, key: string, limit: number): Promise<{ ok: boolean; used: number }> {
  if (!QUOTA_KEY_RE.test(key)) throw new Error("bad quota key");
  const rows = await db.execute<{ value: unknown }>(sql`
    insert into user_state (user_id, key, value, updated_at)
    values (${userId}, ${key}, '1'::jsonb, now())
    on conflict (user_id, key) do update
      set value = to_jsonb(coalesce((user_state.value #>> '{}')::int, 0) + 1), updated_at = now()
      where coalesce((user_state.value #>> '{}')::int, 0) < ${limit}
    returning value`);
  const row = [...rows][0];
  if (row) return { ok: true, used: Number(row.value) };
  const cur = await db.query.userState.findFirst({ where: and(eq(userState.userId, userId), eq(userState.key, key)) });
  return { ok: false, used: Number(cur?.value ?? limit) };
}

/** Вернуть единицу квоты (запрос к провайдеру не состоялся). */
export async function releaseQuota(userId: string, key: string) {
  if (!QUOTA_KEY_RE.test(key)) throw new Error("bad quota key");
  await db.execute(sql`
    update user_state set value = to_jsonb(greatest(coalesce((value #>> '{}')::int, 0) - 1, 0)), updated_at = now()
    where user_id = ${userId} and key = ${key}`);
}

/** Удалить старые счётчики с этим префиксом, кроме текущего ключа. */
export async function pruneQuota(userId: string, prefix: string, keep: string) {
  if (!QUOTA_KEY_RE.test(keep) || !keep.startsWith(prefix)) return;
  await db.execute(sql`delete from user_state where user_id = ${userId} and key like ${`${prefix}%`} and key <> ${keep}`);
}

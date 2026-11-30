import "server-only";
import { and, eq } from "drizzle-orm";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { generateRandomString } from "better-auth/crypto";
import * as z from "zod";
import { db } from "@/lib/db";
import { membership, school } from "@/lib/db/schema";

/**
 * Передача входа с корневого домена на поддомен новой школы.
 *
 * Сессия живёт на хосте входа (cookie без domain), поэтому после регистрации школы
 * на корне владелец раньше снова видел форму входа на поддомене. Теперь:
 *
 *   1. signupSchool (корень) выпускает одноразовый токен: 32 случайных символа,
 *      в базе только SHA-256 (verification.identifier = "school-handoff:<hash>"),
 *      значение — { userId, slug }, срок жизни 60 секунд.
 *   2. Браузер отправляет токен POST-ом на <slug>.<ROOT_DOMAIN>/handoff
 *      (route.ts; токен в теле, не в адресе — не попадает в историю и логи).
 *   3. Поддомен погашает токен (атомарно, второй раз не сработает), сверяет школу
 *      с хостом и членство, создаёт НОВУЮ сессию и ставит свою cookie.
 *
 * Оба эндпоинта server-only: в HTTP-роутер Better Auth не попадают,
 * доступны только через auth.api.* из нашего кода.
 * Это тот же механизм, что плагин one-time-token, но токен привязан
 * к пользователю и школе, а сессия на корне не создаётся вовсе.
 */

const PREFIX = "school-handoff:";
export const HANDOFF_TTL_SECONDS = 60;

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Buffer.from(digest).toString("base64url");
}

const payloadSchema = z.object({ userId: z.string().min(1), slug: z.string().min(1) });

export const schoolHandoff = () =>
  ({
    id: "school-handoff",
    endpoints: {
      /** Выпустить токен. Вызывать только сразу после создания школы. */
      issueSchoolHandoff: createAuthEndpoint.serverOnly(
        { method: "POST", body: payloadSchema },
        async (c) => {
          const token = generateRandomString(32);
          await c.context.internalAdapter.createVerificationValue({
            identifier: PREFIX + (await hashToken(token)),
            value: JSON.stringify({ userId: c.body.userId, slug: c.body.slug }),
            expiresAt: new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000),
          });
          return c.json({ token });
        },
      ),

      /**
       * Погасить токен на поддомене школы и поставить cookie сессии этого хоста.
       * slug — из Host запроса, не из формы.
       */
      consumeSchoolHandoff: createAuthEndpoint.serverOnly(
        { method: "POST", body: z.object({ token: z.string().min(1).max(256), slug: z.string().min(1) }) },
        async (c) => {
          // consumeVerificationValue удаляет строку в транзакции и сам отбрасывает просроченные.
          const row = await c.context.internalAdapter.consumeVerificationValue(
            PREFIX + (await hashToken(c.body.token)),
          );
          if (!row) throw new APIError("BAD_REQUEST", { message: "Ссылка входа устарела" });

          let payload: z.infer<typeof payloadSchema>;
          try {
            payload = payloadSchema.parse(JSON.parse(row.value));
          } catch {
            throw new APIError("BAD_REQUEST", { message: "Ссылка входа повреждена" });
          }
          if (payload.slug !== c.body.slug) throw new APIError("FORBIDDEN", { message: "Другая школа" });

          const [m] = await db
            .select({ id: membership.id })
            .from(membership)
            .innerJoin(school, eq(school.id, membership.schoolId))
            .where(and(eq(school.slug, payload.slug), eq(membership.userId, payload.userId)))
            .limit(1);
          if (!m) throw new APIError("FORBIDDEN", { message: "Нет доступа к школе" });

          const user = await c.context.internalAdapter.findUserById(payload.userId);
          if (!user) throw new APIError("BAD_REQUEST", { message: "Аккаунт не найден" });
          const session = await c.context.internalAdapter.createSession(user.id);
          if (!session) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Не удалось создать сессию" });
          await setSessionCookie(c, { session, user });
          return c.json({ ok: true as const });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;

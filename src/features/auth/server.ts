import "server-only";
import { headers } from "next/headers";
import { and, count, eq, gt, isNull, or, sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  consent,
  group,
  groupMember,
  invite,
  membership,
  parentLink,
  school,
  session as sessionTable,
  user,
  type ConsentKind,
  type Role,
} from "@/lib/db/schema";
import { CONSENT_VERSION } from "@/config/platform";
import { ADULT_AGE, ageFrom, type Method } from "./schemas";

/* ── Ошибки Better Auth → понятный русский ───────────────────────── */

const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Неверная почта или пароль.",
  INVALID_PHONE_NUMBER_OR_PASSWORD: "Неверный номер или пароль.",
  USER_ALREADY_EXISTS: "Аккаунт с такой почтой уже есть — войдите.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Аккаунт с такой почтой уже есть — войдите.",
  PASSWORD_TOO_SHORT: "Пароль — минимум 8 символов.",
  PASSWORD_TOO_LONG: "Пароль слишком длинный.",
  INVALID_EMAIL: "Проверьте адрес почты.",
  INVALID_OTP: "Неверный код. Проверьте цифры или запросите новый.",
  OTP_EXPIRED: "Код устарел — запросите новый.",
  OTP_NOT_FOUND: "Сначала запросите код.",
  TOO_MANY_ATTEMPTS: "Слишком много попыток. Запросите новый код.",
  INVALID_PHONE_NUMBER: "Проверьте номер телефона.",
  PHONE_NUMBER_EXIST: "Этот номер уже зарегистрирован — войдите.",
  PHONE_NUMBER_NOT_EXIST: "Этот номер не зарегистрирован.",
};

export function authErrorMessage(e: unknown): string {
  const body = (e as { body?: { code?: string } } | null)?.body;
  const code = body?.code;
  if (code && AUTH_ERRORS[code]) return AUTH_ERRORS[code];
  console.error("[auth]", e);
  return "Что-то пошло не так. Попробуйте ещё раз.";
}

/** Поле, к которому относится ошибка Better Auth (чтобы подсветить именно его). */
export function authErrorField(e: unknown): string {
  const code = (e as { body?: { code?: string } } | null)?.body?.code ?? "";
  if (code.includes("OTP") || code === "TOO_MANY_ATTEMPTS") return "code";
  return "_form";
}

/* ── Пользователи ────────────────────────────────────────────────── */

export async function findUserByEmail(email: string) {
  return db.query.user.findFirst({ where: eq(user.email, email.toLowerCase()) });
}

export async function findUserByPhone(phone: string) {
  return db.query.user.findFirst({ where: eq(user.phoneNumber, phone) });
}

export type Creds =
  | { method: "phone"; phone: string; code: string }
  | { method: "email"; email: string; password: string };

/** Есть ли уже аккаунт с этими данными. Возвращает текст ошибки и поле. */
export async function accountTaken(c: Creds): Promise<{ field: string; message: string } | null> {
  if (c.method === "email") {
    return (await findUserByEmail(c.email))
      ? { field: "email", message: "Аккаунт с такой почтой уже есть — войдите." }
      : null;
  }
  return (await findUserByPhone(c.phone))
    ? { field: "phone", message: "Этот номер уже зарегистрирован — войдите." }
    : null;
}

/**
 * Создаёт аккаунт через Better Auth и ставит cookie сессии на текущем хосте
 * (nextCookies в src/lib/auth.ts). Для телефона аккаунт создаётся при проверке
 * кода (signUpOnVerification) с временным именем — сразу ставим настоящее.
 */
export async function createAccount(
  c: Creds,
  p: { name: string; birthDate?: string; session?: boolean },
): Promise<{ userId: string; token: string | null }> {
  const h = await headers();
  if (c.method === "email") {
    const res = await auth.api.signUpEmail({
      body: { email: c.email, password: c.password, name: p.name, birthDate: p.birthDate },
      headers: h,
    });
    if (p.session === false && res.token) {
      await revokeSession(res.token);
      return { userId: res.user.id, token: null };
    }
    return { userId: res.user.id, token: res.token };
  }
  const res = await auth.api.verifyPhoneNumber({
    body: {
      phoneNumber: c.phone,
      code: c.code,
      disableSession: p.session === false,
      ...(p.birthDate ? { birthDate: p.birthDate } : {}),
    },
    headers: h,
  });
  if (!res?.user) throw new Error("verifyPhoneNumber вернул пустого пользователя");
  await db.update(user).set({ name: p.name, updatedAt: new Date() }).where(eq(user.id, res.user.id));
  return { userId: res.user.id, token: res.token ?? null };
}

/**
 * Вход. Для телефона сначала проверяем, что номер зарегистрирован: иначе
 * signUpOnVerification молча создал бы аккаунт без согласий.
 */
export async function signIn(
  c: { method: "phone"; phone: string; code: string } | { method: "email"; email: string; password: string },
): Promise<{ ok: true; userId: string; token: string } | { ok: false; field: string; message: string }> {
  const h = await headers();
  try {
    if (c.method === "email") {
      const res = await auth.api.signInEmail({ body: { email: c.email, password: c.password }, headers: h });
      return { ok: true, userId: res.user.id, token: res.token };
    }
    if (!(await findUserByPhone(c.phone))) {
      return { ok: false, field: "phone", message: "Этот номер не зарегистрирован." };
    }
    const res = await auth.api.verifyPhoneNumber({ body: { phoneNumber: c.phone, code: c.code }, headers: h });
    if (!res?.user || !res.token) return { ok: false, field: "_form", message: "Не удалось войти. Попробуйте ещё раз." };
    return { ok: true, userId: res.user.id, token: res.token };
  } catch (e) {
    return { ok: false, field: authErrorField(e), message: authErrorMessage(e) };
  }
}

/** Отзывает только что созданную сессию (например, если человек не состоит в школе). */
export async function revokeSession(token: string) {
  await db.delete(sessionTable).where(eq(sessionTable.token, token));
}

/** Удаляет аккаунт, если после его создания что-то пошло не так (каскад снимет сессии). */
export async function rollbackUser(userId: string) {
  await db.delete(user).where(eq(user.id, userId)).catch((e) => console.error("[auth] rollback", e));
}

/* ── Код по телефону: простой предохранитель от повторной отправки ── */

const lastSent = new Map<string, number>();
const RESEND_MS = 30_000;

/** TODO: в проде — общий лимит (Redis) и капча; Map живёт в одном процессе. */
/** deliver = false: код не отправляем, но лимит частоты считаем так же (ответ не отличим). */
export async function sendPhoneCode(
  phone: string,
  { deliver = true }: { deliver?: boolean } = {},
): Promise<{ ok: true } | { ok: false; message: string }> {
  const now = Date.now();
  const prev = lastSent.get(phone) ?? 0;
  if (now - prev < RESEND_MS) {
    return { ok: false, message: `Код уже отправлен. Повторить можно через ${Math.ceil((RESEND_MS - (now - prev)) / 1000)} с.` };
  }
  try {
    if (deliver) await auth.api.sendPhoneNumberOTP({ body: { phoneNumber: phone }, headers: await headers() });
    lastSent.set(phone, now);
    return { ok: true };
  } catch (e) {
    return { ok: false, message: authErrorMessage(e) };
  }
}

/* ── Согласия ────────────────────────────────────────────────────── */

/**
 * Записывает согласия с версией текста. Для несовершеннолетнего
 * (parentPhone задан) все согласия даёт родитель: фиксируем его телефон.
 *
 * TODO(next): подтверждать телефон родителя кодом, прежде чем считать согласие данным.
 */
export async function recordConsents(
  userId: string,
  kinds: ConsentKind[],
  opts: { parentPhone?: string } = {},
  tx: Pick<typeof db, "insert"> = db,
) {
  if (!kinds.length) return;
  await tx.insert(consent).values(
    kinds.map((kind) => ({
      userId,
      kind,
      textVersion: CONSENT_VERSION,
      grantedByUserId: opts.parentPhone ? null : userId,
      grantedByPhone: opts.parentPhone ?? null,
    })),
  );
}

export function consentKindsFor(p: { student: boolean; minor: boolean }): ConsentKind[] {
  const kinds: ConsentKind[] = ["pd_processing"];
  if (p.student) kinds.push("cross_border_ai");
  if (p.minor) kinds.push("parent_for_minor");
  return kinds;
}

export function isMinor(birthDate: string | null | undefined) {
  if (!birthDate) return false;
  const a = ageFrom(birthDate);
  return a !== null && a < ADULT_AGE;
}

/** Каких согласий (текущей версии) не хватает пользователю для роли в школе. */
export async function consentGaps(userId: string, role: Role) {
  const u = await db.query.user.findFirst({ where: eq(user.id, userId) });
  const rows = await db
    .select({ kind: consent.kind })
    .from(consent)
    .where(and(eq(consent.userId, userId), eq(consent.textVersion, CONSENT_VERSION), isNull(consent.revokedAt)));
  const has = new Set(rows.map((r) => r.kind));
  const student = role === "student";
  return {
    pd: !has.has("pd_processing"),
    ai: student && !has.has("cross_border_ai"),
    birthDate: student && !u?.birthDate,
    parent: student && isMinor(u?.birthDate) && !has.has("parent_for_minor"),
  };
}

/* ── Школы ───────────────────────────────────────────────────────── */

export async function slugTaken(slug: string) {
  return !!(await db.query.school.findFirst({ where: eq(school.slug, slug), columns: { id: true } }));
}

export const PILOT_DAYS = 14;

export async function createSchoolWithOwner(p: { slug: string; name: string; city: string; ownerId: string }) {
  return db.transaction(async (tx) => {
    const [s] = await tx
      .insert(school)
      .values({
        slug: p.slug,
        name: p.name,
        city: p.city,
        plan: "pilot",
        pilotEndsAt: new Date(Date.now() + PILOT_DAYS * 24 * 60 * 60 * 1000),
      })
      .returning();
    await tx.insert(membership).values({ schoolId: s.id, userId: p.ownerId, role: "owner" });
    await recordConsents(p.ownerId, ["pd_processing"], {}, tx);
    return s;
  });
}

/* ── Приглашения ─────────────────────────────────────────────────── */

class GroupFullError extends Error {}
/** Ошибка принятия приглашения с готовым текстом для человека. */
class InviteRefused extends Error {}

/** Роли, которые приглашаются по одному человеку на ссылку (ученики — по ссылке группы до срока). */
const SINGLE_USE: Role[] = ["owner", "admin", "teacher", "parent"];

export type InviteState =
  | { ok: true; invite: typeof invite.$inferSelect; school: typeof school.$inferSelect; groupName: string | null }
  | { ok: false; reason: "not_found" | "expired" | "used"; schoolName?: string };

export async function loadInvite(slug: string, code: string, forUserId?: string): Promise<InviteState> {
  const sch = await db.query.school.findFirst({ where: eq(school.slug, slug) });
  if (!sch) return { ok: false, reason: "not_found" };
  const inv = await db.query.invite.findFirst({ where: and(eq(invite.code, code), eq(invite.schoolId, sch.id)) });
  if (!inv) return { ok: false, reason: "not_found", schoolName: sch.name };
  if (inv.expiresAt && inv.expiresAt.getTime() < Date.now()) return { ok: false, reason: "expired", schoolName: sch.name };
  if (SINGLE_USE.includes(inv.role) && inv.usedBy && inv.usedBy !== forUserId) {
    return { ok: false, reason: "used", schoolName: sch.name };
  }
  let groupName: string | null = null;
  if (inv.groupId) {
    const g = await db.query.group.findFirst({
      where: and(eq(group.id, inv.groupId), eq(group.schoolId, sch.id)),
      columns: { name: true },
    });
    groupName = g?.name ?? null;
  }
  return { ok: true, invite: inv, school: sch, groupName };
}

export const INVITE_ERRORS: Record<"not_found" | "expired" | "used", string> = {
  not_found: "Приглашение не найдено. Проверьте ссылку или попросите у школы новую.",
  expired: "Срок приглашения истёк. Попросите у школы новую ссылку.",
  used: "Этим приглашением уже воспользовались. Попросите у школы новую ссылку.",
};

/**
 * Принимает приглашение: членство (если его ещё нет), группа, связь родителя
 * с учеником. Всё в одной транзакции. Одноразовое приглашение сначала атомарно
 * «забирается» (UPDATE … WHERE used_by IS NULL) — второй человек получит отказ,
 * даже если пришёл одновременно с первым.
 */
export async function acceptInvite(
  inv: typeof invite.$inferSelect,
  userId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  return db.transaction(async (tx) => {
    if (SINGLE_USE.includes(inv.role)) {
      const claimed = await tx
        .update(invite)
        .set({ usedBy: userId })
        .where(
          and(
            eq(invite.id, inv.id),
            // Тот же человек может открыть ссылку повторно — это не второе использование.
            or(isNull(invite.usedBy), eq(invite.usedBy, userId)),
            or(isNull(invite.expiresAt), gt(invite.expiresAt, sql`now()`)),
          ),
        )
        .returning({ id: invite.id });
      if (!claimed.length) {
        const expired = inv.expiresAt !== null && inv.expiresAt.getTime() <= Date.now();
        throw new InviteRefused(expired ? INVITE_ERRORS.expired : INVITE_ERRORS.used);
      }
    }

    const existing = await tx.query.membership.findFirst({
      where: and(eq(membership.schoolId, inv.schoolId), eq(membership.userId, userId)),
    });
    if (inv.role === "parent" && existing && existing.role !== "parent") {
      throw new InviteRefused(
        "Вы уже состоите в этой школе в другой роли — приглашение родителя для этого аккаунта не подходит. Войдите другим аккаунтом или попросите школу о новой ссылке.",
      );
    }
    if (!existing) {
      await tx.insert(membership).values({ schoolId: inv.schoolId, userId, role: inv.role });
    }

    if (inv.groupId && inv.role === "student") {
      const g = await tx.query.group.findFirst({
        where: and(eq(group.id, inv.groupId), eq(group.schoolId, inv.schoolId)),
      });
      if (g) {
        const already = await tx.query.groupMember.findFirst({
          where: and(eq(groupMember.groupId, g.id), eq(groupMember.studentId, userId)),
        });
        if (!already) {
          const [{ n }] = await tx.select({ n: count() }).from(groupMember).where(eq(groupMember.groupId, g.id));
          if (n >= g.maxStudents) throw new GroupFullError();
          await tx.insert(groupMember).values({ groupId: g.id, studentId: userId });
        }
      }
    }

    // Связь с ребёнком — только если в этой школе человек именно родитель.
    if (inv.role === "parent" && inv.studentUserId && inv.studentUserId !== userId) {
      const studentMember = await tx.query.membership.findFirst({
        where: and(eq(membership.schoolId, inv.schoolId), eq(membership.userId, inv.studentUserId)),
      });
      if (studentMember) {
        await tx
          .insert(parentLink)
          .values({ schoolId: inv.schoolId, parentUserId: userId, studentUserId: inv.studentUserId })
          .onConflictDoNothing();
      }
    }
    return { ok: true as const };
  }).catch((e: unknown) => {
    if (e instanceof GroupFullError) {
      return { ok: false as const, message: "В группе уже нет мест. Напишите школе — вас добавят в другую группу." };
    }
    if (e instanceof InviteRefused) return { ok: false as const, message: e.message };
    throw e;
  });
}

export type { Method };

"use server";

/**
 * Server actions входа и регистрации. Каждый action сам валидирует данные (zod)
 * и сам проверяет права: actions доступны прямым POST.
 */
import { headers } from "next/headers";
import { schoolUrl } from "@/config/platform";
import { auth } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getMembership, getSchoolBySlug, slugFromHost } from "@/lib/tenant";
import { loginCopy } from "@/content/platform";
import {
  fieldErrors,
  formObject,
  joinSignupSchema,
  loginSchema,
  normalizePhone,
  phone as phoneSchema,
  safeNext,
  schoolSignupSchema,
  slugFormatError,
  studentSignupSchema,
  ageFrom,
  ADULT_AGE,
} from "./schemas";
import {
  INVITE_ERRORS,
  acceptInvite,
  accountTaken,
  authErrorField,
  authErrorMessage,
  consentGaps,
  consentKindsFor,
  createAccount,
  createSchoolWithOwner,
  isMinor,
  loadInvite,
  recordConsents,
  revokeSession,
  rollbackUser,
  sendPhoneCode,
  signIn,
  slugTaken,
} from "./server";
import { db } from "@/lib/db";
import { user as userTable } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export type FormState = {
  errors?: Record<string, string>;
  formError?: string;
  /**
   * Куда перейти после успеха. Не redirect(): на поддомене Next выполняет redirect
   * из action внутренним запросом на свой origin (localhost:3000) мимо proxy-переписывания,
   * и вместо кабинета школы рисуется корневой маршрут. Клиент делает полный переход.
   */
  redirectTo?: string;
  /**
   * Только для регистрации школы: одноразовый токен входа на поддомене (60 с).
   * Клиент отправляет его POST-ом на `action`; если не вышло — переходит на redirectTo (форма входа).
   */
  handoff?: { action: string; token: string; email?: string; phone?: string };
};

const fail = (errors: Record<string, string>): FormState => {
  const { _form, ...rest } = errors;
  return { errors: rest, formError: _form };
};

/* ── Код по телефону ─────────────────────────────────────────────── */

export type CodeState = { ok: boolean; message: string; phone?: string };

/**
 * Код по телефону. Ответ одинаковый, зарегистрирован номер или нет (иначе по форме
 * можно перебирать чужие номера). Код реально отправляется только когда он пригодится:
 * purpose = "login" — номер зарегистрирован; purpose = "signup" — номер свободен.
 * Ограничение частоты действует в обоих случаях одинаково.
 */
export async function requestCode(rawPhone: string, purpose: "login" | "signup"): Promise<CodeState> {
  const parsed = phoneSchema.safeParse(rawPhone);
  if (!parsed.success) return { ok: false, message: "Номер в формате +7 и 10 цифр." };
  const phone = parsed.data;
  const taken = await accountTaken({ method: "phone", phone, code: "" });
  const deliver = purpose === "signup" ? !taken : Boolean(taken);
  const res = await sendPhoneCode(phone, { deliver });
  if (!res.ok) return { ok: false, message: res.message };
  return {
    ok: true,
    phone,
    message:
      purpose === "login"
        ? "Если номер зарегистрирован, на него придёт код. Он действует несколько минут."
        : "Если номер ещё не зарегистрирован, на него придёт код. Он действует несколько минут. Уже есть аккаунт — войдите.",
  };
}

/* ── Регистрация ученика (корневой домен) ────────────────────────── */

export async function signupStudent(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const parsed = studentSignupSchema.safeParse(raw);
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const v = parsed.data;

  const taken = await accountTaken(v);
  if (taken) return fail({ [taken.field]: taken.message });

  // Цель (экзамен, балл) пока только для интерфейса: колонок под неё в схеме нет.
  let userId: string;
  try {
    ({ userId } = await createAccount(v, { name: v.name, birthDate: v.birthDate }));
  } catch (e) {
    return fail({ [authErrorField(e)]: authErrorMessage(e) });
  }

  const minor = (ageFrom(v.birthDate) ?? 99) < ADULT_AGE;
  try {
    await recordConsents(userId, consentKindsFor({ student: true, minor }), {
      parentPhone: minor ? v.parentPhone : undefined,
    });
  } catch (e) {
    console.error("[auth] consents", e);
    await rollbackUser(userId);
    return { formError: "Не удалось сохранить согласия. Попробуйте ещё раз." };
  }

  return { redirectTo: safeNext(raw.next, "/mock") };
}

/* ── Вход на корневом домене ─────────────────────────────────────── */

export async function loginRoot(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const res = await signIn(parsed.data);
  if (!res.ok) return fail({ [res.field]: res.message });
  return { redirectTo: safeNext(raw.next, "/mock") };
}

/* ── Регистрация школы ───────────────────────────────────────────── */

export type SlugState = { slug: string; ok: boolean; message: string };

export async function checkSlug(rawSlug: string): Promise<SlugState> {
  const slug = rawSlug.trim().toLowerCase();
  const formatError = slugFormatError(slug);
  if (formatError) return { slug, ok: false, message: formatError };
  if (await slugTaken(slug)) return { slug, ok: false, message: "Этот адрес уже занят — попробуйте другой." };
  return { slug, ok: true, message: "Адрес свободен." };
}

export async function signupSchool(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schoolSignupSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const v = parsed.data;

  if (await slugTaken(v.slug)) return fail({ slug: "Этот адрес уже занят — попробуйте другой." });
  const taken = await accountTaken(v);
  if (taken) {
    return fail({
      [taken.field]:
        "Аккаунт с этими данными уже есть. Подключение школы к существующему аккаунту — следующим шагом; пока используйте другую почту или номер.",
    });
  }

  let userId: string;
  try {
    // Сессия на корневом домене владельцу не нужна: вход — на поддомене школы.
    ({ userId } = await createAccount(v, { name: v.name, session: false }));
  } catch (e) {
    return fail({ [authErrorField(e)]: authErrorMessage(e) });
  }

  try {
    await createSchoolWithOwner({ slug: v.slug, name: v.schoolName, city: v.city, ownerId: userId });
  } catch (e) {
    console.error("[auth] create school", e);
    await rollbackUser(userId);
    if (await slugTaken(v.slug)) return fail({ slug: "Этот адрес только что заняли — выберите другой." });
    return { formError: "Не удалось создать школу. Попробуйте ещё раз." };
  }

  const who = v.method === "email" ? `email=${encodeURIComponent(v.email)}` : `phone=${encodeURIComponent(v.phone)}`;
  const loginUrl = schoolUrl(v.slug, `/login?new=1&${who}`);
  // Сразу в кабинет: одноразовый токен → сессия на поддомене (src/features/auth/handoff.ts).
  try {
    const { token } = await auth.api.issueSchoolHandoff({ body: { userId, slug: v.slug } });
    return {
      redirectTo: loginUrl,
      handoff: {
        action: schoolUrl(v.slug, "/handoff"),
        token,
        ...(v.method === "email" ? { email: v.email } : { phone: v.phone }),
      },
    };
  } catch (e) {
    console.error("[auth] handoff issue", e);
    return { redirectTo: loginUrl };
  }
}

/* ── Вход в кабинет школы (поддомен) ─────────────────────────────── */

/** Школа текущего хоста. Слаг берём из Host, а не из формы. */
async function currentSchool() {
  const slug = slugFromHost((await headers()).get("host"));
  return slug ? getSchoolBySlug(slug) : undefined;
}

export async function loginSchool(_: FormState, fd: FormData): Promise<FormState> {
  const sch = await currentSchool();
  if (!sch) return { formError: "Школа не найдена." };
  const raw = formObject(fd);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const res = await signIn(parsed.data);
  if (!res.ok) return fail({ [res.field]: res.message });

  const m = await getMembership(sch.id, res.userId);
  if (!m) {
    await revokeSession(res.token);
    return { formError: loginCopy.school.notMember };
  }
  return { redirectTo: safeNext(raw.next, "/") };
}

/* ── Приглашение /join/[code] ────────────────────────────────────── */

async function inviteForHost(code: string, userId?: string) {
  const slug = slugFromHost((await headers()).get("host"));
  if (!slug) return { ok: false as const, reason: "not_found" as const };
  return loadInvite(slug, code, userId);
}

/** Новый аккаунт прямо на странице приглашения + принятие приглашения. */
export async function joinSignup(code: string, _: FormState, fd: FormData): Promise<FormState> {
  const inv = await inviteForHost(code);
  if (!inv.ok) return { formError: INVITE_ERRORS[inv.reason] };
  const role = inv.invite.role;

  const parsed = joinSignupSchema(role).safeParse(formObject(fd));
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const v = parsed.data as {
    name: string;
    birthDate?: string;
    parentPhone?: string;
  } & ({ method: "phone"; phone: string; code: string } | { method: "email"; email: string; password: string });

  const taken = await accountTaken(v);
  if (taken) return fail({ [taken.field]: `${taken.message.replace(" — войдите.", "")} — переключитесь на «У меня есть аккаунт».` });

  let userId: string;
  try {
    ({ userId } = await createAccount(v, { name: v.name, birthDate: v.birthDate }));
  } catch (e) {
    return fail({ [authErrorField(e)]: authErrorMessage(e) });
  }

  const minor = role === "student" && isMinor(v.birthDate);
  try {
    await recordConsents(userId, consentKindsFor({ student: role === "student", minor }), {
      parentPhone: minor ? v.parentPhone : undefined,
    });
  } catch (e) {
    console.error("[auth] consents", e);
    await rollbackUser(userId);
    return { formError: "Не удалось сохранить согласия. Попробуйте ещё раз." };
  }

  const res = await acceptInvite(inv.invite, userId);
  if (!res.ok) {
    // Аккаунт создан только ради этого приглашения — без него он не нужен.
    await rollbackUser(userId);
    return { formError: res.message };
  }
  return { redirectTo: "/" };
}

/** Вход существующим аккаунтом на странице приглашения. Принятие — следующим шагом. */
export async function joinSignin(code: string, _: FormState, fd: FormData): Promise<FormState> {
  const inv = await inviteForHost(code);
  if (!inv.ok) return { formError: INVITE_ERRORS[inv.reason] };
  const parsed = loginSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(fieldErrors(parsed.error));
  const res = await signIn(parsed.data);
  if (!res.ok) return fail({ [res.field]: res.message });
  return { redirectTo: `/join/${encodeURIComponent(code)}` };
}

/** Принять приглашение уже вошедшим пользователем (с недостающими согласиями). */
export async function joinAccept(code: string, _: FormState, fd: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) return { formError: "Сначала войдите." };
  const userId = session.user.id;
  const inv = await inviteForHost(code, userId);
  if (!inv.ok) return { formError: INVITE_ERRORS[inv.reason] };
  const role = inv.invite.role;

  const gaps = await consentGaps(userId, role);
  const raw = formObject(fd);
  const errors: Record<string, string> = {};
  const on = (k: string) => raw[k] === "on";

  let birthDate: string | undefined;
  if (gaps.birthDate) {
    const age = ageFrom(raw.birthDate ?? "");
    if (age === null || age < 6 || age > 100) errors.birthDate = "Проверьте дату рождения.";
    else birthDate = raw.birthDate;
  }
  if (gaps.pd && !on("consentPd")) errors.consentPd = "Без этого согласия мы не можем добавить вас в школу.";
  if (gaps.ai && !on("consentAi")) errors.consentAi = "Нужно для AI-разбора Writing и Speaking.";

  const minor = role === "student" && (gaps.parent || (gaps.birthDate && isMinor(birthDate)));
  let parentPhone: string | undefined;
  if (minor) {
    parentPhone = normalizePhone(raw.parentPhone ?? "") ?? undefined;
    if (!parentPhone) errors.parentPhone = "До 18 лет нужен телефон родителя: +7 и 10 цифр.";
    if (!on("consentParent")) errors.consentParent = "До 18 лет нужно согласие родителя.";
  }
  if (Object.keys(errors).length) return { errors };

  try {
    if (birthDate) {
      await db.update(userTable).set({ birthDate, updatedAt: new Date() }).where(eq(userTable.id, userId));
    }
    const kinds = [
      ...(gaps.pd ? (["pd_processing"] as const) : []),
      ...(gaps.ai ? (["cross_border_ai"] as const) : []),
      ...(minor ? (["parent_for_minor"] as const) : []),
    ];
    await recordConsents(userId, [...kinds], { parentPhone });
  } catch (e) {
    console.error("[auth] consents", e);
    return { formError: "Не удалось сохранить согласия. Попробуйте ещё раз." };
  }

  const res = await acceptInvite(inv.invite, userId);
  if (!res.ok) return { formError: res.message };
  return { redirectTo: "/" };
}

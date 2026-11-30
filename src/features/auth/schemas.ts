/**
 * Валидация форм входа и регистрации. Общая для сервера и браузера:
 * браузер использует только ageFrom/normalizePhone для подсказок,
 * решение всегда принимает сервер.
 */
import { z } from "zod";
import { RESERVED_SLUGS, SLUG_RE } from "@/config/platform";

/** +7 701 000 00 00, 8 701 000 00 00, 7010000000 → +77010000000. Иначе null. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  let rest: string | null = null;
  if (d.length === 11 && (d.startsWith("7") || d.startsWith("8"))) rest = d.slice(1);
  else if (d.length === 10) rest = d;
  if (!rest || !/^[67]\d{9}$/.test(rest)) return null;
  return `+7${rest}`;
}

/** Полных лет на сегодня по дате YYYY-MM-DD. null — дата некорректна. */
export function ageFrom(birthDate: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  let age = today.getFullYear() - y;
  const beforeBirthday = today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

export const ADULT_AGE = 18;

/** Проверка адреса поддомена без похода в базу. null — формат подходит. */
export function slugFormatError(slug: string): string | null {
  if (!slug) return "Придумайте адрес кабинета.";
  if (slug.length < 3) return "Минимум 3 символа.";
  if (slug.length > 32) return "Максимум 32 символа.";
  if (!SLUG_RE.test(slug)) return "Только латинские буквы, цифры и дефис; без дефиса в начале и в конце.";
  if (RESERVED_SLUGS.has(slug)) return "Этот адрес зарезервирован — выберите другой.";
  return null;
}

/* ── Поля ────────────────────────────────────────────────────────── */

const str = (v: unknown) => (typeof v === "string" ? v : "");

const name = z.preprocess(
  str,
  z.string().trim().min(2, "Укажите имя — минимум 2 символа.").max(80, "Слишком длинное имя."),
);
const email = z.preprocess(
  (v) => str(v).trim().toLowerCase(),
  z.string().min(1, "Укажите почту.").pipe(z.email("Проверьте адрес почты.")),
);
const password = z.preprocess(
  str,
  z.string().min(8, "Пароль — минимум 8 символов.").max(128, "Пароль слишком длинный."),
);
const loginPassword = z.preprocess(str, z.string().min(1, "Введите пароль."));
export const phone = z.preprocess(
  (v) => normalizePhone(str(v)) ?? str(v),
  z.string().regex(/^\+7\d{10}$/, "Номер в формате +7 и 10 цифр."),
);
const code = z.preprocess(
  (v) => str(v).replace(/\s/g, ""),
  z.string().regex(/^\d{6}$/, "Код — 6 цифр из сообщения."),
);
const checked = (message: string) =>
  z.preprocess((v) => v === "on" || v === "true" || v === true, z.literal(true, { error: message }));
const birthDate = z.preprocess(
  str,
  z
    .string()
    .min(1, "Укажите дату рождения.")
    .refine((v) => {
      const a = ageFrom(v);
      return a !== null && a >= 6 && a <= 100;
    }, "Проверьте дату рождения."),
);

/** Способ входа/регистрации: телефон с кодом или почта с паролем. */
export const METHODS = ["phone", "email"] as const;
export type Method = (typeof METHODS)[number];

const credentials = z.discriminatedUnion("method", [
  z.object({ method: z.literal("phone"), phone, code }),
  z.object({ method: z.literal("email"), email, password }),
]);

const loginCredentials = z.discriminatedUnion("method", [
  z.object({ method: z.literal("phone"), phone, code }),
  z.object({ method: z.literal("email"), email, password: loginPassword }),
]);

/* ── Формы ───────────────────────────────────────────────────────── */

const consents = z.object({
  consentPd: checked("Без этого согласия мы не можем создать аккаунт."),
  consentAi: checked("Нужно для AI-разбора Writing и Speaking."),
});

/** Несовершеннолетнему нужен телефон и согласие родителя. */
const minorRule = <T extends { birthDate: string; parentPhone?: string; consentParent?: boolean }>(
  v: T,
  ctx: z.RefinementCtx,
) => {
  const age = ageFrom(v.birthDate);
  if (age === null || age >= ADULT_AGE) return;
  if (!v.parentPhone || !/^\+7\d{10}$/.test(v.parentPhone)) {
    ctx.addIssue({ code: "custom", path: ["parentPhone"], message: "До 18 лет нужен телефон родителя: +7 и 10 цифр." });
  }
  if (!v.consentParent) {
    ctx.addIssue({ code: "custom", path: ["consentParent"], message: "До 18 лет нужно согласие родителя." });
  }
};

const minorFields = z.object({
  parentPhone: z.preprocess((v) => normalizePhone(str(v)) ?? (str(v) || undefined), z.string().optional()),
  consentParent: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const studentSignupSchema = z
  .object({ name, birthDate })
  .and(consents)
  .and(minorFields)
  .and(credentials)
  .superRefine(minorRule);

export const loginSchema = loginCredentials;

export const schoolSignupSchema = z
  .object({
    schoolName: z.preprocess(
      str,
      z.string().trim().min(2, "Укажите название школы.").max(80, "Слишком длинное название."),
    ),
    city: z.preprocess(str, z.string().trim().min(2, "Укажите город.").max(60, "Слишком длинное название города.")),
    slug: z.preprocess(
      (v) => str(v).trim().toLowerCase(),
      z.string().superRefine((s, ctx) => {
        const e = slugFormatError(s);
        if (e) ctx.addIssue({ code: "custom", message: e });
      }),
    ),
    name,
    consentPd: checked("Без этого согласия мы не можем создать кабинет."),
    consentSchool: checked("Подтвердите, что школа соберёт согласия учеников."),
  })
  .and(credentials);

/** Регистрация по приглашению: дата рождения и согласие на AI — только для ученика. */
export function joinSignupSchema(role: string) {
  const isStudent = role === "student";
  const base = z.object({
    name,
    consentPd: checked("Без этого согласия мы не можем создать аккаунт."),
  });
  if (!isStudent) return base.and(credentials);
  return base
    .and(z.object({ birthDate, consentAi: checked("Нужно для AI-разбора Writing и Speaking.") }))
    .and(minorFields)
    .and(credentials)
    .superRefine(minorRule);
}

/* ── Ошибки ──────────────────────────────────────────────────────── */

export type FieldErrors = Record<string, string>;

/** Первая ошибка по каждому полю: { phone: "…", consentPd: "…" }. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** FormData → обычный объект (повторяющиеся ключи не нужны). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) out[k] = v;
  return out;
}

/**
 * Безопасный ?next=: только путь на этом же хосте. Разбираем как URL относительно
 * фиктивного origin (браузер тоже выкидывает табы/переводы строк и понимает «\» как «/»,
 * поэтому «/\t/evil.com» — это //evil.com) и требуем, чтобы origin не изменился.
 */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/")) return fallback;
  // Управляющие символы (в т.ч. таб, перевод строки) и обратный слэш — сразу отказ.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  const base = "http://x.invalid";
  let u: URL;
  try {
    u = new URL(next, base);
  } catch {
    return fallback;
  }
  // «/.//evil.com» нормализуется в «//evil.com» — протокол-относительный адрес, тоже отказ.
  if (u.origin !== base || u.pathname.startsWith("//")) return fallback;
  return `${u.pathname}${u.search}${u.hash}`;
}

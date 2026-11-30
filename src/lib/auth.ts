import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { db, schema } from "@/lib/db";
import { ROOT_DOMAIN, rootUrl } from "@/config/platform";
import { sendOtp } from "@/lib/sms";
import { schoolHandoff } from "@/features/auth/handoff";

const proto = ROOT_DOMAIN.startsWith("localhost") ? "http" : "https";

/**
 * Аккаунты и сессии. Школы и роли — наши таблицы (membership), не плагин organization:
 * так проще держать роль «ученик/родитель/преподаватель» и фильтр по school_id.
 *
 * Сессия живёт на хосте, где человек вошёл (cookie без domain). Кабинет школы
 * на поддомене — отдельный вход; это осознанно: школы не видят сессии друг друга.
 */
export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  user: {
    additionalFields: {
      birthDate: { type: "string", required: false },
    },
  },
  trustedOrigins: [rootUrl(), `${proto}://*.${ROOT_DOMAIN}`],
  hooks: {
    /**
     * Регистрация — только через наши формы (там согласия по закону о ПД, дата рождения
     * и ограничение частоты кодов). Формы зовут auth.api на сервере (без ctx.request),
     * поэтому прямые HTTP-запросы (ctx.request задан) на эти пути запрещены:
     *   /sign-up/email, /phone-number/send-otp — всегда;
     *   /phone-number/verify — для нового номера (вход существующих работает).
     * /sign-in/email, /sign-out, /get-session не трогаем.
     */
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.request && (ctx.path === "/sign-up/email" || ctx.path === "/phone-number/send-otp")) {
        throw new APIError("FORBIDDEN", { message: "Регистрация и вход по коду — через форму на сайте" });
      }
      if (ctx.path === "/phone-number/verify" && ctx.request) {
        const phone = (ctx.body as { phoneNumber?: string } | undefined)?.phoneNumber;
        const existing = phone
          ? await db.query.user.findFirst({ where: (t, { eq }) => eq(t.phoneNumber, phone) })
          : null;
        if (!existing) throw new APIError("FORBIDDEN", { message: "Регистрация — через форму на сайте" });
      }
    }),
  },
  plugins: [
    phoneNumber({
      otpLength: 6,
      sendOTP: ({ phoneNumber, code }) => sendOtp(phoneNumber, code),
      signUpOnVerification: {
        getTempEmail: (phone) => `${phone.replace(/\D/g, "")}@phone.invalid`,
        getTempName: (phone) => phone,
      },
    }),
    // Вход владельца новой школы на поддомене без повторного логина (одноразовый токен, 60 с).
    schoolHandoff(),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { rootUrl, schoolUrl } from "@/config/platform";
import { slugFromHost } from "@/lib/tenant";
import { normalizePhone } from "@/features/auth/schemas";

/**
 * <slug>.<ROOT_DOMAIN>/handoff — приём одноразового токена после регистрации школы
 * (см. src/features/auth/handoff.ts). Успех → кабинет уже с сессией этого хоста.
 * Любая ошибка → обычная форма входа с подставленной почтой/телефоном.
 */

function see(url: string) {
  return new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store" } });
}

/** Адрес входа как раньше: /login?new=1&email=… (только известные поля, значения проверены). */
function loginUrl(slug: string, fd: FormData | null) {
  const q = new URLSearchParams({ new: "1" });
  const email = String(fd?.get("email") ?? "").trim();
  const phone = normalizePhone(String(fd?.get("phone") ?? ""));
  if (email && email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email)) q.set("email", email);
  else if (phone) q.set("phone", phone);
  return schoolUrl(slug, `/login?${q}`);
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const fd = await request.formData().catch(() => null);

  // Школа — по Host (как в loginSchool), а не по пути: /s/<slug>/handoff на корне не годится.
  const hostSlug = slugFromHost(request.headers.get("host"));
  // Защита от «входа в чужой аккаунт» (login CSRF): форму может прислать только наш корневой домен.
  const origin = request.headers.get("origin");
  const token = String(fd?.get("token") ?? "");
  if (hostSlug !== slug || origin !== new URL(rootUrl()).origin || !token) {
    return see(loginUrl(slug, fd));
  }

  try {
    await auth.api.consumeSchoolHandoff({ body: { token, slug }, headers: request.headers });
  } catch (e) {
    console.warn("[auth] handoff rejected:", (e as { message?: string })?.message ?? e);
    return see(loginUrl(slug, fd));
  }
  return see(schoolUrl(slug, "/"));
}

/** Открыли адрес напрямую — просто вход. */
export async function GET(_request: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  return see(schoolUrl(slug, "/login"));
}

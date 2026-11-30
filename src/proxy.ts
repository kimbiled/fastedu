import { NextResponse, type NextRequest } from "next/server";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
const TRUST_FORWARDED = process.env.NODE_ENV !== "production" || process.env.TRUST_PROXY === "1";

/**
 * Маршрутизация по адресу.
 *   <slug>.<ROOT_DOMAIN>/groups  →  /s/<slug>/groups   (кабинет школы)
 *   <ROOT_DOMAIN>/s/<slug>/...   →  редирект на поддомен (единственный канонический адрес)
 * Любой другой хост (127.0.0.1 в тестах, превью) считается корневым.
 * /s/<slug> на 127.0.0.1 без редиректа открывается только вне прода (тесты).
 *
 * TODO (v2): свой домен школы — искать school.customDomain через edge-кэш.
 */
export function proxy(request: NextRequest) {
  // x-forwarded-host: исходный хост, когда Next перерисовывает redirect() из server action
  // внутренним запросом на свой origin, и когда перед приложением стоит Caddy/балансировщик.
  // В проде заголовку верим только при TRUST_PROXY=1: тогда edge обязан перезаписывать
  // X-Forwarded-Host (см. docs/PLATFORM.md, «Деплой»). Иначе его подделал бы любой клиент.
  const forwarded = TRUST_FORWARDED ? request.headers.get("x-forwarded-host") : null;
  const host = (forwarded ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const url = request.nextUrl;

  let slug: string | null = null;
  if (host !== ROOT_DOMAIN && host.endsWith(`.${ROOT_DOMAIN}`)) {
    const sub = host.slice(0, -(ROOT_DOMAIN.length + 1));
    if (sub && sub !== "www" && !sub.includes(".")) slug = sub;
  }

  if (slug) {
    const target = url.clone();
    target.pathname = `/s/${slug}${url.pathname === "/" ? "" : url.pathname}`;
    return NextResponse.rewrite(target);
  }

  if (url.pathname === "/s" || url.pathname.startsWith("/s/")) {
    const [, , s, ...rest] = url.pathname.split("/");
    // 127.0.0.1 (тесты Playwright) открывает /s/<slug> напрямую — только вне прода.
    const localTest = process.env.NODE_ENV !== "production" && host.split(":")[0] === "127.0.0.1";
    if (s && !localTest) {
      const proto = url.protocol;
      return NextResponse.redirect(`${proto}//${s}.${ROOT_DOMAIN}/${rest.join("/")}${url.search}`);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};

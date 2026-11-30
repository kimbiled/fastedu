import Link from "next/link";

/**
 * 404 в стиле доски. Без headers(): иначе корневая граница делает динамическими
 * все маршруты (лендинг перестаёт быть статическим). Относительные ссылки работают
 * и на корневом домене, и на поддомене школы ("/" там — кабинет, "/login" — вход в школу).
 */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-ink text-chalk">
      <section className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-rule py-10 pr-4 text-right text-muted md:block">
          <span className="tnum [writing-mode:vertical-rl] [text-orientation:mixed]">404</span>
        </div>
        <div className="px-5 py-16 sm:px-8 md:py-24 lg:px-14">
          <h1 className="u-display text-[clamp(2rem,5.2vw,3.75rem)]">Такой страницы нет</h1>
          <p className="u-body mt-6 text-lead text-muted">
            Возможно, ссылка устарела или в адресе опечатка. Если вы ищете кабинет школы — уточните ссылку у самой школы.
          </p>
          <ul className="mt-10 max-w-md border-t border-rule">
            {[
              { href: "/", label: "На главную" },
              { href: "/login", label: "Войти" },
            ].map((l) => (
              <li key={l.href} className="border-b border-rule">
                <Link href={l.href} className="flex items-center justify-between py-3.5 text-small text-chalk">
                  <span className="link-rule">{l.label}</span>
                  <span aria-hidden className="text-muted">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}

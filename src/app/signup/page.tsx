import type { Metadata } from "next";
import Link from "next/link";
import { Arrow } from "@/components/primitives";
import { signupChooser as copy } from "@/content/platform";
import { PublicPage } from "@/features/auth/chrome";

export const metadata: Metadata = {
  title: "Регистрация",
  description: "Регистрация ученика для пробных экзаменов или подключение учебного центра.",
};

export default function SignupChooser() {
  return (
    <PublicPage>
      <section className="border-b border-rule">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
          <div className="u-label hidden border-r border-rule py-10 pr-4 text-right text-muted md:block">
            <span className="[writing-mode:vertical-rl] [text-orientation:mixed]">Регистрация</span>
          </div>
          <div className="px-5 py-12 sm:px-8 md:py-20 lg:px-14">
            <h1 className="u-display text-[clamp(2rem,5.2vw,3.75rem)]">{copy.title}</h1>
            <p className="u-body mt-6 text-lead text-muted">{copy.lede}</p>

            <div className="mt-12 grid grid-cols-1 border-t border-l border-rule md:grid-cols-2">
              {copy.doors.map((d, i) => (
                <Link
                  key={d.href}
                  href={d.href}
                  className={`group flex min-h-[16rem] flex-col justify-between gap-10 border-r border-b border-rule p-6 transition-colors duration-150 sm:p-8 ${
                    i === 0 ? "bg-blue text-chalk hover:bg-[#3350ff]" : "bg-ink-2 text-chalk hover:bg-[#161a26]"
                  }`}
                >
                  <div>
                    <h2 className="u-display text-h2">{d.title}</h2>
                    <p className={`u-body mt-4 text-small ${i === 0 ? "text-muted-blue" : "text-muted"}`}>{d.body}</p>
                  </div>
                  <span className="u-label inline-flex items-center gap-3">
                    {d.cta}
                    <Arrow className="transition-transform duration-150 group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>

            <p className="mt-8 flex max-w-[68ch] items-start gap-3 text-small text-muted">
              <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-blue" />
              {copy.joinNote}
            </p>
            <p className="mt-6 text-small text-muted">
              Уже есть аккаунт?{" "}
              <Link href="/login" className="link-rule text-chalk">
                Войти
              </Link>
            </p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}

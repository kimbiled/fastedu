import { SignOutButton } from "@/components/app/SignOutButton";
import { loginCopy } from "@/content/platform";

/**
 * 403: человек вошёл, но не состоит в школе или его роль не подходит
 * (forbidden() вызывается только в кабинете школы — src/lib/tenant.ts).
 * Без headers(), чтобы не делать все маршруты динамическими.
 */
export default function Forbidden() {
  return (
    <main className="flex min-h-dvh flex-col bg-ink text-chalk">
      <section className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 md:grid-cols-[var(--rail)_1fr]">
        <div className="u-label hidden border-r border-rule py-10 pr-4 text-right text-muted md:block">
          <span className="tnum [writing-mode:vertical-rl] [text-orientation:mixed]">403</span>
        </div>
        <div className="px-5 py-16 sm:px-8 md:py-24 lg:px-14">
          <h1 className="u-display text-[clamp(2rem,5.2vw,3.75rem)]">Нет доступа</h1>
          <p className="u-body mt-6 text-lead text-muted">{loginCopy.school.notMember}</p>
          <p className="u-body mt-3 text-small text-muted">
            Если вы вошли не тем аккаунтом — выйдите и войдите снова.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-6 border-t border-rule pt-6">
            <SignOutButton to="/login" />
          </div>
        </div>
      </section>
    </main>
  );
}

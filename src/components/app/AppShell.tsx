import Link from "next/link";
import type { ReactNode } from "react";
import { NavLink } from "./NavLink";
import { Count, MobileNav } from "./MobileNav";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeToggle } from "./ThemeToggle";
import type { Theme } from "./theme";

export type NavItem = { href: string; label: string; short?: string; count?: number };

/**
 * Каркас кабинета: тема на обёртке (data-theme), полоса бренда (цвет школы — поле,
 * не акцент), разделы роли, меню профиля. На телефоне разделы — нижняя панель вкладок.
 */
export function AppShell({
  brand,
  brandColor = "#2440ff",
  subtitle,
  nav,
  userName,
  theme,
  menuExtra,
  children,
}: {
  brand: string;
  brandColor?: string;
  subtitle?: string;
  nav: NavItem[];
  userName?: string;
  theme: Theme;
  /** Дополнительные пункты меню профиля (например, «Пройти тур»). */
  menuExtra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-theme={theme} className="min-h-dvh bg-ink text-chalk">
      <header className="sticky top-0 z-[60] border-b border-rule bg-ink">
        <div className="flex min-h-14 items-stretch">
          <Link
            href="/"
            className="flex max-w-[60vw] items-center px-5 py-3 font-[family-name:var(--font-display)] text-small font-bold uppercase tracking-[0.08em] text-white sm:max-w-none"
            style={{ backgroundColor: brandColor }}
          >
            <span className="truncate">{brand}</span>
          </Link>
          <nav aria-label="Разделы" className="hidden min-w-0 flex-1 items-stretch overflow-x-auto px-2 lg:flex">
            {nav.map((n) => (
              <NavLink
                key={n.href}
                href={n.href}
                data-tour={`nav-${n.href.slice(1) || "home"}`}
                className="flex items-center gap-2 whitespace-nowrap px-3 text-small text-muted transition-colors duration-150 hover:text-chalk aria-[current=page]:font-medium aria-[current=page]:text-chalk aria-[current=page]:shadow-[inset_0_-3px_0_var(--color-blue)]"
              >
                {n.label}
                {n.count ? <Count n={n.count} /> : null}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-stretch">
            <div className="hidden items-center px-3 xl:flex">
              <ThemeToggle initial={theme} compact />
            </div>
            <ProfileMenu name={userName} role={subtitle} theme={theme} extra={menuExtra} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-4 pt-6 pb-28 sm:px-8 sm:pt-10 lg:pb-16">{children}</main>
      <MobileNav items={nav} />
    </div>
  );
}

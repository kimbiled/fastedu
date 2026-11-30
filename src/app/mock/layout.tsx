import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/app/SignOutButton";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { getTheme } from "@/components/app/theme";
import { TourLauncher } from "@/components/app/tour/TourLauncher";
import { SCHOOL_BRAND } from "@/config/platform";

/** Тренажёр пробных экзаменов на корневом домене (B2C). Доступ проверяет каждая страница. */
export default async function MockLayout({ children }: { children: ReactNode }) {
  const theme = await getTheme();
  return (
    <div data-theme={theme} className="min-h-dvh bg-ink text-chalk">
      <header className="border-b border-rule">
        <div className="mx-auto flex w-full max-w-[1440px] items-stretch justify-between">
          <Link href="/" className="u-label flex items-center gap-3 px-4 py-5 text-chalk sm:px-8">
            <span aria-hidden className="block h-3 w-3 shrink-0 bg-blue" />
            {SCHOOL_BRAND}
          </Link>
          <nav aria-label="Тренажёр" className="flex items-stretch">
            <Link
              href="/mock"
              className="u-label hidden items-center border-l border-rule px-5 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk sm:flex"
            >
              Пробные экзамены
            </Link>
            <Link
              href="/mock/practice"
              className="u-label flex items-center border-l border-rule px-3 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk sm:px-5"
            >
              <span className="sm:hidden">Ошибки</span>
              <span className="hidden sm:inline">Цель и ошибки</span>
            </Link>
            <div className="flex items-center border-l border-rule px-3 sm:px-4">
              <ThemeToggle initial={theme} compact />
            </div>
            <div className="flex items-center border-l border-rule px-4 sm:px-5">
              <SignOutButton to="/login" />
            </div>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      <TourLauncher surface="mock" />
    </div>
  );
}

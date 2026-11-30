import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PLATFORM_NAME, TRADEMARK_NOTE } from "@/config/platform";
import { getTheme } from "@/components/app/theme";
import { getSchoolBySlug } from "@/lib/tenant";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const school = await getSchoolBySlug(slug);
  return {
    title: { absolute: school ? `Пробные экзамены — ${school.name}` : PLATFORM_NAME },
    robots: { index: false, follow: false },
  };
}

/**
 * Публичная витрина школы на её поддомене: полоса цвета школы с названием,
 * под ней — список пробников. Тема — как у кабинета (cookie), по умолчанию «Бумага».
 * Вне кабинетного layout: покупатель ещё не вошёл.
 */
export default async function ShopLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [school, theme] = await Promise.all([getSchoolBySlug(slug), getTheme()]);
  if (!school) notFound();
  return (
    <div data-theme={theme} className="flex min-h-dvh flex-col bg-ink text-chalk">
      <header className="border-b border-rule">
        <div className="mx-auto flex w-full max-w-[1120px] items-stretch">
          <Link
            href="/shop"
            className="flex min-h-14 items-center px-4 font-[family-name:var(--font-display)] text-small font-bold uppercase tracking-[0.08em] text-white sm:px-6"
            style={{ backgroundColor: school.brandColor }}
          >
            {school.name}
          </Link>
          <div className="ml-auto flex items-stretch">
            <Link href="/login" className="flex items-center border-l border-rule px-4 text-small text-muted transition-colors duration-150 hover:text-chalk sm:px-6">
              Войти
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      <footer className="border-t border-rule">
        <div className="mx-auto grid w-full max-w-[1120px] gap-3 px-4 py-6 text-micro text-muted sm:px-6">
          <p>
            {school.name}
            {school.city ? ` · ${school.city}` : ""}. Оплата и кабинет — на платформе {PLATFORM_NAME}. Данные хранятся в Республике Казахстан.
          </p>
          <p className="max-w-[72ch]">{TRADEMARK_NOTE}</p>
        </div>
      </footer>
    </div>
  );
}

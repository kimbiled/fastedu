import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { PLATFORM_NAME } from "@/config/platform";
import { getSchoolBySlug } from "@/lib/tenant";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const school = await getSchoolBySlug(slug);
  return {
    title: { absolute: school ? `${school.name} — кабинет школы` : PLATFORM_NAME },
    robots: { index: false, follow: false },
  };
}

/**
 * Вход и приглашения на поддомене школы: полоса цвета школы с её названием —
 * поле, а не акцент (как в кабинете), под ней бумажная секция формы.
 */
export default async function SchoolAuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const school = await getSchoolBySlug(slug);
  if (!school) notFound();
  return (
    <div className="flex min-h-dvh flex-col bg-ink text-chalk">
      <header className="border-b border-rule">
        <div className="mx-auto flex w-full max-w-[1440px] items-stretch">
          <div
            className="flex items-center gap-3 px-5 py-5 font-[family-name:var(--font-display)] text-small font-bold uppercase tracking-[0.08em] text-chalk sm:px-8 lg:px-14"
            style={{ backgroundColor: school.brandColor }}
          >
            {school.name}
          </div>
          <div className="flex flex-1 items-center justify-end px-5 sm:px-8">
            <span className="u-label hidden text-muted sm:inline">Кабинет школы{school.city ? ` · ${school.city}` : ""}</span>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-rule">
        <p className="mx-auto w-full max-w-[1440px] px-5 py-6 text-micro text-muted sm:px-8 lg:px-14">
          Кабинет работает на платформе {PLATFORM_NAME}. Данные хранятся в Республике Казахстан.
        </p>
      </footer>
    </div>
  );
}

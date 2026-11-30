import type { ReactNode } from "react";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { getTheme } from "@/components/app/theme";
import { TourLauncher } from "@/components/app/tour/TourLauncher";
import { TourMenuItem } from "@/components/app/tour/TourMenuItem";
import { LanguageSwitch } from "@/features/i18n/LanguageSwitch";
import { getMyLang } from "@/features/i18n/my-lang";
import { requireSchoolAccess, ROLE_LABEL } from "@/lib/tenant";
import type { Role } from "@/lib/db/schema";
import { childrenOf, reviewQueueCount } from "@/features/classroom/queries";

/**
 * Навигация кабинета школы по ролям (docs/UX-AUDIT.md §3).
 * Пути — относительно поддомена школы. short — подпись в нижней панели телефона.
 */
function navFor(role: Role, review: number, child?: string): NavItem[] {
  const admin: NavItem[] = [
    { href: "/", label: "Обзор" },
    { href: "/groups", label: "Группы" },
    { href: "/people", label: "Люди" },
    { href: "/review", label: "Проверка работ", short: "Проверка", count: review },
    { href: "/tests", label: "Пробные экзамены" },
    { href: "/speaking-live", label: "Живой Speaking", short: "Speaking" },
    { href: "/shop/manage", label: "Витрина" },
    { href: "/reports", label: "Отчёты" },
    { href: "/insights/ai", label: "Точность AI", short: "AI" },
    { href: "/settings", label: "Настройки" },
  ];
  switch (role) {
    case "owner":
    case "admin":
      return admin;
    case "teacher":
      return [
        { href: "/", label: "Сегодня" },
        { href: "/groups", label: "Мои группы", short: "Группы" },
        { href: "/review", label: "Проверка работ", short: "Проверка", count: review },
        { href: "/tests", label: "Пробные экзамены", short: "Экзамены" },
        { href: "/speaking-live", label: "Живой Speaking", short: "Speaking" },
        { href: "/insights/ai", label: "Точность AI", short: "AI" },
      ];
    case "student":
      return [
        { href: "/", label: "Главная" },
        { href: "/homework", label: "Домашка" },
        { href: "/practice", label: "Мои ошибки", short: "Ошибки" },
        { href: "/tests", label: "Пробные экзамены", short: "Экзамены" },
        { href: "/progress", label: "Прогресс" },
        { href: "/speaking-live", label: "Живой Speaking", short: "Speaking" },
        { href: "/settings/messages", label: "Telegram-бот", short: "Бот" },
      ];
    case "parent":
      return [
        { href: "/", label: child ?? "Ребёнок" },
        { href: "/reports", label: "Отчёты" },
        { href: "/settings/messages", label: "WhatsApp-отчёт", short: "WhatsApp" },
      ];
  }
}

export default async function SchoolAppLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug);
  const { school, user, role } = ctx;
  const staff = role === "owner" || role === "admin" || role === "teacher";
  const [theme, review, kids, lang] = await Promise.all([
    getTheme(),
    staff ? reviewQueueCount(ctx).catch(() => 0) : Promise.resolve(0),
    role === "parent" ? childrenOf(ctx).catch(() => []) : Promise.resolve([]),
    getMyLang(),
  ]);
  // Родителю пункт меню — имя ребёнка (если ребёнок один), а не абстрактное «Ребёнок»
  const child = kids.length === 1 ? kids[0].name.split(" ")[0] : undefined;
  return (
    <AppShell
      brand={school.name}
      brandColor={school.brandColor}
      subtitle={ROLE_LABEL[role]}
      nav={navFor(role, review, child)}
      userName={user.name}
      theme={theme}
      menuExtra={
        <div className="grid gap-2 py-1">
          <LanguageSwitch initial={lang} />
          <TourMenuItem className="inline-flex min-h-10 items-center text-small text-muted transition-colors duration-150 hover:text-chalk" />
        </div>
      }
    >
      {children}
      <TourLauncher surface="cabinet" role={role} />
    </AppShell>
  );
}

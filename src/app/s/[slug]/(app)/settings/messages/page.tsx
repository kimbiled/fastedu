import { PageHeader } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { ParentDigestSettings } from "@/features/digest/components/ParentDigestSettings";
import { StaffMessagesOverview } from "@/features/digest/components/StaffMessagesOverview";
import { DailySpeakingHistory } from "@/features/telegram/components/DailySpeakingHistory";
import { TelegramConnect } from "@/features/telegram/components/TelegramConnect";

export const metadata = { title: "Сообщения" };

/**
 * Сообщения: одна страница, своё содержимое для каждой роли.
 *   владелец/админ — кто из родителей включил WhatsApp-отчёт и статус отправок;
 *   родитель       — включить отчёт, номер, язык, предпросмотр;
 *   ученик         — Telegram-бот «Speaking каждый день» и история ответов.
 */
export default async function MessagesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { role } = await requireSchoolAccess(slug, ["owner", "admin", "parent", "student"]);

  if (role === "parent") {
    return (
      <div className="space-y-8">
        <PageHeader title="Сообщения" lede="Короткий отчёт об учёбе ребёнка раз в неделю в WhatsApp — только если вы его включите." />
        <ParentDigestSettings slug={slug} />
      </div>
    );
  }

  if (role === "student") {
    return (
      <div className="space-y-8">
        <PageHeader title="Сообщения" lede="Практика Speaking в Telegram: один вопрос в день и разбор ответа за минуту. Баллы — оценочные." />
        <TelegramConnect slug={slug} />
        <DailySpeakingHistory slug={slug} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Сообщения"
        back={{ href: "/settings", label: "Настройки" }}
        lede="Недельный отчёт родителям в WhatsApp и Telegram-бот для практики Speaking."
      />
      <StaffMessagesOverview slug={slug} />
    </div>
  );
}

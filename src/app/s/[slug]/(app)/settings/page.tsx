import Link from "next/link";
import { PageHeader, Panel } from "@/components/app/ui";
import { schoolUrl } from "@/config/platform";
import type { Plan } from "@/lib/db/schema";
import { ADMINS, requireSchoolAccess } from "@/lib/tenant";
import { updateSettings } from "@/features/classroom/actions";
import { SettingsForm } from "@/features/classroom/components/SettingsForm";
import { fmtDate, requestTime } from "@/features/classroom/time";
import { ShareBenchmarksToggle } from "@/features/learning/ui/ShareBenchmarksToggle";

const PLAN_LABEL: Record<Plan, string> = {
  pilot: "Пилот",
  cabinet: "Кабинет",
  exam: "Кабинет + пробные экзамены",
  network: "Сеть школ",
};

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { school } = await requireSchoolAccess(slug, ADMINS);
  const pilotLeft = school.pilotEndsAt ? Math.ceil((school.pilotEndsAt.getTime() - requestTime()) / 864e5) : null;

  return (
    <div className="space-y-8">
      <PageHeader title="Настройки" lede="Как школа выглядит в кабинете у преподавателей, учеников и родителей." />

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Panel title="Школа">
          <SettingsForm
            action={updateSettings.bind(null, slug)}
            defaults={{ name: school.name, city: school.city ?? "", brandColor: school.brandColor, logoUrl: school.logoUrl ?? "" }}
          />
        </Panel>
        <Panel title="Тариф">
          <dl className="divide-y divide-rule text-small">
            <div className="flex justify-between gap-4 py-3 first:pt-0">
              <dt className="text-muted">Тариф</dt>
              <dd>{PLAN_LABEL[school.plan]}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Пилот до</dt>
              <dd className="tnum">
                {school.pilotEndsAt ? fmtDate(school.pilotEndsAt) : "—"}
                {pilotLeft != null && pilotLeft >= 0 ? <span className="text-muted"> · {pilotLeft} дн.</span> : null}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Адрес кабинета</dt>
              <dd className="truncate">{schoolUrl(slug).replace(/^https?:\/\//, "").replace(/\/$/, "")}</dd>
            </div>
          </dl>
          <p className="mt-4 text-micro text-muted">Сменить тариф — через менеджера платформы.</p>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Сообщения">
          <p className="text-small text-muted">
            Еженедельный отчёт родителям в WhatsApp и Telegram-бот «Speaking каждый день»: кто подписан и что отправлено.
          </p>
          <Link href="/settings/messages" className="mt-4 inline-flex min-h-10 items-center text-small text-blue hover:underline">
            Открыть сообщения →
          </Link>
        </Panel>
        <Panel title="Сравнение с платформой">
          <ShareBenchmarksToggle slug={slug} initial={school.shareBenchmarks} />
        </Panel>
      </div>
    </div>
  );
}

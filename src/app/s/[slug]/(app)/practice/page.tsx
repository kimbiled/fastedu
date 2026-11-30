import type { Metadata } from "next";
import { PageHeader } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { ReviewFeed } from "@/features/learning/ui/ReviewFeed";

export const metadata: Metadata = { title: "Мои ошибки" };

/** Лента ошибок ученика: вопросы пробников этой школы, где ответ был неверным или пустым. */
export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ skill?: string | string[] }>;
}) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const sp = await searchParams;
  const skill = typeof sp.skill === "string" && sp.skill.length <= 120 ? sp.skill : undefined;
  return (
    <div className="space-y-8">
      <PageHeader
        title="Мои ошибки"
        lede="Вопросы из ваших пробников, где ответ был неверным или пустым. Ответьте заново — потом откроются объяснение и видеоразбор школы. Повторяем через 1, 3, 7, 14 и 30 дней."
      />
      <ReviewFeed slug={slug} userId={ctx.user.id} schoolId={ctx.school.id} skill={skill} base="/practice" testsHref="/tests" />
    </div>
  );
}

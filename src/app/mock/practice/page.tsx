import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/ui";
import { rootCtx } from "@/features/mock/access";
import { goalView } from "@/features/learning/queries";
import { GoalPanel } from "@/features/learning/ui/GoalPanel";
import { ReviewFeed } from "@/features/learning/ui/ReviewFeed";

export const metadata: Metadata = { title: "Цель и ошибки", robots: { index: false } };

/** B2C-тренажёр: цель с прогнозом и лента ошибок по пробникам без школы. */
export default async function MockPracticePage({ searchParams }: { searchParams: Promise<{ skill?: string | string[] }> }) {
  const ctx = await rootCtx("/mock/practice");
  const sp = await searchParams;
  const skill = typeof sp.skill === "string" && sp.skill.length <= 120 ? sp.skill : undefined;
  const goal = await goalView(ctx.userId, null);
  return (
    <div className="space-y-8">
      <PageHeader
        title="Цель и ошибки"
        lede="Сколько недель до нужного балла при текущем темпе и вопросы, на которых вы ошиблись, — с объяснением и видеоразбором."
        back={{ href: "/mock", label: "Пробные экзамены" }}
      />
      <GoalPanel view={goal} who={{ self: true }} editSlug="" />
      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-h3 font-bold">Мои ошибки</h2>
        <ReviewFeed slug="" userId={ctx.userId} schoolId={null} skill={skill} base="/mock/practice" testsHref="/mock" />
      </section>
      <p className="text-micro text-muted">
        <Link href="/mock" className="link-rule">
          К пробным экзаменам
        </Link>
      </p>
    </div>
  );
}

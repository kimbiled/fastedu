import type { Metadata } from "next";
import { Row, H2 } from "@/components/primitives";
import { Badge, Notice, Panel } from "@/components/app/ui";
import { getTheme } from "@/components/app/theme";
import { PLATFORM_NAME } from "@/config/platform";
import { PublicFooter, PublicHeader } from "@/features/auth/chrome";
import { platformAccuracy } from "@/features/grading/accuracy";
import { MIN_SAMPLE } from "@/features/grading/accuracy-metrics";
import { CollectingData, CriteriaTable, HeadlineStats, Method } from "@/features/grading/ui/AccuracyView";

export const metadata: Metadata = {
  title: { absolute: `Точность AI-проверки — ${PLATFORM_NAME}` },
  description:
    "Насколько AI-черновик оценки Writing и Speaking совпадает с оценкой преподавателя. Считаем по реальным проверенным работам; цифры показываем от 30 работ.",
};

// Цифры меняются с каждой публикацией — страница всегда свежая, без пререндера на сборке.
export const dynamic = "force-dynamic";

const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric", timeZone: "Asia/Almaty" }).format(d);

/**
 * Публичная страница платформы: точность AI-проверки по всем школам,
 * согласившимся на анонимные агрегаты. Без имён и названий школ.
 * Демо-пары не показываются никогда, кроме предпросмотра в разработке: /accuracy?preview=demo.
 */
export default async function AccuracyPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  const includeDemo = process.env.NODE_ENV !== "production" && preview === "demo";
  const [theme, acc] = await Promise.all([getTheme(), platformAccuracy({ includeDemo })]);
  const { report } = acc;

  return (
    <div data-theme={theme} className="min-h-dvh bg-ink text-chalk">
      <PublicHeader brand={PLATFORM_NAME} brandHref="/schools" />
      <main>
        <Row marker="Точность" tone="ink">
          <h1 className="u-display max-w-[20ch] text-[clamp(2rem,5.5vw,4rem)]">
            Насколько AI-проверка совпадает с преподавателем
            <span aria-hidden className="ml-3 inline-block h-[0.62em] w-[0.62em] bg-blue align-baseline" />
          </h1>
          <p className="u-body mt-6 max-w-[62ch] text-lead text-muted">
            AI пишет черновик оценки эссе и устного ответа, преподаватель школы его проверяет и публикует. Здесь — насколько часто
            преподаватели соглашаются с AI. Считаем по всем проверенным работам, а не по удачным примерам. Цифры показываем, когда
            работ не меньше {MIN_SAMPLE}.
          </p>

          <div className="mt-10 space-y-6">
            {includeDemo && acc.demo ? (
              <Notice>
                <span className="mr-2 inline-flex align-middle">
                  <Badge tone="lime">Демо</Badge>
                </span>
                Предпросмотр в разработке: {acc.demo} из {report.n} пар — демо-данные (scripts/seed-accuracy.ts). В проде демо не
                показывается.
              </Notice>
            ) : null}

            {report.enough ? (
              <>
                <HeadlineStats report={report} />
                <p className="tnum text-micro text-muted">
                  Работ: {report.n} (Writing {report.bySection.writing}, Speaking {report.bySection.speaking}) · школ: {acc.schools}
                  {acc.firstAt && acc.lastAt ? ` · ${fmt(acc.firstAt)} — ${fmt(acc.lastAt)}` : ""}
                </p>
                <Panel title="По критериям" flush>
                  <CriteriaTable rows={report.perCriterion} />
                </Panel>
              </>
            ) : (
              <CollectingData n={report.n} min={MIN_SAMPLE} />
            )}
          </div>
        </Row>

        <Row marker="Метод" tone="ink2">
          <H2>Как мы считаем</H2>
          <div className="mt-10">
            <Method scope="platform" />
          </div>
        </Row>
      </main>
      <PublicFooter />
    </div>
  );
}

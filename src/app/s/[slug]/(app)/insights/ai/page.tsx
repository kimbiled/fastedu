import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, ButtonLink, Notice, PageHeader, Panel, Table } from "@/components/app/ui";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { fmtDate } from "@/features/classroom/time";
import { formatDate } from "@/features/i18n/dict";
import { schoolAccuracy, type Disagreement } from "@/features/grading/accuracy";
import { MIN_SAMPLE, fmtPct, fmtSigned } from "@/features/grading/accuracy-metrics";
import { CollectingData, CriteriaTable, HeadlineStats, Method } from "@/features/grading/ui/AccuracyView";

export const metadata: Metadata = { title: "Точность AI-проверки" };

const PROVIDER_LABEL: Record<string, string> = { openai: "OpenAI (GPT)", anthropic: "Anthropic (Claude)", demo: "Демо", other: "Другое" };

const ORDER = ["TR", "TA", "CC", "LR", "GRA", "FC", "P"];
const sortKeys = (c: Record<string, number>) => Object.keys(c).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

/** Критерии, где AI и преподаватель разошлись: «LR 6.5 → 5.5». */
function changed(d: Disagreement) {
  return sortKeys(d.ai.criteria)
    .filter((k) => typeof d.human.criteria[k] === "number" && d.human.criteria[k] !== d.ai.criteria[k])
    .map((k) => `${k} ${d.ai.criteria[k].toFixed(1)} → ${d.human.criteria[k].toFixed(1)}`);
}

export default async function AiAccuracyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const acc = await schoolAccuracy(ctx);
  const { report } = acc;
  const real = report.n - acc.demo;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Точность AI-проверки"
        lede="Насколько черновик AI совпадает с оценкой, которую преподаватели вашей школы опубликовали. Только реальные проверенные работы, без выборочных примеров."
      />

      {acc.demo ? (
        <Notice>
          <span className="mr-2 inline-flex align-middle">
            <Badge tone="lime">Демо</Badge>
          </span>
          {acc.demo === report.n
            ? `Все ${report.n} пар ниже — демо-данные из scripts/seed-accuracy.ts, а не оценки ваших преподавателей.`
            : `${acc.demo} из ${report.n} пар — демо-данные из scripts/seed-accuracy.ts. Настоящих проверенных работ: ${real}.`}{" "}
          Удалите их перед показом школе.
        </Notice>
      ) : null}

      {report.n === 0 ? (
        <EmptyState title="Сравнивать пока не с чем" action={<ButtonLink href="/review" tone="secondary">Открыть проверку работ</ButtonLink>}>
          Цифры появятся, когда преподаватели опубликуют первые работы, у которых есть AI-черновик. Работы, оценённые вручную с нуля, в
          расчёт не входят.
        </EmptyState>
      ) : report.enough ? (
        <>
          <HeadlineStats report={report} />
          <p className="tnum -mt-4 text-micro text-muted">
            Writing: {report.bySection.writing} · Speaking: {report.bySection.speaking}
            {acc.firstAt && acc.lastAt ? ` · опубликованы ${fmtDate(acc.firstAt)} — ${fmtDate(acc.lastAt)}` : ""}
            {acc.models.length ? ` · модель: ${acc.models.join(", ")}` : ""}
          </p>
          <Panel title="По критериям" flush>
            <CriteriaTable rows={report.perCriterion} />
          </Panel>
          {acc.byProvider.filter((b) => b.provider !== "demo").length > 1 ? (
            <Panel title="По провайдерам AI" flush>
              <Table head={["Провайдер", "Работ", "Итог ±0.5", "Средняя разница", "Перекос"]}>
                {acc.byProvider.map((b) => (
                  <tr key={b.provider}>
                    <td>{PROVIDER_LABEL[b.provider] ?? b.provider}</td>
                    <td className="tnum">{b.report.n}</td>
                    <td className="tnum">{b.report.n ? fmtPct(b.report.overall.within05) : "—"}</td>
                    <td className="tnum">{b.report.n ? b.report.overall.mae.toFixed(2) : "—"}</td>
                    <td className="tnum">{b.report.n ? fmtSigned(b.report.overall.bias) : "—"}</td>
                  </tr>
                ))}
              </Table>
            </Panel>
          ) : null}
        </>
      ) : (
        <CollectingData n={report.n} min={MIN_SAMPLE} />
      )}

      {acc.disagreements.length ? (
        <Panel title="Самые большие расхождения">
          <p className="mb-4 max-w-2xl text-small text-muted">
            Работы, где преподаватель сильнее всего изменил оценку AI. Полезно разобрать на методобъединении: это либо слабое место
            AI, либо разное прочтение критериев внутри школы.
          </p>
          <Table head={["Работа", "AI", "Преподаватель", "Разница", "Что изменили", ""]}>
            {acc.disagreements.map((d) => (
              <tr key={d.feedbackId}>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{d.title}</span>
                    {d.demo ? <Badge tone="lime">Демо</Badge> : null}
                  </div>
                  <div className="text-micro text-muted">
                    {d.studentName} · {d.kind}
                    {d.publishedAt ? ` · ${formatDate("ru", d.publishedAt, { day: "numeric", month: "short" })}` : ""}
                  </div>
                </td>
                <td className="tnum">{d.ai.overall.toFixed(1)}</td>
                <td className="tnum">{d.human.overall.toFixed(1)}</td>
                <td className="tnum font-medium">{fmtSigned(d.overallDiff, 1)}</td>
                <td className="tnum text-micro text-muted">{changed(d).join(" · ") || "только комментарии"}</td>
                <td className="text-right">
                  <Link href={`/review/${d.feedbackId}`} className="link-rule whitespace-nowrap text-small">
                    Открыть
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : null}

      <Panel title="Как считаем">
        <Method scope="school" />
      </Panel>
    </div>
  );
}

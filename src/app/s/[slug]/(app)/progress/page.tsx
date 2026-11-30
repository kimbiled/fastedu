import Link from "next/link";
import { ButtonLink, EmptyState, PageHeader, Panel, Stat, Table } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { CRITERION_LABEL, KIND_LABEL, pct } from "@/features/classroom/labels";
import { attendanceStats, publishedFeedback, studentAttempts } from "@/features/classroom/queries";
import { addDays, fmtDate } from "@/features/classroom/time";
import { goalView } from "@/features/learning/queries";
import { GoalPanel } from "@/features/learning/ui/GoalPanel";

const ATTEMPT_STATUS = { in_progress: "Не закончен", submitted: "На проверке", graded: "Готово" } as const;

function fmtScores(s: Record<string, number> | null) {
  if (!s) return "—";
  if ("overall" in s) return `Overall ${s.overall}`;
  if ("total" in s) return `${s.total}`;
  return Object.entries(s)
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
}

export default async function ProgressPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const [all, last30, feedbacks, attempts, goal] = await Promise.all([
    attendanceStats(ctx.school.id, ctx.user.id),
    attendanceStats(ctx.school.id, ctx.user.id, addDays(new Date(), -30)),
    publishedFeedback(ctx.school.id, ctx.user.id, 50),
    studentAttempts(ctx.user.id, ctx.school.id),
    goalView(ctx.user.id, ctx.school.id),
  ]);
  const p30 = pct(last30.came, last30.total);
  const pAll = pct(all.came, all.total);
  const scored = feedbacks.filter((f) => f.body).reverse();
  const latest = scored.at(-1)?.body?.overall;
  const first = scored[0]?.body?.overall;

  return (
    <div className="space-y-8">
      <PageHeader title="Прогресс" lede="Посещаемость, оценки преподавателя и пробные экзамены. Баллы — оценочные." />

      <GoalPanel view={goal} who={{ self: true }} editSlug={slug} practiceHref="/practice" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Посещаемость, 30 дней" value={p30 == null ? "—" : `${p30}%`} hint={last30.total ? `${last30.came} из ${last30.total}` : "Отметок нет"} />
        <Stat label="За всё время" value={pAll == null ? "—" : `${pAll}%`} hint={all.total ? `пропусков: ${all.absent}` : undefined} />
        <Stat label="Проверенных работ" value={scored.length} />
        <Stat
          label="Последний балл"
          value={latest != null ? latest.toFixed(1) : "—"}
          hint={latest != null && first != null && scored.length > 1 ? `первый — ${first.toFixed(1)}` : undefined}
        />
      </div>

      <Panel title="Оценки преподавателя">
        {scored.length ? (
          <Table head={["Дата", "Работа", "Критерии", "Общий"]}>
            {[...scored].reverse().map((f) => (
              <tr key={f.id}>
                <td className="tnum whitespace-nowrap">{fmtDate(f.publishedAt ?? f.createdAt)}</td>
                <td>
                  {f.href ? (
                    <Link href={f.href} className="link-rule">
                      {f.title}
                    </Link>
                  ) : (
                    f.title
                  )}
                  <div className="text-micro text-muted">{KIND_LABEL[f.kind as keyof typeof KIND_LABEL] ?? (f.kind === "speaking" ? "Speaking" : "Writing")}</div>
                </td>
                <td className="tnum text-micro text-muted">
                  {Object.entries(f.body!.criteria)
                    .map(([k, v]) => `${(CRITERION_LABEL[k] ?? k).split(" ")[0]} ${v}`)
                    .join(" · ")}
                </td>
                <td className="tnum font-[family-name:var(--font-display)] text-h4 font-bold">{f.body!.overall.toFixed(1)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="Проверенных работ пока нет" action={<ButtonLink href="/homework" tone="secondary">Открыть домашку</ButtonLink>}>
            Сдайте эссе или запись — после проверки преподавателя здесь появятся баллы по критериям.
          </EmptyState>
        )}
      </Panel>

      <Panel title="Пробные экзамены" aside={<Link href="/tests" className="text-small text-muted hover:text-chalk">Все экзамены</Link>}>
        {attempts.length ? (
          <Table head={["Дата", "Тест", "Статус", "Результат", ""]}>
            {attempts.map((a) => (
              <tr key={a.id}>
                <td className="tnum whitespace-nowrap">{fmtDate(a.submittedAt ?? a.startedAt)}</td>
                <td>{a.title}</td>
                <td>{ATTEMPT_STATUS[a.status]}</td>
                <td className="tnum">{fmtScores(a.scores)}</td>
                <td className="text-right">
                  <Link href={`/tests/attempts/${a.id}`} className="link-rule whitespace-nowrap text-small">
                    {a.status === "in_progress" ? "Продолжить" : "Разбор"}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="Пробников пока нет" action={<ButtonLink href="/tests">Выбрать раздел</ButtonLink>}>
            Пройдите один раздел за 20–60 минут — здесь появится ваш оценочный балл.
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}

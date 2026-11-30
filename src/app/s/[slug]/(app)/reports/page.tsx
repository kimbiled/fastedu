import { EmptyState, PageHeader, Panel } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { ReportPicker } from "@/features/classroom/components/ReportPicker";
import { reportableStudents } from "@/features/classroom/queries";
import { currentMonth, fmtMonth, recentMonths } from "@/features/classroom/time";

export default async function ReportsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ["owner", "admin", "parent"]);
  const students = await reportableStudents(ctx);
  const parent = ctx.role === "parent";
  const months = recentMonths(3);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Отчёты"
        lede={parent ? "Месячный отчёт об учёбе ребёнка: посещаемость, домашка, оценки преподавателя." : "Месячный отчёт по ученику в PDF — для родителей и для себя."}
      />
      {students.length ? (
        <>
          <Panel title="Отчёт за месяц">
            <ReportPicker students={students} defaultMonth={currentMonth()} />
          </Panel>
          {parent ? (
            <Panel title="Последние месяцы">
              <ul className="divide-y divide-rule border border-rule">
                {students.flatMap((s) =>
                  months.map((m) => (
                    <li key={`${s.id}-${m}`} className="flex items-center justify-between gap-3 px-4 py-3 text-small">
                      <span>
                        {s.name} · <span className="tnum">{fmtMonth(m)}</span>
                      </span>
                      <a href={`/api/reports/student/${encodeURIComponent(s.id)}?month=${m}`} target="_blank" rel="noopener" className="link-rule">
                        PDF
                      </a>
                    </li>
                  )),
                )}
              </ul>
            </Panel>
          ) : null}
        </>
      ) : (
        <EmptyState title={parent ? "Ребёнок ещё не привязан" : "Учеников пока нет"}>
          {parent ? "Попросите администратора школы прислать ссылку-приглашение для родителя." : "Пригласите учеников в разделе «Люди»."}
        </EmptyState>
      )}
    </div>
  );
}

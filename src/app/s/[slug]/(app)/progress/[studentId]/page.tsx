import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { EmptyState, PageHeader, Panel, Stat, Table } from "@/components/app/ui";
import { db } from "@/lib/db";
import { test, testAttempt, user } from "@/lib/db/schema";
import { canViewStudent } from "@/lib/access";
import { getMembership, requireSchoolAccess } from "@/lib/tenant";
import { CRITERION_LABEL, pct } from "@/features/classroom/labels";
import { attendanceStats, publishedFeedback } from "@/features/classroom/queries";
import { addDays, fmtDate } from "@/features/classroom/time";
import { goalView, mistakeGroups } from "@/features/learning/queries";
import { GoalPanel } from "@/features/learning/ui/GoalPanel";
import { mistakesWord } from "@/features/learning/ui/ReviewFeed";

export const metadata: Metadata = { title: "Прогресс ученика" };

function fmtScores(s: Record<string, number> | null) {
  if (!s) return "—";
  if ("overall" in s) return `Overall ${s.overall}`;
  if ("total" in s) return `${s.total}`;
  return Object.entries(s)
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
}

/**
 * Прогресс ученика глазами преподавателя, администратора или родителя:
 * цель и прогноз, ошибки по навыкам, оценки и пробники. Доступ — canViewStudent.
 */
export default async function StudentProgressPage({ params }: { params: Promise<{ slug: string; studentId: string }> }) {
  const { slug, studentId: raw } = await params;
  const ctx = await requireSchoolAccess(slug, ["owner", "admin", "teacher", "parent"]);
  const studentId = decodeURIComponent(raw);
  const sid = ctx.school.id;
  const m = await getMembership(sid, studentId);
  if (!m || m.role !== "student" || !(await canViewStudent(ctx.user.id, studentId, sid))) notFound();
  const student = await db.query.user.findFirst({ where: eq(user.id, studentId), columns: { name: true } });
  const name = student?.name ?? "Ученик";

  const [last30, feedbacks, attempts, goal, mistakes] = await Promise.all([
    attendanceStats(sid, studentId, addDays(new Date(), -30)),
    publishedFeedback(sid, studentId, 20),
    // Только попытки этой школы: личные пробники ученика в B2C-тренажёре школе не показываем.
    db
      .select({ id: testAttempt.id, title: test.title, status: testAttempt.status, scores: testAttempt.scores, startedAt: testAttempt.startedAt, submittedAt: testAttempt.submittedAt })
      .from(testAttempt)
      .innerJoin(test, eq(test.id, testAttempt.testId))
      .where(and(eq(testAttempt.userId, studentId), eq(testAttempt.schoolId, sid)))
      .orderBy(desc(testAttempt.startedAt))
      .limit(30),
    goalView(studentId, sid),
    mistakeGroups(studentId, sid),
  ]);
  const p30 = pct(last30.came, last30.total);
  const scored = feedbacks.filter((f) => f.body);
  const staff = ctx.role !== "parent";
  const finished = attempts.filter((a) => a.status !== "in_progress");
  const open = mistakes.groups.reduce((a, g) => a + g.total - g.mastered, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title={name}
        lede="Цель и прогноз, ошибки по навыкам, оценки преподавателя и пробные экзамены. Баллы — оценочные."
        back={ctx.role === "owner" || ctx.role === "admin" ? { href: "/people", label: "Люди" } : ctx.role === "teacher" ? { href: "/groups", label: "Мои группы" } : { href: "/", label: "Обзор" }}
      />

      <GoalPanel view={goal} who={{ self: false, name }} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Посещаемость, 30 дней" value={p30 == null ? "—" : `${p30}%`} hint={last30.total ? `${last30.came} из ${last30.total}` : "Отметок нет"} />
        <Stat label="Проверенных работ" value={scored.length} />
        <Stat label="Пробников сдано" value={finished.length} />
        <Stat label="Ошибок в работе" value={open} hint={mistakes.mastered ? `освоено: ${mistakes.mastered}` : "повторяются по графику"} />
      </div>

      <Panel title="Ошибки по навыкам">
        {mistakes.groups.length ? (
          <>
            <p className="mb-4 text-small text-muted">Где ошибки в пробниках и сколько уже освоено повторением. Сами вопросы видит только ученик.</p>
            <ul className="divide-y divide-rule border border-rule">
              {mistakes.groups.map((g) => (
                <li key={g.key} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                  <span>
                    {g.label}: {mistakesWord(g.total)}
                  </span>
                  <span className="tnum text-micro text-muted">
                    {g.total - g.mastered ? `в работе ${g.total - g.mastered}` : "всё освоено"}
                    {g.mastered && g.total - g.mastered ? ` · освоено ${g.mastered}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-small text-muted">Ошибок из пробников пока нет — либо пробники не сданы, либо разбор ещё закрыт сроком домашки.</p>
        )}
      </Panel>

      <Panel title="Оценки преподавателя">
        {scored.length ? (
          <Table head={["Дата", "Работа", "Критерии", "Общий"]}>
            {scored.map((f) => (
              <tr key={f.id}>
                <td className="tnum whitespace-nowrap">{fmtDate(f.publishedAt ?? f.createdAt)}</td>
                <td>{f.title}</td>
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
          <EmptyState title="Проверенных работ пока нет">Оценки появятся после того, как преподаватель опубликует проверку.</EmptyState>
        )}
      </Panel>

      <Panel title="Пробные экзамены">
        {finished.length ? (
          <Table head={["Дата", "Тест", "Результат", ""]}>
            {finished.map((a) => (
              <tr key={a.id}>
                <td className="tnum whitespace-nowrap">{fmtDate(a.submittedAt ?? a.startedAt)}</td>
                <td>{a.title}</td>
                <td className="tnum">{fmtScores(a.scores)}</td>
                <td className="text-right">
                  {staff ? (
                    <Link href={`/tests/attempts/${a.id}`} className="link-rule whitespace-nowrap text-small">
                      Разбор
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="Пробников пока нет">Здесь появятся сданные пробные экзамены и оценочные баллы.</EmptyState>
        )}
      </Panel>
    </div>
  );
}

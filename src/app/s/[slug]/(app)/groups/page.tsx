import Link from "next/link";
import { ButtonLink, EmptyState, PageHeader, Panel, Table } from "@/components/app/ui";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { createGroup } from "@/features/classroom/actions";
import { isAdmin } from "@/features/classroom/access";
import { GroupForm } from "@/features/classroom/components/GroupForm";
import { PROGRAM_LABEL } from "@/features/classroom/labels";
import { listGroups, listStaff } from "@/features/classroom/queries";
import { fmtDateTime, WEEKDAYS } from "@/features/classroom/time";

export default async function GroupsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const admin = isAdmin(ctx.role);
  const [groups, staff] = await Promise.all([listGroups(ctx), admin ? listStaff(ctx.school.id) : []]);

  return (
    <div className="space-y-8">
      <PageHeader
        title={admin ? "Группы" : "Мои группы"}
        lede={admin ? "Состав, расписание и преподаватель каждой группы." : "Группы, где вы преподаёте. Откройте группу, чтобы отметить посещаемость или задать домашку."}
        actions={admin && groups.length ? <ButtonLink href="#new-group" tone="secondary">+ Новая группа</ButtonLink> : undefined}
      />

      {groups.length ? (
        <Table head={["Группа", "Уровень", "Преподаватель", "Мест", "Расписание", "Следующий урок"]}>
          {groups.map((g) => (
            <tr key={g.group.id}>
              <td>
                <Link href={`/groups/${g.group.id}`} className="link-rule">
                  {g.group.name}
                </Link>
                <div className="text-micro text-muted">{PROGRAM_LABEL[g.group.program]}</div>
              </td>
              <td>{g.group.level ?? "—"}</td>
              <td>{g.teacherName ?? <span className="text-muted">Не назначен</span>}</td>
              <td className="tnum">
                {g.students}/{g.group.maxStudents}
              </td>
              <td className="tnum whitespace-nowrap">
                {g.group.schedule.length
                  ? g.group.schedule.map((s) => `${WEEKDAYS[s.weekday - 1]} ${s.time}`).join(", ")
                  : <span className="text-muted">—</span>}
              </td>
              <td className="tnum whitespace-nowrap">{g.nextLesson ? fmtDateTime(g.nextLesson) : <span className="text-muted">—</span>}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title="Групп пока нет" action={admin ? <ButtonLink href="#new-group">Создать первую группу</ButtonLink> : undefined}>
          {admin
            ? "Группа — это ученики, преподаватель и расписание. Уроки по расписанию появятся сами."
            : "Администратор школы ещё не назначил вам группы. Как только назначит, они появятся здесь."}
        </EmptyState>
      )}

      {admin ? (
        <section id="new-group" className="scroll-mt-24" data-tour="group-create">
        <Panel title="Новая группа">
          <GroupForm action={createGroup.bind(null, slug)} teachers={staff} submitLabel="Создать группу" />
        </Panel>
        </section>
      ) : null}
    </div>
  );
}

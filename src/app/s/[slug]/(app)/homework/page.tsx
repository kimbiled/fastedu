import Link from "next/link";
import { Badge, ButtonLink, EmptyState, PageHeader, Table } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { KIND_LABEL } from "@/features/classroom/labels";
import { studentHomework } from "@/features/classroom/queries";
import { fmtDateTime, requestTime } from "@/features/classroom/time";

export default async function HomeworkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const rows = await studentHomework(ctx.school.id, ctx.user.id);
  const now = requestTime();

  const status = (r: (typeof rows)[number]) => {
    if (r.published) return <Badge tone="blue">Проверено</Badge>;
    if (r.submission?.id) return <Badge>{r.submission.status === "submitted" ? "Сдано" : "На проверке"}</Badge>;
    if (r.assignment.dueAt && r.assignment.dueAt.getTime() < now) return <Badge tone="alert">Просрочено</Badge>;
    return <span className="text-micro text-muted">Не сдано</span>;
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Домашка" lede="Задания ваших групп. Пишите прямо здесь — оценку вы увидите, когда преподаватель её проверит." />
      {rows.length ? (
        <Table head={["Задание", "Тип", "Срок", "Статус"]}>
          {rows.map((r) => (
            <tr key={r.assignment.id}>
              <td>
                <Link href={`/homework/${r.assignment.id}`} className="link-rule">
                  {r.assignment.title}
                </Link>
                <div className="text-micro text-muted">{r.groupName}</div>
              </td>
              <td className="whitespace-nowrap">{KIND_LABEL[r.assignment.kind]}</td>
              <td className="tnum whitespace-nowrap">{r.assignment.dueAt ? fmtDateTime(r.assignment.dueAt) : "—"}</td>
              <td>{status(r)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title="Заданий пока нет" action={<ButtonLink href="/tests" tone="secondary">Пройти пробный экзамен</ButtonLink>}>
          Когда преподаватель задаст домашку, она появится здесь со сроком сдачи. А пока можно потренироваться на пробнике.
        </EmptyState>
      )}
    </div>
  );
}

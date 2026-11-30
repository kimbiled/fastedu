import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Badge, PageHeader, Panel, Table } from "@/components/app/ui";
import { schoolUrl } from "@/config/platform";
import { db } from "@/lib/db";
import { group, type Role } from "@/lib/db/schema";
import { ADMINS, ROLE_LABEL, requireSchoolAccess } from "@/lib/tenant";
import { createInvite, deleteInvite, removeMember } from "@/features/classroom/actions";
import { ConfirmForm } from "@/features/classroom/components/forms";
import { CopyLink, InviteForm } from "@/features/classroom/components/InviteForm";
import { activeInvites, schoolMembers, schoolParentLinks } from "@/features/classroom/queries";
import { fmtDate } from "@/features/classroom/time";

const ORDER: Role[] = ["owner", "admin", "teacher", "student", "parent"];
const PLURAL: Record<Role, string> = {
  owner: "Владелец",
  admin: "Администраторы",
  teacher: "Преподаватели",
  student: "Ученики",
  parent: "Родители",
};

export default async function PeoplePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, ADMINS);
  const [members, links, invites, groups] = await Promise.all([
    schoolMembers(ctx.school.id),
    schoolParentLinks(ctx.school.id),
    activeInvites(ctx.school.id),
    db.select({ id: group.id, name: group.name }).from(group).where(eq(group.schoolId, ctx.school.id)).orderBy(asc(group.name)),
  ]);
  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const students = members.filter((m) => m.role === "student").map(({ id, name }) => ({ id, name }));

  const canRemove = (role: Role, id: string) =>
    id !== ctx.user.id && role !== "owner" && (role !== "admin" || ctx.role === "owner");

  return (
    <div className="space-y-8">
      <PageHeader title="Люди" lede="Кто есть в школе и ссылки-приглашения для новых." />

      <Panel title="Пригласить">
        <InviteForm action={createInvite.bind(null, slug)} groups={groups} students={students} canInviteAdmin={ctx.role === "owner"} />
        {invites.length ? (
          <div className="mt-6">
            <h3 className="u-label text-muted">Действующие ссылки · {invites.length}</h3>
            <ul className="mt-2 divide-y divide-rule border border-rule">
              {invites.map((inv) => (
                <li key={inv.id} className="grid gap-3 px-4 py-3 lg:grid-cols-[14rem_1fr_auto] lg:items-center">
                  <div className="text-small">
                    {ROLE_LABEL[inv.role]}
                    <div className="text-micro text-muted">
                      {inv.groupId ? groupName.get(inv.groupId) ?? "группа удалена" : null}
                      {inv.studentUserId ? `родитель: ${nameOf.get(inv.studentUserId) ?? "—"}` : null}
                      {inv.expiresAt ? <span className="tnum">{inv.groupId || inv.studentUserId ? " · " : ""}до {fmtDate(inv.expiresAt)}</span> : null}
                    </div>
                  </div>
                  <CopyLink url={schoolUrl(slug, `/join/${inv.code}`)} />
                  <ConfirmForm action={deleteInvite.bind(null, slug, inv.id)} confirm="Отозвать ссылку? По ней больше нельзя будет войти.">
                    Отозвать
                  </ConfirmForm>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Panel>

      {ORDER.map((role) => {
        const list = members.filter((m) => m.role === role);
        if (!list.length) return null;
        return (
          <section key={role} className="space-y-3">
            <h2 className="flex items-baseline gap-3 font-[family-name:var(--font-display)] text-h4 font-bold">
              {PLURAL[role]} <span className="tnum text-small font-normal text-muted">{list.length}</span>
            </h2>
            <Table head={["Имя", "Контакт", role === "parent" ? "Ребёнок" : role === "student" ? "Родитель" : "Роль", "С нами с", ""]}>
              {list.map((m) => {
                const related =
                  role === "parent"
                    ? links.filter((l) => l.parentId === m.id).map((l) => nameOf.get(l.studentId))
                    : role === "student"
                      ? links.filter((l) => l.studentId === m.id).map((l) => nameOf.get(l.parentId))
                      : null;
                return (
                  <tr key={m.id}>
                    <td>
                      {role === "student" ? (
                        <Link href={`/progress/${m.id}`} className="hover:underline">
                          {m.name}
                        </Link>
                      ) : (
                        m.name
                      )}
                      {m.id === ctx.user.id ? <span className="ml-2 text-micro text-muted">это вы</span> : null}
                    </td>
                    <td className="text-muted">{m.phone ?? m.email}</td>
                    <td>
                      {related ? (
                        related.filter(Boolean).join(", ") || <span className="text-muted">—</span>
                      ) : (
                        <Badge>{ROLE_LABEL[m.role]}</Badge>
                      )}
                    </td>
                    <td className="tnum whitespace-nowrap">{fmtDate(m.joinedAt)}</td>
                    <td className="text-right">
                      {canRemove(m.role, m.id) ? (
                        <ConfirmForm action={removeMember.bind(null, slug, m.id)} confirm={`Убрать ${m.name} из школы? Он потеряет доступ к кабинету.`}>
                          Убрать
                        </ConfirmForm>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </Table>
          </section>
        );
      })}
    </div>
  );
}

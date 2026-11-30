import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { forbidden, notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { membership, school, type Role } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { ROOT_DOMAIN } from "@/config/platform";

/** Слаг школы из заголовка Host: "<slug>.<ROOT_DOMAIN>" → slug. На корневом домене — null. */
export function slugFromHost(host: string | null | undefined): string | null {
  if (!host) return null;
  const h = host.toLowerCase();
  if (h === ROOT_DOMAIN || !h.endsWith(`.${ROOT_DOMAIN}`)) return null;
  const slug = h.slice(0, -(ROOT_DOMAIN.length + 1));
  return slug && slug !== "www" && !slug.includes(".") ? slug : null;
}

export const getSchoolBySlug = cache(async (slug: string) =>
  db.query.school.findFirst({ where: eq(school.slug, slug) }),
);

export const getMembership = cache(async (schoolId: string, userId: string) =>
  db.query.membership.findFirst({
    where: and(eq(membership.schoolId, schoolId), eq(membership.userId, userId)),
  }),
);

export type SchoolContext = NonNullable<Awaited<ReturnType<typeof requireSchoolAccess>>>;

/**
 * Главная проверка доступа в кабинете школы. Вызывать в КАЖДОЙ странице
 * и в КАЖДОМ server action кабинета: server actions доступны прямым POST.
 *
 * - школы нет → 404
 * - не вошёл → /login (вход в эту школу)
 * - не член школы или роль не подходит → 403
 */
export async function requireSchoolAccess(slug: string, roles?: Role[]) {
  const sch = await getSchoolBySlug(slug);
  if (!sch) notFound();
  const session = await getSession();
  if (!session) redirect("/login");
  const m = await getMembership(sch.id, session.user.id);
  if (!m) forbidden();
  if (roles && !roles.includes(m.role)) forbidden();
  return { school: sch, session, user: session.user, role: m.role, membership: m };
}

export const STAFF: Role[] = ["owner", "admin", "teacher"];
export const ADMINS: Role[] = ["owner", "admin"];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Владелец",
  admin: "Администратор",
  teacher: "Преподаватель",
  student: "Ученик",
  parent: "Родитель",
};

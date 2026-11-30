import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { group, groupMember, membership, parentLink } from "@/lib/db/schema";

/**
 * Единое правило «кто видит данные ученика» (отчёты, файлы, прогресс) в школе schoolId:
 *   — сам ученик;
 *   — владелец/админ школы, если ученик — участник этой школы;
 *   — преподаватель школы, если ученик состоит в группе этой школы, которую он ведёт
 *     (в том числе в архивной);
 *   — родитель (роль parent в этой школе) со связью parent_link (schoolId, родитель, ученик).
 * Используется в src/features/reports, /api/files и в classroom (mayViewStudent).
 */
export async function canViewStudent(viewerId: string, studentId: string, schoolId: string): Promise<boolean> {
  if (!viewerId || !studentId || !schoolId) return false;
  if (viewerId === studentId) return true;

  const [viewer, student] = await Promise.all([
    db.query.membership.findFirst({
      where: and(eq(membership.schoolId, schoolId), eq(membership.userId, viewerId)),
      columns: { role: true },
    }),
    db.query.membership.findFirst({
      where: and(eq(membership.schoolId, schoolId), eq(membership.userId, studentId)),
      columns: { role: true },
    }),
  ]);
  if (!viewer || !student) return false;

  if (viewer.role === "owner" || viewer.role === "admin") return true;

  if (viewer.role === "teacher") {
    const [row] = await db
      .select({ id: group.id })
      .from(groupMember)
      .innerJoin(group, eq(group.id, groupMember.groupId))
      .where(and(eq(groupMember.studentId, studentId), eq(group.schoolId, schoolId), eq(group.teacherId, viewerId)))
      .limit(1);
    return Boolean(row);
  }

  if (viewer.role === "parent") {
    const link = await db.query.parentLink.findFirst({
      where: and(
        eq(parentLink.schoolId, schoolId),
        eq(parentLink.parentUserId, viewerId),
        eq(parentLink.studentUserId, studentId),
      ),
    });
    return Boolean(link);
  }

  return false;
}

/** Есть ли школа, где владелец файла учится и смотрящий вправе видеть его данные. */
export async function canViewStudentAnywhere(viewerId: string, studentId: string): Promise<boolean> {
  if (viewerId === studentId) return true;
  const schools = await db
    .select({ schoolId: membership.schoolId })
    .from(membership)
    .where(eq(membership.userId, studentId));
  for (const { schoolId } of schools) {
    if (await canViewStudent(viewerId, studentId, schoolId)) return true;
  }
  return false;
}

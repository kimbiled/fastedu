import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { membership } from "@/lib/db/schema";
import { STAFF } from "@/lib/tenant";

/** Кто видит данные ученика — общее правило платформы. */
export { canViewStudent } from "@/lib/access";

/** Сотрудник (owner/admin/teacher) этой школы? Нужен только для показа черновиков оценок. */
export async function isStaffOf(schoolId: string | null | undefined, userId: string) {
  if (!schoolId) return false;
  const m = await db.query.membership.findFirst({
    where: and(eq(membership.schoolId, schoolId), eq(membership.userId, userId), inArray(membership.role, STAFF)),
    columns: { role: true },
  });
  return Boolean(m);
}

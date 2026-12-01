import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { membership } from "@/lib/db/schema";
import { canViewStudentAnywhere } from "@/lib/access";
import { getSession } from "@/lib/session";
import { getObject, isAllowedContentType } from "@/lib/storage";

/**
 * Отдаёт файл, если смотрящий имеет к нему доступ:
 * u/<userId>/... — сам владелец или тот, кто вправе видеть его данные хотя бы в одной
 *   школе, где он учится (canViewStudent: админ школы, преподаватель его группы, родитель);
 * s/<schoolId>/... — любой участник этой школы.
 *
 * Файлы загружают ученики, поэтому отдача защищена от XSS: nosniff, CSP sandbox,
 * inline — только аудио, PNG/JPEG и PDF; всё прочее (и любой тип не из списка,
 * в том числе text/html из старых загрузок) — application/octet-stream вложением.
 */
const INLINE = (t: string) =>
  t.startsWith("audio/") || t === "image/png" || t === "image/jpeg" || t === "image/webp" || t === "application/pdf";

export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const viewer = session.user.id;
  const [scope, ownerId] = parts;

  let allowed = false;
  if (scope === "u" && ownerId) {
    allowed = await canViewStudentAnywhere(viewer, ownerId);
  } else if (scope === "s" && ownerId) {
    allowed = Boolean(
      await db.query.membership.findFirst({
        where: and(eq(membership.userId, viewer), eq(membership.schoolId, ownerId)),
      }),
    );
  }
  if (!allowed) return new Response("Forbidden", { status: 403 });

  try {
    const { data, contentType: stored } = await getObject(parts.join("/"));
    const contentType = isAllowedContentType(stored) ? stored : "application/octet-stream";
    const name = (parts.at(-1) ?? "file").replace(/[^\w.-]/g, "_");
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${INLINE(contentType) ? "inline" : "attachment"}; filename="${name}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

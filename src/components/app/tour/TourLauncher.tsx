import "server-only";
import { getSession } from "@/lib/session";
import { listState } from "@/lib/user-state";
import { TourClient } from "./TourClient";
import type { Role } from "./steps";

/**
 * Точка монтирования тура: <TourLauncher surface="cabinet" role={role} /> в layout кабинета,
 * <TourLauncher surface="mock" /> в layout /mock.
 *
 * Флаги tour:* читаются на сервере вместе со страницей (один запрос), поэтому тур
 * не мигает у тех, кто его уже прошёл. Клиент дублирует отметку в localStorage
 * (на случай, если сохранение на сервер не дошло) и сохраняет её через saveStateAction.
 */
export async function TourLauncher({ surface, role }: { surface: "cabinet" | "mock"; role?: Role }) {
  const session = await getSession();
  if (!session) return null;
  const rows = await listState("tour:").catch(() => []);
  const done: Record<string, boolean> = {};
  for (const r of rows) done[r.key] = Boolean((r.value as { done?: boolean } | null)?.done);
  return <TourClient surface={surface} role={role} uid={session.user.id} done={done} />;
}

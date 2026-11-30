import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Button, Notice, PageHeader, Panel } from "@/components/app/ui";
import { requireSchoolAccess } from "@/lib/tenant";
import { fmtDateTime, requestTime } from "@/features/classroom/time";
import { markNoShow, saveResult } from "@/features/examiner/actions";
import { ResultForm } from "@/features/examiner/components/ResultForm";
import { ResultView } from "@/features/examiner/components/ResultView";
import { slotById } from "@/features/examiner/queries";
import { SLOT_STATUS_LABEL } from "@/features/examiner/rules";

export const metadata: Metadata = { title: "Живой Speaking" };

/** Одна сессия: экзаменатор (или админ) ставит оценку, ученик видит результат. */
export default async function SpeakingSlotPage({ params }: { params: Promise<{ slug: string; slotId: string }> }) {
  const { slug, slotId } = await params;
  const ctx = await requireSchoolAccess(slug, ["owner", "admin", "teacher", "student"]);
  const slot = await slotById(ctx.school.id, slotId);
  if (!slot) notFound();
  const admin = ctx.role === "owner" || ctx.role === "admin";
  const isStudent = ctx.role === "student";
  // Чужой слот → 404: не раскрываем, что он существует.
  if (isStudent ? slot.bookedBy !== ctx.user.id : !admin && slot.examinerId !== ctx.user.id) notFound();

  const now = requestTime();
  const started = slot.startsAt.getTime() <= now;
  const back = { href: "/speaking-live", label: "Живой Speaking" };

  if (isStudent) {
    return (
      <div className="space-y-8">
        <PageHeader title={`Speaking · ${fmtDateTime(slot.startsAt)}`} lede={`Экзаменатор: ${slot.examinerName}`} back={back} />
        <Panel title="Результат">
          {slot.status === "done" && slot.result ? (
            <ResultView result={slot.result} />
          ) : (
            <p className="text-small text-muted">{slot.status === "booked" ? "Оценка появится здесь после сессии." : SLOT_STATUS_LABEL[slot.status]}</p>
          )}
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Speaking · ${slot.studentName ?? "свободный слот"}`}
        lede={`${fmtDateTime(slot.startsAt)} · ${slot.durationMin} минут · экзаменатор ${slot.examinerName}`}
        back={back}
        actions={<Badge tone={slot.status === "done" ? "lime" : slot.status === "booked" ? "blue" : "line"}>{SLOT_STATUS_LABEL[slot.status]}</Badge>}
      />
      {slot.status === "booked" || slot.status === "done" ? (
        started ? (
          <Panel title="Оценка">
            <ResultForm action={saveResult.bind(null, slug, slot.id)} initial={slot.result} />
            {slot.status === "booked" ? (
              <form action={markNoShow.bind(null, slug, slot.id)} className="mt-6 border-t border-rule pt-4">
                <Button type="submit" tone="ghost" className="min-h-9 px-3">
                  Ученик не пришёл
                </Button>
              </form>
            ) : null}
          </Panel>
        ) : (
          <Notice>Оценку можно выставить после начала сессии.</Notice>
        )
      ) : (
        <Notice>{slot.status === "open" ? "На этот слот пока никто не записан." : SLOT_STATUS_LABEL[slot.status]}</Notice>
      )}
    </div>
  );
}

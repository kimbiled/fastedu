import { notFound } from "next/navigation";
import { PageHeader, Panel } from "@/components/app/ui";
import type { AttendanceStatus } from "@/lib/db/schema";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { deleteLesson } from "@/features/classroom/actions";
import { staffLesson } from "@/features/classroom/access";
import { AttendanceMarker } from "@/features/classroom/components/AttendanceMarker";
import { ConfirmForm } from "@/features/classroom/components/forms";
import { LessonPlanEditor } from "@/features/classroom/components/LessonPlanEditor";
import { groupRoster, lessonAttendance } from "@/features/classroom/queries";
import { fmtDateTime } from "@/features/classroom/time";

export default async function LessonPage({ params }: { params: Promise<{ slug: string; groupId: string; lessonId: string }> }) {
  const { slug, groupId, lessonId } = await params;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffLesson(ctx, lessonId);
  if (!found || found.group.id !== groupId) notFound();
  const { lesson, group } = found;
  const [roster, marks] = await Promise.all([groupRoster(group.id), lessonAttendance(lesson.id)]);
  const markMap = Object.fromEntries(marks.map((m) => [m.studentId, m.status])) as Record<string, AttendanceStatus>;

  return (
    <div className="space-y-8">
      <PageHeader
        back={{ href: `/groups/${group.id}?tab=lessons&lesson=${lesson.id}`, label: group.name }}
        title={lesson.topic || "Урок без темы"}
        lede={
          <>
            <span className="tnum">{fmtDateTime(lesson.startsAt)}</span> · {lesson.durationMin} мин
          </>
        }
        actions={
          group.meetingUrl ? (
            <a href={group.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center bg-blue px-5 text-small font-medium text-white hover:bg-blue-deep">
              Начать урок ↗
            </a>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel title="План урока">
          <LessonPlanEditor slug={slug} lessonId={lesson.id} topic={lesson.topic ?? ""} plan={lesson.plan ?? ""} />
        </Panel>
        <div className="space-y-6">
          <Panel title="Посещаемость">
            <AttendanceMarker slug={slug} lessonId={lesson.id} students={roster.map(({ id, name }) => ({ id, name }))} marks={markMap} />
          </Panel>
          <div className="flex justify-end">
            <ConfirmForm action={deleteLesson.bind(null, slug, lesson.id)} confirm="Удалить урок вместе с отметками посещаемости?">
              Удалить урок
            </ConfirmForm>
          </div>
        </div>
      </div>
    </div>
  );
}

import "server-only";
import { and, desc, eq, gte, inArray, isNull, lt, or } from "drizzle-orm";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import {
  assignment,
  attendance,
  feedback,
  groupMember,
  lesson,
  membership,
  submission,
  test,
  testAttempt,
  user,
  type AttendanceStatus,
  type Lang,
  type SchoolRow,
} from "@/lib/db/schema";
import { dict, formatDate, LANG_TAG } from "@/features/i18n/dict";
import { getLang } from "@/features/i18n/lang";
import { canViewStudent } from "./access";
import type { ReportResult } from "./attempt-report";
import { Band, Footer, sortedCriteria, H2, Stats, Table, fmtBand, registerFonts, s, safeColor } from "./pdf";

/** Границы месяца по времени Казахстана (UTC+5). */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const from = new Date(`${y}-${pad(m)}-01T00:00:00+05:00`);
  const to = new Date(`${m === 12 ? y + 1 : y}-${pad(m === 12 ? 1 : m + 1)}-01T00:00:00+05:00`);
  return { from, to };
}

export function currentMonth() {
  const now = new Date(Date.now() + 5 * 3600e3);
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

const shortDate = (lang: Lang, d: Date | null) => formatDate(lang, d, { day: "2-digit", month: "2-digit" });

type Data = {
  lang: Lang;
  schoolName: string;
  color: string;
  studentName: string;
  month: number;
  year: number;
  attendance: Record<AttendanceStatus, number>;
  homework: { assigned: number; submitted: number; onTime: number };
  feedback: { date: Date | null; title: string; overall: number; criteria: Record<string, number> }[];
  attempts: { date: Date; title: string; status: string; scores: Record<string, number> }[];
};

/**
 * Месячный PDF-отчёт ученика. Язык — opts.lang (например, для рассылки родителю),
 * иначе pref:lang смотрящего (ru/kk).
 */
export async function renderMonthlyReport(opts: {
  school: SchoolRow;
  studentId: string;
  month: string;
  viewerId: string | null;
  lang?: Lang;
}): Promise<ReportResult> {
  const { school: sch, studentId, month, viewerId } = opts;
  if (!viewerId) return { status: 401 };

  const studentMembership = await db.query.membership.findFirst({
    where: and(eq(membership.schoolId, sch.id), eq(membership.userId, studentId), eq(membership.role, "student")),
  });
  if (!studentMembership) return { status: 404 };
  const allowed = await canViewStudent(viewerId, studentId, sch.id);
  if (!allowed) return { status: 403 };

  const { from, to } = monthRange(month);
  const student = await db.query.user.findFirst({ where: eq(user.id, studentId), columns: { name: true } });

  // Посещаемость: уроки школы в этом месяце.
  const att = await db
    .select({ status: attendance.status })
    .from(attendance)
    .innerJoin(lesson, eq(lesson.id, attendance.lessonId))
    .where(and(eq(attendance.studentId, studentId), eq(lesson.schoolId, sch.id), gte(lesson.startsAt, from), lt(lesson.startsAt, to)));
  const attCounts: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const a of att) attCounts[a.status]++;

  // Домашка: задания групп ученика со сроком в этом месяце (без срока — по дате выдачи).
  const groups = await db.select({ id: groupMember.groupId }).from(groupMember).where(eq(groupMember.studentId, studentId));
  const groupIds = groups.map((g) => g.id);
  const assigned = groupIds.length
    ? await db
        .select({ id: assignment.id, dueAt: assignment.dueAt })
        .from(assignment)
        .where(
          and(
            eq(assignment.schoolId, sch.id),
            inArray(assignment.groupId, groupIds),
            or(
              and(gte(assignment.dueAt, from), lt(assignment.dueAt, to)),
              and(isNull(assignment.dueAt), gte(assignment.createdAt, from), lt(assignment.createdAt, to)),
            ),
          ),
        )
    : [];
  const subs = assigned.length
    ? await db
        .select({ assignmentId: submission.assignmentId, submittedAt: submission.submittedAt })
        .from(submission)
        .where(and(eq(submission.studentId, studentId), inArray(submission.assignmentId, assigned.map((a) => a.id))))
    : [];
  const due = new Map(assigned.map((a) => [a.id, a.dueAt]));
  const onTime = subs.filter((x) => {
    const d = due.get(x.assignmentId);
    return !d || x.submittedAt <= d;
  }).length;

  // Опубликованные оценки домашних работ за месяц.
  const fb = await db
    .select({ publishedAt: feedback.publishedAt, body: feedback.body, title: assignment.title })
    .from(feedback)
    .innerJoin(submission, eq(submission.id, feedback.submissionId))
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(
      and(
        eq(submission.studentId, studentId),
        eq(submission.schoolId, sch.id),
        eq(feedback.status, "published"),
        gte(feedback.publishedAt, from),
        lt(feedback.publishedAt, to),
      ),
    )
    .orderBy(feedback.publishedAt);

  // Пробные экзамены в этой школе (самостоятельные B2C-попытки школе не показываем).
  const attempts = await db
    .select({ startedAt: testAttempt.startedAt, submittedAt: testAttempt.submittedAt, status: testAttempt.status, scores: testAttempt.scores, title: test.title })
    .from(testAttempt)
    .innerJoin(test, eq(test.id, testAttempt.testId))
    .where(and(eq(testAttempt.userId, studentId), eq(testAttempt.schoolId, sch.id), gte(testAttempt.startedAt, from), lt(testAttempt.startedAt, to)))
    .orderBy(desc(testAttempt.startedAt));

  const [y, m] = month.split("-").map(Number);
  const data: Data = {
    lang: opts.lang ?? (await getLang(viewerId)),
    schoolName: sch.name,
    color: safeColor(sch.brandColor),
    studentName: student?.name ?? "—",
    month: m,
    year: y,
    attendance: attCounts,
    homework: { assigned: assigned.length, submitted: subs.length, onTime },
    feedback: fb.filter((r) => r.body).map((r) => ({ date: r.publishedAt, title: r.title, overall: r.body!.overall, criteria: r.body!.criteria })),
    attempts: attempts.map((a) => ({ date: a.submittedAt ?? a.startedAt, title: a.title, status: a.status, scores: a.scores ?? {} })),
  };

  registerFonts();
  const pdf = await renderToBuffer(<MonthlyReport d={data} />);
  return { status: 200, pdf, filename: `report-${month}.pdf` };
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

function scoresLine(sc: Record<string, number>, totalLabel: string) {
  const order: [string, string][] = [
    ["listening", "L"], ["reading", "R"], ["writing", "W"], ["speaking", "S"], ["overall", "Overall"],
    ["rw", "R&W"], ["math", "Math"], ["total", totalLabel],
  ];
  const parts = order.filter(([k]) => typeof sc[k] === "number").map(([k, l]) => `${l} ${["rw", "math", "total"].includes(k) ? sc[k] : fmtBand(sc[k])}`);
  return parts.join(" · ") || "—";
}

function MonthlyReport({ d }: { d: Data }) {
  const L = dict(d.lang).pdf;
  const t = L.monthly;
  const title = t.title(L.months[d.month - 1], d.year);
  const a = d.attendance;
  const lessons = a.present + a.absent + a.late + a.excused;
  const attended = a.present + a.late;
  return (
    <Document title={title} author={d.schoolName} language={LANG_TAG[d.lang]}>
      <Page size="A4" style={s.page}>
        <Band color={d.color} school={d.schoolName} title={title} meta={[d.studentName]} />
        <View style={s.body}>
          <H2>{t.attendance}</H2>
          {lessons ? (
            <Stats
              items={[
                { label: t.attended, value: L.ofTotal(attended, lessons) },
                { label: t.rate, value: pct(attended, lessons) },
                { label: t.absent, value: String(a.absent) },
                { label: t.late, value: String(a.late) },
                { label: t.excused, value: String(a.excused) },
              ]}
            />
          ) : (
            <Text style={s.muted}>{t.noAttendance}</Text>
          )}

          <H2>{t.homework}</H2>
          {d.homework.assigned ? (
            <Stats
              items={[
                { label: t.assigned, value: String(d.homework.assigned) },
                { label: t.submitted, value: `${d.homework.submitted} (${pct(d.homework.submitted, d.homework.assigned)})` },
                { label: t.onTime, value: String(d.homework.onTime) },
              ]}
            />
          ) : (
            <Text style={s.muted}>{t.noHomework}</Text>
          )}

          <H2>{t.grades}</H2>
          {d.feedback.length ? (
            <Table
              head={t.gradesHead}
              widths={[1, 3.2, 3.6, 0.8]}
              rows={d.feedback.map((f) => [
                shortDate(d.lang, f.date),
                f.title,
                sortedCriteria(f.criteria)
                  .map(([k, v]) => `${k} ${fmtBand(v)}`)
                  .join(" · "),
                fmtBand(f.overall),
              ])}
            />
          ) : (
            <Text style={s.muted}>{t.noGrades}</Text>
          )}

          <H2>{t.mocks}</H2>
          {d.attempts.length ? (
            <Table
              head={t.mocksHead}
              widths={[1, 3.4, 4.2]}
              rows={d.attempts.map((at) => [
                shortDate(d.lang, at.date),
                at.title,
                at.status === "graded"
                  ? scoresLine(at.scores, L.total)
                  : at.status === "in_progress"
                    ? t.notFinished
                    : `${scoresLine(at.scores, L.total)} (${t.checking})`,
              ])}
            />
          ) : (
            <Text style={s.muted}>{t.noMocks}</Text>
          )}
          <Text style={s.note}>{t.legend}</Text>
        </View>
        <Footer left={`${d.schoolName} · ${L.generated(formatDate(d.lang, new Date()))}`} note={L.trademark} />
      </Page>
    </Document>
  );
}

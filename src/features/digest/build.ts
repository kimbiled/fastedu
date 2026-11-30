import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  assignment,
  attendance,
  feedback,
  group,
  groupMember,
  lesson,
  membership,
  parentLink,
  school,
  submission,
  testAttempt,
  user,
  userState,
  type AssignmentKind,
  type Lang,
} from "@/lib/db/schema";
import { rootUrl } from "@/config/platform";
import { addDays, localParts, startOfLocalWeek } from "@/features/classroom/time";
import { signSharedReport } from "./token";
import { readDigestPref, readLang, type DigestPref } from "./prefs";

/**
 * Недельный отчёт родителю. Только реальные данные из базы — ничего не придумываем:
 * нет уроков/домашки/оценок за неделю — строки нет; нет ничего — сообщение не уходит.
 *
 * В сообщение (WhatsApp — зарубежный сервис) попадает минимум: имя ребёнка без фамилии,
 * числа посещаемости и домашки, баллы, время следующего урока, ссылка на PDF.
 */

/* ── Неделя ──────────────────────────────────────────────────────── */

/** ISO-неделя по часам Казахстана: «2026-W48». */
export function isoWeekKey(d = new Date()) {
  const p = localParts(d);
  const t = new Date(Date.UTC(p.y, p.m, p.d));
  const dow = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dow); // четверг этой недели определяет год
  const y = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(week).padStart(2, "0")}`;
}

/** Понедельник 00:00 … следующий понедельник 00:00 (часы школы). */
export function weekRange(d = new Date()) {
  const from = startOfLocalWeek(d);
  return { from, to: addDays(from, 7) };
}

/* ── Тексты (ru / kk) ────────────────────────────────────────────── */
/*
 * TODO(founder): казахские формулировки — черновик, нужна вычитка носителем.
 * Числа даны через «/» и «:», чтобы не зависеть от падежных окончаний после цифр.
 */

const KIND_FAMILY: Partial<Record<AssignmentKind, string>> = {
  writing_task1: "Writing",
  writing_task2: "Writing",
  speaking: "Speaking",
};

const TZ = "Asia/Almaty";
const fmtRange = (lang: Lang, from: Date, to: Date) => {
  const f = new Intl.DateTimeFormat(lang === "kk" ? "kk-KZ" : "ru-RU", { timeZone: TZ, day: "numeric", month: "short" });
  return `${f.format(from)} – ${f.format(addDays(to, -1))}`;
};
const fmtNext = (lang: Lang, d: Date) =>
  new Intl.DateTimeFormat(lang === "kk" ? "kk-KZ" : "ru-RU", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
const fmtMonthName = (lang: Lang, ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "kk" ? "kk-KZ" : "ru-RU", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
};
const band = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(Math.round(n * 10) / 10));
const delta = (n: number) => (n > 0 ? `+${band(n)}` : n < 0 ? `−${band(-n)}` : "±0");

const T = {
  ru: {
    header: (school: string, range: string) => `${school}: итоги недели ${range}`,
    headerMulti: (range: string) => `Итоги недели ${range}`,
    attendance: (x: number, y: number, excused: number) =>
      `Уроки: посещено ${x} из ${y}${excused ? ` (по уважительной причине: ${excused})` : ""}`,
    homework: (done: number, total: number, missing: number) =>
      `Домашка: сдано ${done} из ${total}${missing ? `, не сдано в срок: ${missing}` : ""}`,
    score: (parts: string[]) => `Оценки: ${parts.join("; ")}`,
    was: (prev: number, d: number) => ` (было ${band(prev)}, ${delta(d)})`,
    mock: (v: string) => `пробный экзамен ${v}`,
    next: (when: string) => `Следующий урок: ${when}`,
    empty: "На этой неделе уроков, домашки и оценок не было.",
    pdf: (month: string) => `Отчёт за ${month} (PDF, ссылка действует 7 дней):`,
    optOut: "Отключить сообщения: кабинет школы → Сообщения.",
  },
  kk: {
    header: (school: string, range: string) => `${school}: апта қорытындысы, ${range}`,
    headerMulti: (range: string) => `Апта қорытындысы, ${range}`,
    attendance: (x: number, y: number, excused: number) =>
      `Сабаққа қатысу: ${x} / ${y}${excused ? ` (дәлелді себеппен: ${excused})` : ""}`,
    homework: (done: number, total: number, missing: number) =>
      `Үй тапсырмасы: тапсырылды ${done} / ${total}${missing ? `, мерзімінде тапсырылмады: ${missing}` : ""}`,
    score: (parts: string[]) => `Бағалар: ${parts.join("; ")}`,
    was: (prev: number, d: number) => ` (бұрын ${band(prev)}, ${delta(d)})`,
    mock: (v: string) => `сынақ емтиханы ${v}`,
    next: (when: string) => `Келесі сабақ: ${when}`,
    empty: "Бұл аптада сабақ, үй тапсырмасы және баға болған жоқ.",
    pdf: (month: string) => `${month} айының есебі (PDF, сілтеме 7 күн жарамды):`,
    optOut: "Хабарламаларды өшіру: мектеп кабинеті → Хабарламалар.",
  },
} as const;

/* ── Данные по ребёнку ───────────────────────────────────────────── */

export type ChildWeek = {
  studentId: string;
  firstName: string;
  schoolId: string;
  schoolName: string;
  attendance: { attended: number; marked: number; excused: number } | null;
  homework: { total: number; submitted: number; missing: number } | null;
  scores: { family: string; overall: number; prev: number | null }[];
  mockOverall: number | null;
  nextLesson: Date | null;
  reportMonth: string;
};

export async function childWeek(opts: { studentId: string; schoolId: string; now?: Date }): Promise<Omit<ChildWeek, "firstName" | "schoolName">> {
  const now = opts.now ?? new Date();
  const { studentId, schoolId } = opts;
  const { from, to } = weekRange(now);
  const until = now < to ? now : to;

  // Посещаемость: отмеченные уроки этой школы за неделю (неотмеченные не считаем пропуском).
  const att = await db
    .select({ status: attendance.status })
    .from(attendance)
    .innerJoin(lesson, eq(lesson.id, attendance.lessonId))
    .where(and(eq(attendance.studentId, studentId), eq(lesson.schoolId, schoolId), gte(lesson.startsAt, from), lt(lesson.startsAt, until)));
  const attended = att.filter((a) => a.status === "present" || a.status === "late").length;
  const excused = att.filter((a) => a.status === "excused").length;

  // Домашка: задания групп ученика в этой школе со сроком на этой неделе.
  const groups = await db
    .select({ id: group.id })
    .from(groupMember)
    .innerJoin(group, eq(group.id, groupMember.groupId))
    .where(and(eq(groupMember.studentId, studentId), eq(group.schoolId, schoolId)));
  const groupIds = groups.map((g) => g.id);

  let homework: ChildWeek["homework"] = null;
  let nextLesson: Date | null = null;
  if (groupIds.length) {
    const tasks = await db
      .select({ id: assignment.id, dueAt: assignment.dueAt, sub: submission.id })
      .from(assignment)
      .leftJoin(submission, and(eq(submission.assignmentId, assignment.id), eq(submission.studentId, studentId)))
      .where(and(inArray(assignment.groupId, groupIds), eq(assignment.schoolId, schoolId), gte(assignment.dueAt, from), lt(assignment.dueAt, to)));
    if (tasks.length) {
      homework = {
        total: tasks.length,
        submitted: tasks.filter((t) => t.sub).length,
        missing: tasks.filter((t) => !t.sub && t.dueAt && t.dueAt < now).length,
      };
    }
    const [nl] = await db
      .select({ startsAt: lesson.startsAt })
      .from(lesson)
      .innerJoin(group, eq(group.id, lesson.groupId))
      .where(and(inArray(lesson.groupId, groupIds), eq(lesson.schoolId, schoolId), eq(group.archived, false), gt(lesson.startsAt, now)))
      .orderBy(asc(lesson.startsAt))
      .limit(1);
    nextLesson = nl?.startsAt ?? null;
  }

  // Оценки: опубликованные преподавателем на этой неделе; изменение — к предыдущей опубликованной того же типа.
  const published = await db
    .select({ publishedAt: feedback.publishedAt, body: feedback.body, kind: assignment.kind })
    .from(feedback)
    .innerJoin(submission, eq(submission.id, feedback.submissionId))
    .innerJoin(assignment, eq(assignment.id, submission.assignmentId))
    .where(
      and(
        eq(submission.studentId, studentId),
        eq(submission.schoolId, schoolId),
        eq(feedback.status, "published"),
        isNotNull(feedback.publishedAt),
        lt(feedback.publishedAt, until),
      ),
    )
    .orderBy(desc(feedback.publishedAt))
    .limit(50);
  const scores: ChildWeek["scores"] = [];
  for (const family of ["Writing", "Speaking"]) {
    const rows = published.filter((r) => KIND_FAMILY[r.kind] === family && r.body && Number.isFinite(r.body.overall));
    const [latest, prev] = rows;
    if (latest?.publishedAt && latest.publishedAt >= from) {
      scores.push({ family, overall: latest.body!.overall, prev: prev ? prev.body!.overall : null });
    }
  }

  // Пробный экзамен этой школы, проверенный на этой неделе.
  const [mock] = await db
    .select({ scores: testAttempt.scores })
    .from(testAttempt)
    .where(
      and(
        eq(testAttempt.userId, studentId),
        eq(testAttempt.schoolId, schoolId),
        eq(testAttempt.status, "graded"),
        gte(testAttempt.submittedAt, from),
        lt(testAttempt.submittedAt, until),
      ),
    )
    .orderBy(desc(testAttempt.submittedAt))
    .limit(1);
  const mockOverall = mock?.scores?.overall ?? mock?.scores?.total ?? null;

  const lp = localParts(from);
  return {
    studentId,
    schoolId,
    attendance: att.length ? { attended, marked: att.length - excused, excused } : null,
    homework,
    scores,
    mockOverall: typeof mockOverall === "number" ? mockOverall : null,
    nextLesson,
    reportMonth: `${lp.y}-${String(lp.m + 1).padStart(2, "0")}`,
  };
}

export const hasWeekData = (c: ChildWeek) => Boolean(c.attendance || c.homework || c.scores.length || c.mockOverall != null);

/* ── Сообщение ───────────────────────────────────────────────────── */

export type Digest = {
  parentId: string;
  lang: Lang;
  pref: DigestPref | null;
  children: ChildWeek[];
  /** Есть ли что отправлять (хотя бы у одного ребёнка есть данные за неделю). */
  hasData: boolean;
  text: string;
  /** Параметры шаблона WhatsApp: {{1}} заголовок, {{2}} сводка, {{3}} ссылки на PDF. */
  templateParams: [string, string, string];
  primarySchoolId: string | null;
  weekKey: string;
};

function childLines(lang: Lang, c: ChildWeek): string[] {
  const t = T[lang];
  const out: string[] = [];
  if (c.attendance && c.attendance.marked + c.attendance.excused > 0) out.push(t.attendance(c.attendance.attended, c.attendance.marked, c.attendance.excused));
  if (c.homework) out.push(t.homework(c.homework.submitted, c.homework.total, c.homework.missing));
  const parts = c.scores.map((s) => `${s.family} ${band(s.overall)}${s.prev != null ? t.was(s.prev, s.overall - s.prev) : ""}`);
  if (c.mockOverall != null) parts.push(t.mock(c.mockOverall > 40 ? String(Math.round(c.mockOverall)) : band(c.mockOverall)));
  if (parts.length) out.push(t.score(parts));
  if (!out.length) out.push(t.empty);
  if (c.nextLesson) out.push(t.next(fmtNext(lang, c.nextLesson)));
  return out;
}

export function sharedReportUrl(c: { parentId: string; studentId: string; schoolId: string; month: string }) {
  return rootUrl(`/api/reports/shared/${signSharedReport(c)}`);
}

/** Собрать недельное сообщение для родителя по всем привязанным детям. */
export async function buildDigest(parentId: string, now = new Date()): Promise<Digest> {
  const [lang, pref] = await Promise.all([readLang(parentId), readDigestPref(parentId)]);
  const links = await db
    .select({ studentId: parentLink.studentUserId, schoolId: parentLink.schoolId, name: user.name, schoolName: school.name })
    .from(parentLink)
    .innerJoin(user, eq(user.id, parentLink.studentUserId))
    .innerJoin(school, eq(school.id, parentLink.schoolId))
    // Родитель всё ещё участник школы с ролью parent — иначе связь не действует.
    .innerJoin(membership, and(eq(membership.schoolId, parentLink.schoolId), eq(membership.userId, parentId), eq(membership.role, "parent")))
    .where(eq(parentLink.parentUserId, parentId))
    .orderBy(asc(user.name));

  const children: ChildWeek[] = [];
  for (const l of links) {
    const w = await childWeek({ studentId: l.studentId, schoolId: l.schoolId, now });
    children.push({ ...w, firstName: l.name.trim().split(/\s+/)[0] || l.name, schoolName: l.schoolName });
  }

  const t = T[lang];
  const { from, to } = weekRange(now);
  const range = fmtRange(lang, from, to);
  const schools = [...new Set(children.map((c) => c.schoolName))];
  const header = schools.length === 1 ? t.header(schools[0], range) : t.headerMulti(range);

  const blocks: string[] = [];
  const flat: string[] = [];
  const pdfs: string[] = [];
  for (const c of children) {
    const lines = childLines(lang, c);
    const name = schools.length > 1 ? `${c.firstName} (${c.schoolName})` : c.firstName;
    const url = sharedReportUrl({ parentId, studentId: c.studentId, schoolId: c.schoolId, month: c.reportMonth });
    blocks.push([`${name}:`, ...lines.map((l) => `• ${l}`), `${t.pdf(fmtMonthName(lang, c.reportMonth))}`, url].join("\n"));
    flat.push(`${name}: ${lines.join("; ")}`);
    pdfs.push(children.length > 1 ? `${c.firstName}: ${url}` : url);
  }
  const text = [header, ...blocks, t.optOut].join("\n\n");

  return {
    parentId,
    lang,
    pref,
    children,
    hasData: children.some(hasWeekData),
    text,
    templateParams: [header, flat.join(" | "), pdfs.join(" ")],
    primarySchoolId: children[0]?.schoolId ?? null,
    weekKey: isoWeekKey(now),
  };
}

/** Родители, включившие недельный отчёт. */
export async function digestRecipients(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ userId: userState.userId })
    .from(userState)
    .innerJoin(membership, and(eq(membership.userId, userState.userId), eq(membership.role, "parent")))
    .where(eq(userState.key, "pref:digest"));
  const out: string[] = [];
  for (const r of rows) {
    const p = await readDigestPref(r.userId);
    if (p?.enabled && p.phone) out.push(r.userId);
  }
  return out;
}

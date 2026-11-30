import "server-only";
import { desc, eq } from "drizzle-orm";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { feedback, school, test, testAttempt, user, type FeedbackBody, type Lang } from "@/lib/db/schema";
import { PLATFORM_NAME } from "@/config/platform";
import type { IeltsContent, SectionedContent } from "@/content/tests/types";
import type { AttemptState } from "@/features/mock/types";
import { canViewStudent, isStaffOf } from "./access";
import { mistakesSummary, type MistakeRow } from "./mistakes";
import { Band, Bullets, sortedCriteria, Footer, H2, Stats, Table, fmtBand, registerFonts, s, safeColor } from "./pdf";
import { criterionLabel, dict, formatDate, LANG_TAG } from "@/features/i18n/dict";
import { getLang } from "@/features/i18n/lang";

const SCORE_LABEL: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  overall: "Overall",
  rw: "Reading and Writing",
  math: "Math",
};
const SCORE_ORDER = ["listening", "reading", "writing", "speaking", "overall", "rw", "math", "total"];

type FbRow = typeof feedback.$inferSelect;
type Section = { title: string; fb: FbRow; draft: boolean; estimate: boolean };

type Data = {
  lang: Lang;
  schoolName: string;
  color: string;
  testTitle: string;
  isDemo: boolean;
  studentName: string;
  date: Date;
  status: string;
  scores: Record<string, number>;
  /** NUET, ЕНТ: разделы попытки «набрано / максимум» и пересчёт к официальной шкале. */
  sectioned?: { label: string; value: string; scale?: { scaled: number; scaleMax: number } }[];
  /** В попытке есть Writing/Speaking — только тогда пишем «проверка ещё не завершена». */
  productive: boolean;
  sections: Section[];
  mistakes: MistakeRow[];
};

export type ReportResult = { status: 200; pdf: Uint8Array; filename: string } | { status: 401 | 403 | 404 };

/** Опубликованная (преподаватель важнее AI); сотрудникам — иначе последний черновик. */
function pick(rows: FbRow[], target: string, staff: boolean) {
  const mine = rows.filter((r) => r.target === target && r.body);
  const pub = mine.filter((r) => r.status === "published");
  const best = pub.find((r) => r.source === "teacher") ?? pub[0];
  if (best) return best;
  return staff ? (mine.find((r) => r.status === "draft") ?? null) : null;
}

/**
 * Разделы, которые уже закрыты: только по ним можно считать верные ответы.
 * По этапам движка (state.stages[].endedAt); если этапов нет — только у сданной попытки.
 */
function finishedSections(attempt: typeof testAttempt.$inferSelect): string[] {
  const stages = (attempt.state as Partial<AttemptState> | null)?.stages;
  if (!stages?.length) return attempt.status === "in_progress" ? [] : attempt.sections;
  return attempt.sections.filter((sec) => {
    const own = stages.filter((st) => st.key === sec || st.key.startsWith(`${sec}.`));
    return own.length > 0 && own.every((st) => Boolean(st.endedAt));
  });
}

/**
 * PDF-отчёт о попытке. Язык — opts.lang, иначе pref:lang смотрящего (ru/kk).
 * Текст разборов AI остаётся на том языке, на котором написан.
 */
export async function renderAttemptReport(attemptId: string, viewerId: string | null, opts: { lang?: Lang } = {}): Promise<ReportResult> {
  if (!viewerId) return { status: 401 };
  const attempt = await db.query.testAttempt.findFirst({ where: eq(testAttempt.id, attemptId) });
  // Пока попытка идёт, отчёта нет ни для кого: иначе PDF — подсказка правильных ответов.
  if (!attempt || attempt.status === "in_progress") return { status: 404 };

  // Самостоятельная (B2C) попытка — только владельцу; школьная — по общему правилу доступа.
  const allowed = attempt.schoolId
    ? await canViewStudent(viewerId, attempt.userId, attempt.schoolId)
    : attempt.userId === viewerId;
  if (!allowed) return { status: 403 };
  const staff = attempt.userId !== viewerId && (await isStaffOf(attempt.schoolId, viewerId));

  const [t, owner, sch, fbRows] = await Promise.all([
    db.query.test.findFirst({ where: eq(test.id, attempt.testId) }),
    db.query.user.findFirst({ where: eq(user.id, attempt.userId), columns: { name: true } }),
    attempt.schoolId ? db.query.school.findFirst({ where: eq(school.id, attempt.schoolId) }) : Promise.resolve(undefined),
    db.query.feedback.findMany({ where: eq(feedback.attemptId, attemptId), orderBy: [desc(feedback.createdAt)] }),
  ]);
  if (!t) return { status: 404 };

  const lang = opts.lang ?? (await getLang(viewerId));
  const scores = attempt.scores ?? {};
  const sections: Section[] = [];
  let sectioned: Data["sectioned"];
  if (t.content.exam === "nuet" || t.content.exam === "ent_english") {
    // Как на странице результатов (mock/ui/Results.tsx, SectionedScores).
    const c = t.content as SectionedContent;
    const results = (attempt.state as Partial<AttemptState> | null)?.results ?? {};
    const secs = c.sections.filter((x) => attempt.sections.includes(x.id));
    sectioned = secs.map((x) => {
      const r = results[x.id];
      return {
        label: x.title,
        value: r ? `${scores[x.id] ?? r.correct} / ${r.total}` : "—",
        ...(r?.scaleMax && r.estimated && typeof r.scaled === "number" ? { scale: { scaled: r.scaled, scaleMax: r.scaleMax } } : {}),
      };
    });
    const totalMax = secs.reduce((n, x) => n + (results[x.id]?.total ?? 0), 0);
    if (secs.length > 1 && typeof scores.total === "number") sectioned.push({ label: dict(lang).pdf.total, value: `${scores.total} / ${totalMax}` });
  } else if (t.content.exam !== "sat") {
    const c = t.content as IeltsContent;
    for (const task of c.writing?.tasks ?? []) {
      const fb = pick(fbRows, `writing.${task.id}`, staff);
      if (fb) sections.push({ title: `Writing ${task.kind === "task1" ? "Task 1" : "Task 2"}`, fb, draft: fb.status !== "published", estimate: fb.source === "ai" });
    }
    for (const part of c.speaking?.parts ?? []) {
      const fb = pick(fbRows, `speaking.${part.id}`, staff);
      if (fb) sections.push({ title: `Speaking Part ${part.part}`, fb, draft: fb.status !== "published", estimate: fb.source === "ai" });
    }
  }

  const data: Data = {
    lang,
    schoolName: sch?.name ?? PLATFORM_NAME,
    color: safeColor(sch?.brandColor),
    testTitle: t.title,
    isDemo: t.isDemo,
    studentName: owner?.name ?? "—",
    date: attempt.submittedAt ?? attempt.startedAt,
    status: attempt.status,
    scores,
    sectioned,
    productive: attempt.sections.some((x) => x === "writing" || x === "speaking"),
    sections,
    mistakes: mistakesSummary(t.content, finishedSections(attempt), attempt.answers ?? {}, lang),
  };

  registerFonts();
  const pdf = await renderToBuffer(<AttemptReport d={data} />);
  return { status: 200, pdf, filename: `attempt-${attemptId.slice(0, 8)}.pdf` };
}

function FeedbackBlock({ sec, lang }: { sec: Section; lang: Lang }) {
  const t = dict(lang).pdf.attempt;
  const b = sec.fb.body as FeedbackBody;
  const tags = [sec.draft ? t.draft : null, sec.estimate ? t.aiEstimate : t.byTeacher]
    .filter(Boolean)
    .join(" · ");
  return (
    <View>
      <View wrap={false}>
        <Text style={s.h3}>
          {sec.title} — {fmtBand(b.overall)}
        </Text>
        <Text style={[s.small, s.muted]}>{tags}</Text>
        <Table
          head={t.criteriaHead}
          widths={[5, 1]}
          rows={sortedCriteria(b.criteria).map(([k, v]) => [criterionLabel(lang, k), fmtBand(v)])}
        />
      </View>
      {b.summary ? <Text style={{ marginTop: 6 }}>{b.summary}</Text> : null}
      {b.transcript && b.transcript !== "—" ? (
        <View style={{ marginTop: 6 }}>
          <Text style={s.th}>{t.transcript}</Text>
          <Text style={s.muted}>{b.transcript.length > 1200 ? `${b.transcript.slice(0, 1200)}…` : b.transcript}</Text>
        </View>
      ) : null}
      {b.strengths?.length ? (
        <View style={{ marginTop: 6 }}>
          <Text style={s.th}>{t.strengths}</Text>
          <Bullets items={b.strengths} />
        </View>
      ) : null}
      {b.improvements?.length ? (
        <View style={{ marginTop: 6 }}>
          <Text style={s.th}>{t.improvements}</Text>
          <Bullets items={b.improvements} />
        </View>
      ) : null}
      {b.comments?.length ? (
        <View style={{ marginTop: 6 }}>
          <Text style={s.th}>{t.comments}</Text>
          {b.comments.slice(0, 10).map((c, i) => (
            <View key={i} style={[s.row, { flexDirection: "column" }]} wrap={false}>
              <Text>«{c.quote}»</Text>
              <Text style={s.muted}>
                {c.criterion ? `${c.criterion}: ` : ""}
                {c.issue}
              </Text>
              {c.suggestion ? <Text>→ {c.suggestion}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function AttemptReport({ d }: { d: Data }) {
  const L = dict(d.lang).pdf;
  const t = L.attempt;
  const scoreItems = d.sectioned
    ? d.sectioned.filter((x) => x.value !== "—").map(({ label, value }) => ({ label, value }))
    : SCORE_ORDER.filter((k) => typeof d.scores[k] === "number").map((k) => ({
        label: k === "total" ? L.total : SCORE_LABEL[k],
        value: k === "rw" || k === "math" || k === "total" ? String(d.scores[k]) : fmtBand(d.scores[k]),
      }));
  // Название демо-теста часто уже содержит «демо» — не дублируем пометку.
  const demoMark = d.isDemo && !/демо|demo/i.test(d.testTitle) ? ` ${t.demoTest}` : "";
  return (
    <Document title={t.docTitle(d.testTitle)} author={d.schoolName} language={LANG_TAG[d.lang]}>
      <Page size="A4" style={s.page}>
        <Band
          color={d.color}
          school={d.schoolName}
          title={t.title}
          meta={[`${d.testTitle}${demoMark}`, `${d.studentName} · ${formatDate(d.lang, d.date)}`]}
        />
        <View style={s.body}>
          <H2>{t.scores}</H2>
          {scoreItems.length ? <Stats items={scoreItems} /> : <Text style={s.muted}>{t.noScores}</Text>}
          {d.sectioned
            ?.filter((x) => x.scale)
            .map((x) => (
              <Text key={x.label} style={s.note}>
                {t.scaled(x.label, x.scale!.scaled, x.scale!.scaleMax)}
              </Text>
            ))}
          {d.productive && d.status !== "graded" ? <Text style={s.note}>{t.notGraded}</Text> : null}
          <Text style={s.note}>{t.estimate}</Text>

          {d.mistakes.length ? (
            <View>
              <H2>{t.byType}</H2>
              <Table
                head={t.byTypeHead}
                widths={[2, 4, 1.2, 0.8]}
                rows={d.mistakes.map((m) => [
                  m.section,
                  m.kind,
                  L.ofTotal(m.correct, m.total),
                  m.total ? `${Math.round((m.correct / m.total) * 100)}` : "—",
                ])}
              />
            </View>
          ) : null}

          {d.sections.length ? (
            <View>
              <H2>{t.rubric}</H2>
              {d.sections.map((sec) => (
                <FeedbackBlock key={sec.fb.id} sec={sec} lang={d.lang} />
              ))}
            </View>
          ) : null}
        </View>
        <Footer left={`${d.schoolName} · ${L.generated(formatDate(d.lang, new Date()))}`} note={L.trademark} />
      </Page>
    </Document>
  );
}

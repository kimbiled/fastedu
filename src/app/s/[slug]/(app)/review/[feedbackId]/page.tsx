import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Badge, Notice, PageHeader, Panel } from "@/components/app/ui";
import type { IeltsContent } from "@/content/tests/types";
import { db } from "@/lib/db";
import { test, user } from "@/lib/db/schema";
import { fileUrl } from "@/lib/storage";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { reviewFeedback } from "@/features/classroom/actions";
import { staffFeedback } from "@/features/classroom/access";
import { FeedbackEditor } from "@/features/classroom/components/FeedbackEditor";
import { countWords, defaultCriteria, KIND_LABEL, MIN_WORDS } from "@/features/classroom/labels";
import { fmtDateTime } from "@/features/classroom/time";
import { liveTranscriptFor, type LiveLine } from "@/features/mock/live/server";

type Work = {
  title: string;
  kindLabel: string;
  criteriaKind: string;
  prompt: string | null;
  promptList?: string[];
  text: string | null;
  minWords?: number;
  audioKey: string | null;
  durationSec?: number;
  fileKey: string | null;
  submittedAt: Date | null;
  /** Пробный тест с живым AI-экзаменатором: реплики разговора этой части. */
  live?: LiveLine[];
};

export default async function ReviewItemPage({ params }: { params: Promise<{ slug: string; feedbackId: string }> }) {
  const { slug, feedbackId } = await params;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffFeedback(ctx, feedbackId);
  if (!found) notFound();
  const fb = found.feedback;
  const student = await db.query.user.findFirst({ where: eq(user.id, found.studentId), columns: { name: true } });

  let work: Work;
  if (found.submission && found.assignment) {
    const a = found.assignment;
    const s = found.submission;
    work = {
      title: a.title,
      kindLabel: `${KIND_LABEL[a.kind]} · ${found.group?.name ?? ""}`,
      criteriaKind: a.kind,
      prompt: a.instructions,
      text: s.text,
      minWords: MIN_WORDS[a.kind],
      audioKey: s.audioKey,
      fileKey: s.fileKey,
      submittedAt: s.submittedAt,
    };
  } else if (found.attempt) {
    const at = found.attempt;
    const t = await db.query.test.findFirst({ where: eq(test.id, at.testId) });
    const content = t?.content as IeltsContent | undefined;
    const [section, partId = ""] = (fb.target ?? "").split(".");
    const answer = at.answers[partId];
    if (section === "speaking") {
      const part = content?.speaking?.parts.find((p) => p.id === partId);
      const a = (answer ?? {}) as { audioKey?: string; durationSec?: number };
      work = {
        title: t?.title ?? "Пробный тест",
        kindLabel: `Пробный тест · Speaking${part ? ` Part ${part.part}` : ""}`,
        criteriaKind: "speaking",
        prompt: part?.cueCard ? `${part.cueCard.topic}\n${part.cueCard.points.map((p) => `— ${p}`).join("\n")}` : null,
        promptList: part?.questions,
        text: null,
        audioKey: typeof a.audioKey === "string" ? a.audioKey : null,
        durationSec: a.durationSec,
        fileKey: null,
        submittedAt: at.submittedAt,
        live: part ? liveTranscriptFor(at.state, part.part) : undefined,
      };
    } else {
      const task = content?.writing?.tasks.find((x) => x.id === partId);
      work = {
        title: t?.title ?? "Пробный тест",
        kindLabel: `Пробный тест · Writing ${task?.kind === "task1" ? "Task 1" : "Task 2"}`,
        criteriaKind: task?.kind === "task1" ? "writing_task1" : "writing_task2",
        prompt: task?.prompt ?? null,
        text: typeof answer === "string" ? answer : null,
        minWords: task?.minWords,
        audioKey: null,
        fileKey: null,
        submittedAt: at.submittedAt,
      };
    }
  } else notFound();

  const published = fb.status === "published";
  const isSpeaking = work.criteriaKind === "speaking";
  const words = work.text ? countWords(work.text) : 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title={work.title}
        lede={
          <>
            {student?.name ?? "Ученик"} · {work.kindLabel}
            {work.submittedAt ? <span className="tnum"> · сдано {fmtDateTime(work.submittedAt)}</span> : null}
          </>
        }
        back={{ href: "/review", label: "Очередь проверки" }}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Работа ученика">
          <div className="space-y-5">
            {work.prompt || work.promptList?.length ? (
              <div className="border-l-2 border-rule-strong pl-4">
                {work.prompt ? <p className="whitespace-pre-wrap text-small text-muted">{work.prompt}</p> : null}
                {work.promptList?.length ? (
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-small text-muted">
                    {work.promptList.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                ) : null}
              </div>
            ) : null}

            {work.text ? (
              <div>
                <p className="tnum text-micro text-muted">
                  {words} слов{work.minWords ? ` · минимум ${work.minWords}` : ""}
                  {work.minWords && words < work.minWords ? " · меньше минимума" : ""}
                </p>
                <div className="mt-2 max-h-[36rem] overflow-y-auto whitespace-pre-wrap border border-rule bg-ink px-5 py-4 text-body leading-[1.7]">{work.text}</div>
              </div>
            ) : null}

            {work.audioKey ? (
              <div>
                {work.durationSec ? <p className="tnum text-micro text-muted">Запись · {Math.round(work.durationSec)} с</p> : null}
                <audio controls preload="metadata" src={fileUrl(work.audioKey)} className="mt-2 w-full" />
              </div>
            ) : null}

            {work.live?.length ? (
              <details className="border border-rule">
                <summary className="cursor-pointer px-4 py-3 text-small hover:bg-ink-2">
                  Разговор с AI-экзаменатором <span className="text-muted">· контекст, оценивается только запись</span>
                </summary>
                <ol className="space-y-2 border-t border-rule px-4 py-4 text-small">
                  {work.live.map((l, i) => (
                    <li key={i} className={l.role === "examiner" ? "text-muted" : ""}>
                      <span className="u-label mr-2">{l.role === "examiner" ? "Экзаменатор" : "Ученик"}</span>
                      {l.text}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}

            {work.fileKey ? (
              <a href={fileUrl(work.fileKey)} target="_blank" rel="noopener" className="link-rule text-small">
                Открыть файл ученика
              </a>
            ) : null}

            {!work.text && !work.audioKey && !work.fileKey ? <p className="text-small text-muted">Ответ не найден.</p> : null}
          </div>
        </Panel>

        <Panel
          title="Оценка"
          aside={
            published ? (
              <Badge>Опубликовано{fb.publishedAt ? ` · ${fmtDateTime(fb.publishedAt)}` : ""}</Badge>
            ) : (
              <Badge tone="blue">{fb.source === "ai" ? "Черновик AI — ученик его не видит" : "Черновик — ученик его не видит"}</Badge>
            )
          }
        >
          <div className="space-y-5">
            {fb.status === "pending" ? <Notice>AI ещё пишет черновик. Обновите страницу позже или оцените вручную.</Notice> : null}
            {fb.status === "failed" ? <Notice tone="error">AI не справился{fb.error ? `: ${fb.error}` : ""}. Оцените вручную.</Notice> : null}
            {fb.source === "ai" && fb.status === "draft" ? (
              <Notice>Проверьте баллы и комментарии AI: исправьте, если не согласны, и опубликуйте.</Notice>
            ) : null}
            <FeedbackEditor
              action={reviewFeedback.bind(null, slug, fb.id)}
              initial={fb.body}
              criteriaKeys={defaultCriteria(work.criteriaKind)}
              showTranscript={isSpeaking}
              published={published}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}

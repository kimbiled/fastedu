import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ButtonLink, Notice, PageHeader, Panel } from "@/components/app/ui";
import { db } from "@/lib/db";
import { feedback, submission, test } from "@/lib/db/schema";
import { fileUrl } from "@/lib/storage";
import { requireSchoolAccess } from "@/lib/tenant";
import { submitWriting } from "@/features/classroom/actions";
import { studentAssignment } from "@/features/classroom/access";
import { FeedbackView } from "@/features/classroom/components/FeedbackView";
import { FileSubmit, SpeakingRecorder, WritingSubmit } from "@/features/classroom/components/HomeworkSubmit";
import { countWords, KIND_LABEL, MIN_WORDS } from "@/features/classroom/labels";
import { fmtDateTime, requestTime } from "@/features/classroom/time";
import { dict, formatDate } from "@/features/i18n/dict";
import { getLang } from "@/features/i18n/lang";

export default async function HomeworkItemPage({ params }: { params: Promise<{ slug: string; assignmentId: string }> }) {
  const { slug, assignmentId } = await params;
  const ctx = await requireSchoolAccess(slug, ["student"]);
  const found = await studentAssignment(ctx, assignmentId);
  if (!found) notFound();
  const a = found.assignment;

  const sub = await db.query.submission.findFirst({
    where: and(eq(submission.assignmentId, a.id), eq(submission.studentId, ctx.user.id), eq(submission.schoolId, ctx.school.id)),
  });
  // Ученик видит ТОЛЬКО опубликованную проверку
  const fb = sub
    ? await db.query.feedback.findFirst({
        where: and(eq(feedback.submissionId, sub.id), eq(feedback.schoolId, ctx.school.id), eq(feedback.status, "published")),
        orderBy: desc(feedback.publishedAt),
      })
    : null;
  const testRow = a.kind === "test" && a.testId ? await db.query.test.findFirst({ where: eq(test.id, a.testId), columns: { title: true } }) : null;
  // Подписи разбора — на языке ученика (pref:lang).
  const lang = await getLang(ctx.user.id);
  const ft = dict(lang).feedback;

  const locked = Boolean(sub && sub.status !== "submitted");
  const overdue = a.dueAt && a.dueAt.getTime() < requestTime();
  const minWords = MIN_WORDS[a.kind] ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title={a.title}
        lede={
          <>
            {KIND_LABEL[a.kind]} · {found.group.name}
            {a.dueAt ? <span className="tnum"> · срок {fmtDateTime(a.dueAt)}</span> : null}
          </>
        }
        back={{ href: "/homework", label: "Вся домашка" }}
      />

      {a.instructions ? (
        <Panel title="Задание">
          <p className="max-w-3xl whitespace-pre-wrap text-body">{a.instructions}</p>
        </Panel>
      ) : null}

      {fb?.body ? (
        <Panel title="Проверка преподавателя">
          <FeedbackView
            lang={lang}
            body={fb.body}
            note={
              fb.publishedAt
                ? `${ft.publishedAt(formatDate(lang, fb.publishedAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))} ${ft.estimated}`
                : ft.estimated
            }
          />
        </Panel>
      ) : sub ? (
        <Notice tone="success">
          Сдано {fmtDateTime(sub.submittedAt)}.{" "}
          {locked ? "Работа на проверке у преподавателя." : "Можно сдать заново, пока преподаватель не начал проверку."}
        </Notice>
      ) : overdue ? (
        <Notice tone="error">Срок прошёл. Сдайте как можно скорее — преподаватель всё равно проверит.</Notice>
      ) : null}

      {locked || fb ? (
        sub?.text ? (
          <Panel title="Ваш ответ">
            <p className="tnum text-micro text-muted">{countWords(sub.text)} слов</p>
            <div className="mt-2 whitespace-pre-wrap text-body">{sub.text}</div>
          </Panel>
        ) : sub?.audioKey ? (
          <Panel title="Ваша запись">
            <audio controls preload="metadata" src={fileUrl(sub.audioKey)} className="w-full" />
          </Panel>
        ) : sub?.fileKey ? (
          <Panel title="Ваш файл">
            <a href={fileUrl(sub.fileKey)} target="_blank" rel="noopener" className="link-rule text-small">
              Открыть файл
            </a>
          </Panel>
        ) : null
      ) : (
        <Panel title={sub ? "Сдать заново" : "Сдать"}>
          {a.kind === "writing_task1" || a.kind === "writing_task2" ? (
            <WritingSubmit action={submitWriting.bind(null, slug, a.id)} minWords={minWords} initial={sub?.text ?? ""} />
          ) : a.kind === "speaking" ? (
            <div className="space-y-4">
              {sub?.audioKey ? (
                <div>
                  <p className="u-label text-muted">Сданная запись</p>
                  <audio controls preload="metadata" src={fileUrl(sub.audioKey)} className="mt-2 w-full" />
                </div>
              ) : null}
              <p className="text-small text-muted">Нажмите «Начать запись», ответьте на вопросы и сдайте. Перед отправкой запись можно прослушать.</p>
              <SpeakingRecorder assignmentId={a.id} slug={slug} hasPrevious={Boolean(sub?.audioKey)} />
            </div>
          ) : a.kind === "file" ? (
            <div className="space-y-4">
              {sub?.fileKey ? (
                <a href={fileUrl(sub.fileKey)} target="_blank" rel="noopener" className="link-rule text-small">
                  Сданный файл
                </a>
              ) : null}
              <FileSubmit assignmentId={a.id} slug={slug} />
            </div>
          ) : a.testId ? (
            <div className="space-y-4">
              <p className="text-small text-muted">
                {testRow?.title ?? "Пробный тест"}. Результат попадёт преподавателю автоматически.
              </p>
              <ButtonLink href={`/tests/${a.testId}?assignment=${a.id}`}>Начать тест</ButtonLink>
            </div>
          ) : (
            <p className="text-small text-muted">Тест для задания не выбран — напишите преподавателю.</p>
          )}
        </Panel>
      )}
    </div>
  );
}

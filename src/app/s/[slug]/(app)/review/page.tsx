import Link from "next/link";
import { Badge, ButtonLink, EmptyState, PageHeader, Panel, Table } from "@/components/app/ui";
import { STAFF, requireSchoolAccess } from "@/lib/tenant";
import { requestDraft, startManualReview } from "@/features/classroom/actions";
import { ActionButton, SubmitButton } from "@/features/classroom/components/forms";
import { FEEDBACK_STATUS_LABEL, KIND_LABEL } from "@/features/classroom/labels";
import { reviewQueue, targetLabel } from "@/features/classroom/queries";
import { fmtDateTime } from "@/features/classroom/time";

const TONE = { draft: "blue", pending: "line", failed: "alert" } as const;

export default async function ReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireSchoolAccess(slug, STAFF);
  const q = await reviewQueue(ctx);
  const drafts = [
    ...q.fromSubmissions.map((r) => ({ ...r, what: `${r.title}`, sub: `${KIND_LABEL[r.kind]} · ${r.groupName}` })),
    ...q.fromAttempts.map((r) => ({ ...r, what: r.title, sub: `Пробный тест · ${targetLabel(r.feedback.target)}` })),
  ].sort((a, b) => a.feedback.createdAt.getTime() - b.feedback.createdAt.getTime());
  const total = drafts.length + q.waiting.length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Проверка работ"
        lede="AI пишет черновик, вы правите и публикуете. Пока черновик не опубликован, ученик его не видит."
      />

      {total === 0 ? (
        <EmptyState title="Очередь пуста" action={<ButtonLink href="/groups" tone="secondary">Задать домашку в группе</ButtonLink>}>
          Сданные эссе и записи появятся здесь вместе с AI-черновиком оценки. Сейчас проверять нечего.
        </EmptyState>
      ) : null}

      {drafts.length ? (
        <Panel title={`Черновики на проверку · ${drafts.length}`}>
          <Table head={["Ученик", "Работа", "Статус", "С", ""]}>
            {drafts.map((r) => (
              <tr key={r.feedback.id}>
                <td className="whitespace-nowrap">{r.studentName}</td>
                <td>
                  {r.what}
                  <div className="text-micro text-muted">{r.sub}</div>
                </td>
                <td>
                  <Badge tone={TONE[r.feedback.status as keyof typeof TONE] ?? "line"}>
                    {r.feedback.source === "teacher" ? "Черновик преподавателя" : FEEDBACK_STATUS_LABEL[r.feedback.status]}
                  </Badge>
                </td>
                <td className="tnum whitespace-nowrap text-muted">{fmtDateTime(r.feedback.createdAt)}</td>
                <td className="text-right">
                  <Link href={`/review/${r.feedback.id}`} className="link-rule whitespace-nowrap text-small">
                    {r.feedback.status === "draft" ? "Проверить" : "Открыть"}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : null}

      {q.waiting.length ? (
        <Panel title={`Сданы, черновика нет · ${q.waiting.length}`}>
          <ul className="divide-y divide-rule border border-rule">
            {q.waiting.map((w) => (
              <li key={w.submissionId} className="grid gap-3 px-4 py-3 lg:grid-cols-[1fr_auto] lg:items-start">
                <div>
                  <div className="text-small">
                    {w.studentName} · {w.title}
                  </div>
                  <div className="tnum text-micro text-muted">
                    {KIND_LABEL[w.kind]} · {w.groupName} · сдано {fmtDateTime(w.submittedAt)}
                  </div>
                </div>
                <div className="flex flex-wrap items-start gap-3">
                  <ActionButton action={requestDraft.bind(null, slug, w.submissionId)} pendingLabel="Запрашиваем…">
                    Запросить AI-черновик
                  </ActionButton>
                  <form action={startManualReview.bind(null, slug, w.submissionId)}>
                    <SubmitButton tone="ghost">Проверить вручную</SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

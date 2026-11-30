import "server-only";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { Badge, EmptyState, Panel, Stat, Table } from "@/components/app/ui";
import { db } from "@/lib/db";
import { membership, messageLog, parentLink, telegramLink, user } from "@/lib/db/schema";
import { ADMINS, requireSchoolAccess } from "@/lib/tenant";
import { effectiveChannel, maskAddress } from "@/lib/messaging";
import { fmtDateTime } from "@/features/classroom/time";
import { isoWeekKey } from "../build";
import { readDigestPref } from "../prefs";
import { DIGEST_KIND } from "../run";

const STATUS: Record<string, { label: string; tone: "line" | "lime" | "alert" | "blue" }> = {
  sent: { label: "Отправлен", tone: "lime" },
  skipped: { label: "Пропущен", tone: "line" },
  failed: { label: "Ошибка", tone: "alert" },
  queued: { label: "В очереди", tone: "blue" },
};

const CHANNEL: Record<string, string> = { whatsapp: "WhatsApp", telegram: "Telegram", console: "Консоль (разработка)", sms: "SMS" };

/**
 * Для владельца/админа: какие родители включили отчёт и чем закончилась последняя отправка,
 * плюс сколько учеников подключили Telegram. Только родители и ученики этой школы.
 */
export async function StaffMessagesOverview({ slug }: { slug: string }) {
  const { school } = await requireSchoolAccess(slug, ADMINS);

  const parents = await db
    .select({ id: user.id, name: user.name })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.schoolId, school.id), eq(membership.role, "parent")))
    .orderBy(user.name);
  const ids = parents.map((p) => p.id);

  const [links, logs, prefs, students, tgLinked] = await Promise.all([
    ids.length
      ? db
          .select({ parentId: parentLink.parentUserId, name: user.name })
          .from(parentLink)
          .innerJoin(user, eq(user.id, parentLink.studentUserId))
          .where(and(eq(parentLink.schoolId, school.id), inArray(parentLink.parentUserId, ids)))
      : [],
    ids.length
      ? db
          .select({ userId: messageLog.userId, status: messageLog.status, periodKey: messageLog.periodKey, channel: messageLog.channel, sentAt: messageLog.sentAt, createdAt: messageLog.createdAt, error: messageLog.error })
          .from(messageLog)
          .where(and(inArray(messageLog.userId, ids), eq(messageLog.kind, DIGEST_KIND)))
          .orderBy(desc(messageLog.createdAt))
      : [],
    Promise.all(ids.map(async (id) => [id, await readDigestPref(id)] as const)),
    db.select({ id: membership.userId }).from(membership).where(and(eq(membership.schoolId, school.id), eq(membership.role, "student"))),
    db
      .select({ id: telegramLink.userId, daily: telegramLink.dailySpeaking })
      .from(telegramLink)
      .innerJoin(membership, and(eq(membership.userId, telegramLink.userId), eq(membership.schoolId, school.id), eq(membership.role, "student")))
      .where(isNotNull(telegramLink.chatId)),
  ]);

  const prefBy = new Map(prefs);
  const kids = new Map<string, string[]>();
  for (const l of links) kids.set(l.parentId, [...(kids.get(l.parentId) ?? []), l.name.split(/\s+/)[0]]);
  const lastLog = new Map<string, (typeof logs)[number]>();
  for (const l of logs) if (!lastLog.has(l.userId)) lastLog.set(l.userId, l);
  const optedIn = parents.filter((p) => prefBy.get(p.id)?.enabled).length;
  const week = isoWeekKey();
  const sentThisWeek = logs.filter((l) => l.periodKey === week && l.status === "sent").length;
  const wa = effectiveChannel("whatsapp");
  const tg = effectiveChannel("telegram");

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Родителей в школе" value={parents.length} />
        <Stat label="Включили отчёт" value={optedIn} hint={parents.length ? `из ${parents.length}` : undefined} />
        <Stat label={`Отправлено, неделя ${week.slice(-3)}`} value={sentThisWeek} />
        <Stat label="Telegram у учеников" value={tgLinked.length} hint={`из ${students.length} · вопрос дня: ${tgLinked.filter((t) => t.daily).length}`} />
      </div>

      <Panel
        title="Недельный отчёт родителям"
        aside={<span className="text-micro text-muted">Канал: {wa ? CHANNEL[wa] : "WhatsApp не настроен"} · Telegram: {tg ? CHANNEL[tg] : "не настроен"}</span>}
      >
        {parents.length ? (
          <Table head={["Родитель", "Дети", "Отчёт", "Последняя отправка"]}>
            {parents.map((p) => {
              const pref = prefBy.get(p.id);
              const log = lastLog.get(p.id);
              const st = log ? STATUS[log.status] : null;
              return (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td className="text-muted">{kids.get(p.id)?.join(", ") || "—"}</td>
                  <td>
                    {pref?.enabled ? (
                      <>
                        <Badge tone="lime">WhatsApp</Badge>
                        <div className="tnum mt-1 text-micro text-muted">
                          {maskAddress(pref.phone)}
                          {pref.optedInAt ? ` · с ${fmtDateTime(new Date(pref.optedInAt))}` : ""}
                        </div>
                      </>
                    ) : (
                      <span className="text-muted">{pref?.optedOutAt ? `Выключил ${fmtDateTime(new Date(pref.optedOutAt))}` : "Не включён"}</span>
                    )}
                  </td>
                  <td>
                    {log && st ? (
                      <>
                        <Badge tone={st.tone}>{st.label}</Badge>
                        <div className="tnum mt-1 text-micro text-muted">
                          {log.periodKey} · {CHANNEL[log.channel] ?? log.channel}
                          {log.sentAt ? ` · ${fmtDateTime(log.sentAt)}` : ""}
                        </div>
                        {log.error && log.status !== "sent" ? <div className="mt-1 text-micro text-muted">{log.error}</div> : null}
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <EmptyState title="Родителей пока нет">Пригласите родителя по ссылке в разделе «Люди» — после этого он сможет включить отчёт в WhatsApp.</EmptyState>
        )}
      </Panel>
      <p className="max-w-3xl text-micro text-muted">
        Отчёт уходит по воскресеньям в 18:00 (Алматы) только тем, кто включил его сам. В сообщении — имя ребёнка, посещаемость, домашка, оценки и следующий урок; без данных за неделю сообщение не отправляется.
      </p>
    </div>
  );
}

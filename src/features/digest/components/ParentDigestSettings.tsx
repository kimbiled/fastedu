import "server-only";
import { eq } from "drizzle-orm";
import { Badge, Panel } from "@/components/app/ui";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { requireSchoolAccess } from "@/lib/tenant";
import { effectiveChannel } from "@/lib/messaging";
import { fmtDateTime } from "@/features/classroom/time";
import { buildDigest } from "../build";
import { readDigestPref, readLang } from "../prefs";
import { saveDigestSettings, sendDigestTest } from "../actions";
import { DigestSettingsForm, DigestTestButton } from "./DigestSettingsForm";

/** Текст согласия на рассылку. Меняете — поднимайте DIGEST_CONSENT_VERSION в prefs.ts. */
export const DIGEST_CONSENT_TEXT =
  "Согласен(на) получать в WhatsApp еженедельный отчёт об учёбе ребёнка: имя ребёнка, посещаемость, домашка, оценки, время следующего урока и ссылку на месячный PDF. WhatsApp — сервис Meta за пределами РК. Отключить можно здесь в любой момент.";

/**
 * Настройка недельного отчёта для родителя: согласие, номер, язык и предпросмотр
 * сообщения этой недели (только реальные данные). Монтировать в кабинете родителя.
 */
export async function ParentDigestSettings({ slug }: { slug: string }) {
  const { user: me } = await requireSchoolAccess(slug, ["parent"]);
  const [pref, lang, u, preview] = await Promise.all([
    readDigestPref(me.id),
    readLang(me.id),
    db.query.user.findFirst({ where: eq(user.id, me.id), columns: { phoneNumber: true, phoneNumberVerified: true } }),
    buildDigest(me.id),
  ]);
  const phone = pref?.phone || (u?.phoneNumberVerified ? (u.phoneNumber ?? "") : "");
  const channel = effectiveChannel("whatsapp");
  const dev = process.env.NODE_ENV !== "production";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title="Отчёт в WhatsApp" aside={pref?.enabled ? <Badge tone="lime">Включён</Badge> : <Badge>Выключен</Badge>}>
        <DigestSettingsForm
          save={saveDigestSettings.bind(null, slug)}
          consentText={DIGEST_CONSENT_TEXT}
          defaults={{
            enabled: Boolean(pref?.enabled),
            phone,
            lang,
            optedInLabel: pref?.enabled && pref.optedInAt ? `Включено ${fmtDateTime(new Date(pref.optedInAt))}` : null,
          }}
        />
      </Panel>

      <Panel title="Так выглядит сообщение этой недели">
        {preview.children.length ? (
          <div className="space-y-4">
            <div className="min-w-0 border-l-[3px] border-blue bg-surface-2 px-4 py-3 text-small text-chalk">
              {preview.text.split("\n").map((line, i) =>
                /^https?:\/\//.test(line) ? (
                  <a key={i} href={line} target="_blank" rel="noreferrer" className="link-rule block truncate">
                    {line.replace(/^https?:\/\//, "").slice(0, 38)}…
                  </a>
                ) : line ? (
                  <p key={i} className="[overflow-wrap:anywhere]">
                    {line}
                  </p>
                ) : (
                  <div key={i} className="h-3" aria-hidden />
                ),
              )}
            </div>
            <p className="text-micro text-muted">
              {preview.hasData
                ? "Только данные из кабинета школы. Ссылка на PDF действует 7 дней и открывает отчёт только вашего ребёнка."
                : "За эту неделю данных пока нет — если так и останется, в воскресенье сообщение не придёт."}
            </p>
            {dev ? (
              <div className="border-t border-rule pt-4">
                <p className="mb-3 text-micro text-muted">
                  Разработка: канал WhatsApp {channel === "whatsapp" ? "подключён" : "не настроен — сообщения печатаются в консоль сервера"}.
                </p>
                <DigestTestButton send={sendDigestTest.bind(null, slug)} />
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-small text-muted">К вашему аккаунту пока не привязан ученик. Попросите школу отправить ссылку-приглашение для родителя.</p>
        )}
      </Panel>
    </div>
  );
}

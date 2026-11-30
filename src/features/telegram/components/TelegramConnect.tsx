import "server-only";
import { eq } from "drizzle-orm";
import { Badge, Panel } from "@/components/app/ui";
import { db } from "@/lib/db";
import { telegramLink } from "@/lib/db/schema";
import { requireSchoolAccess } from "@/lib/tenant";
import { effectiveChannel } from "@/lib/messaging";
import { consentText } from "@/content/platform";
import { fmtDateTime } from "@/features/classroom/time";
import { aiIsExternal, hasAiConsent } from "../core";
import { createTelegramCode, grantAiConsent, setDailySpeaking, unlinkTelegram } from "../actions";
import { AiConsentForm, LinkCodeForm, PlainAction } from "./TelegramConnectClient";

/**
 * Подключение Telegram-бота «Speaking каждый день» для ученика:
 * код привязки (15 минут), статус, вопрос дня вкл/выкл, согласие на AI-проверку голоса.
 */
export async function TelegramConnect({ slug }: { slug: string }) {
  const { user: me } = await requireSchoolAccess(slug, ["student"]);
  const [link, consent] = await Promise.all([
    db.query.telegramLink.findFirst({ where: eq(telegramLink.userId, me.id) }),
    hasAiConsent(me.id),
  ]);
  const linked = Boolean(link?.chatId);
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
  const demo = effectiveChannel("telegram") === "console";
  const external = aiIsExternal();

  return (
    <div id="telegram" className="scroll-mt-24">
      <Panel
        title="Telegram-бот"
        aside={linked ? <Badge tone="lime">Подключён</Badge> : <Badge>Не подключён</Badge>}
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <p className="max-w-prose text-small text-muted">
              Каждое утро бот присылает один вопрос в формате IELTS-style Speaking. Ответьте голосовым — через минуту придёт оценочный балл, 2 сильные стороны и 2 вещи, которые стоит исправить. История ответов — ниже.
            </p>
            {linked ? (
              <div className="space-y-4">
                <dl className="divide-y divide-rule border-y border-rule text-small">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-muted">Подключён</dt>
                    <dd className="tnum">{link?.linkedAt ? fmtDateTime(link.linkedAt) : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-muted">Вопрос дня</dt>
                    <dd>{link?.dailySpeaking ? "Присылать в 09:00" : "На паузе"}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-3">
                  <PlainAction
                    action={setDailySpeaking.bind(null, slug, !link?.dailySpeaking)}
                    label={link?.dailySpeaking ? "Поставить на паузу" : "Снова присылать"}
                    pending="Сохраняем…"
                  />
                  <PlainAction action={unlinkTelegram.bind(null, slug)} label="Отключить Telegram" pending="Отключаем…" tone="ghost" confirm="Отключить Telegram от аккаунта? Вопросы перестанут приходить." />
                </div>
              </div>
            ) : (
              <LinkCodeForm create={createTelegramCode.bind(null, slug)} botUsername={bot} />
            )}
            {demo ? (
              <p className="text-micro text-muted">Разработка: бот не подключён (нет TELEGRAM_BOT_TOKEN) — ответы бота печатаются в консоль сервера.</p>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-rule pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <h3 className="u-label text-muted">Проверка голоса</h3>
            {consent ? (
              <p className="text-small text-chalk">Согласие на AI-проверку записей дано. Записи хранятся в РК; в AI уходит только звук ответа, без имени и контактов.</p>
            ) : (
              <>
                <p className="text-small text-muted">
                  {external
                    ? "Чтобы бот оценивал голосовые ответы, нужно ваше согласие: запись уходит в AI-сервис за пределами РК."
                    : "Сейчас проверка работает в демо-режиме и никуда не передаёт записи. Когда школа подключит AI, понадобится согласие:"}
                </p>
                <AiConsentForm grant={grantAiConsent.bind(null, slug)} text={consentText.cross_border_ai} />
              </>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

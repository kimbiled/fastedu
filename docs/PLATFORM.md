# Платформа FAST: устройство и правила

Концепция и бизнес-модель: документ «FAST EDUCATION: платформа и бизнес-модель» (Claude Docs).
Здесь — как устроен код.

## Что это

Один Next.js 16 проект, три поверхности:

| Где | Что | Маршруты |
|---|---|---|
| `localhost:3000` (корневой домен) | Лендинг школы FAST EDUCATION, страница «Для школ», тренажёр пробных экзаменов для учеников (B2C), регистрация | `src/app/*` кроме `s/` |
| `<slug>.localhost:3000` | Кабинет конкретной школы (B2B), роли owner/admin/teacher/student/parent | `src/app/s/[slug]/*` |
| `/api/*` | Auth, файлы, отчёты PDF | `src/app/api/*` |

`src/proxy.ts` (в Next 16 это бывший `middleware.ts`) переписывает `<slug>.<ROOT_DOMAIN>/path` → `/s/<slug>/path`.
Ссылки внутри кабинета школы пишутся БЕЗ префикса: `href="/groups"`, не `/s/fast/groups`.
`*.localhost` открывается в Chrome без настройки DNS.

## Запуск

```bash
npm run db:up      # Postgres 17 в Docker на :5433
npm run db:push    # схема → база
npm run db:seed    # школа fast + демо-аккаунты + тесты из src/content/tests/*.json
npm run dev        # http://localhost:3000 и http://fast.localhost:3000
```

Демо-аккаунты (пароль `fastedu123`): `owner@fast.test`, `teacher@fast.test`, `student@fast.test`, `student2@fast.test`, `parent@fast.test`.
Код входа по телефону в разработке печатается в консоль сервера (`[OTP]`).

## Ключевые модули

- `src/lib/db/schema.ts` — вся схема (Drizzle, Postgres). Колонки в БД snake_case.
- `src/lib/auth.ts` — Better Auth (email+пароль, телефон+код). Сессия живёт на хосте входа.
- `src/lib/tenant.ts` — `requireSchoolAccess(slug, roles?)`: школа + сессия + роль. **Вызывать в каждой странице и каждом server action кабинета** — server actions доступны прямым POST.
- `src/lib/storage.ts` — файлы и аудио (локально `.data/uploads`, в проде S3 в РК). Отдача через `/api/files/<key>` с проверкой доступа.
- `src/content/tests/types.ts` — формат пробного экзамена. **У каждого задания есть `explain`: ответ, объяснение и `videoUrl` (собственный видеоразбор школы).** `stripAnswers()` убирает разборы перед отправкой теста в браузер.
- `src/features/ai` — AI-провайдеры. **Основной — OpenAI (GPT)**, Anthropic (Claude) — необязательный, для сравнения. `provider.ts` выбирает провайдера (`AI_PROVIDER`, иначе по ключам) и решает, уходят ли данные за рубеж (`externalAiConfigured` — единственное место); `llm.ts` — провайдер-нейтральные `structuredCall`/`textCall`/`describeError`; `openai.ts` — Responses API, Realtime-звонки (fetch, без SDK); `stt.ts` — распознавание речи.
- `src/features/grading` — AI-проверка. Правило: AI пишет черновик, ученик видит оценку только после публикации преподавателем (в B2C-тренажёре — сразу, с пометкой «оценочный балл»). `feedback.model` = `провайдер:модель` (`openai:gpt-6.2-sol`) — страница точности сравнивает провайдеров.
- `src/features/mock/live` — «Живой AI-экзаменатор» Speaking (OpenAI Realtime, WebRTC). Экзаменатор только ведёт разговор; оценку ставит обычная проверка по записям частей (микрофон пишется в браузере отдельно на Part 1/2/3).
- `src/components/app/ui.tsx` — примитивы кабинетов (Button, Panel, Table, Field…). Мир «Расписание» из `DESIGN.md`: нулевой радиус, линейки, залитые поля, без теней и карточек.

## Деплой (Deployment)

- Образ — `Dockerfile` (Next.js standalone, `NODE_ENV=production`). База и хранилище — в облаке в РК.
- **Перед приложением — edge (Caddy или балансировщик), и он обязан перезаписывать `X-Forwarded-Host`**
  (выставлять настоящий Host запроса, а не пропускать присланный клиентом). Только тогда в окружении
  ставится `TRUST_PROXY=1`. `src/proxy.ts` в проде верит `X-Forwarded-Host` только при `TRUST_PROXY=1`
  (вне прода — всегда: так Next перерисовывает `redirect()` из server action внутренним запросом).
  Без `TRUST_PROXY=1` поддомен школы определяется по `Host`.
- В проде `/s/<slug>` на корневом домене всегда редиректит на поддомен (исключение для `127.0.0.1` — только в разработке и тестах).
- Загруженные файлы отдаются через `/api/files/<key>` с `X-Content-Type-Options: nosniff` и
  `Content-Security-Policy: sandbox`; inline — только аудио, PNG/JPEG и PDF, остальное — вложением.

## AI: ключи и живой экзаменатор

- В `.env.local`: `AI_PROVIDER=openai`, `OPENAI_API_KEY=` — **проектный** ключ отдельного проекта с лимитом расходов. Все переменные с пояснениями — в `.env.example`.
- Без ключей всё работает в демо-режиме (model `demo`, данные никуда не уходят). С ключом работы учеников уходят в OpenAI (США) только с согласием `cross_border_ai` (`assertAiConsent`).
- Живой экзаменатор: `REALTIME_ENABLED=1`. Браузер шлёт SDP нашему серверу (`/api/mock/attempts/<id>/live`), сервер с ключом создаёт звонок `POST /v1/realtime/calls` и отдаёт только SDP-ответ — ни ключ, ни токены в браузер не попадают. Сервер кладёт трубку по дедлайну (`REALTIME_MAX_MIN`), лимит сессий в день — `REALTIME_DAILY_LIMIT` (счётчик `user_state` `quota:live:<дата>`, из браузера не меняется). Журнал разговора — `test_attempt.state.live`, его видит преподаватель на странице проверки.
- Показать экран без ключа: `REALTIME_FAKE=1` (только разработка) — сценарий экзаменатора в браузере, запись и проверка частей настоящие.
- Сравнить провайдеров на эссе с оценками преподавателей: `scripts/grading-eval.ts essays.csv --provider openai|anthropic`.

## Правила

1. **Next.js 16 отличается от того, что вы помните.** Перед кодом читать `node_modules/next/dist/docs/`. `params`/`searchParams` — Promise. `middleware` → `proxy`.
2. **Данные учеников — только в нашей базе и хранилище.** В AI (OpenAI, США) уходит текст/аудио без имени, телефона и email и только с согласием `cross_border_ai` (ст. 16 закона РК о ПД). Живой экзаменатор не спрашивает имя.
3. **IELTS® и SAT® — товарные знаки.** Не в названиях продукта/домена/главных заголовках. Баллы — «оценочные». Дисклеймер: `TRADEMARK_NOTE` из `src/config/platform.ts`.
4. **Не выдумывать** отзывы, статистику, баллы учеников, имена преподавателей (см. память проекта). Демо-контент помечать `isDemo`.
5. Интерфейс — на русском. Тексты короткие и конкретные.
6. Проверка перед сдачей: `npx tsc --noEmit`, `npx eslint <файлы>`, `npx tsx src/features/mock/scoring.test.ts`, `npx tsx src/features/mock/live/live.test.ts`, `npx tsx --conditions=react-server src/features/ai/provider.test.ts`, для лендинга — `npx playwright test`.

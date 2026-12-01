/**
 * Схема базы платформы.
 *
 * Принцип мультиарендности: всё, что принадлежит школе, несёт school_id,
 * и каждый запрос из кабинета школы фильтруется по нему (см. src/lib/tenant.ts).
 * Таблицы user/session/account/verification принадлежат Better Auth.
 *
 * Имена колонок в БД — snake_case (casing в src/lib/db/index.ts), в коде — camelCase.
 */
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { TestContent } from "@/content/tests/types";

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/**
 * Файлы в базе — хранилище для хостинга без постоянного диска (Vercel).
 * Ключи и права доступа те же, что у файлового хранилища (src/lib/storage.ts):
 * u/<userId>/… — личные файлы, s/<schoolId>/… — файлы школы.
 */
export const storedObject = pgTable("stored_object", {
  key: text().primaryKey(),
  contentType: text().notNull(),
  data: bytea().notNull(),
  createdAt: createdAt(),
});

/* ── Better Auth ─────────────────────────────────────────────────── */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  phoneNumber: text().unique(),
  phoneNumberVerified: boolean().default(false),
  /** Дата рождения нужна, чтобы понять, требуется ли согласие родителя (до 18). */
  birthDate: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text().primaryKey(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  ipAddress: text(),
  userAgent: text(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow(),
});

/* ── Школы и роли ────────────────────────────────────────────────── */

export type Plan = "pilot" | "cabinet" | "exam" | "network";

export const school = pgTable("school", {
  id: id(),
  /** Поддомен: <slug>.<ROOT_DOMAIN>. Латиница, цифры, дефис. */
  slug: text().notNull().unique(),
  name: text().notNull(),
  city: text(),
  /** Цвет бренда школы в кабинете (hex). */
  brandColor: text().notNull().default("#2440ff"),
  logoUrl: text(),
  plan: text().$type<Plan>().notNull().default("pilot"),
  pilotEndsAt: timestamp({ withTimezone: true }),
  /** Свой домен школы (этап v2). */
  customDomain: text().unique(),
  /** Участвовать в анонимном сравнении с медианой платформы (только агрегаты, без имён). */
  shareBenchmarks: boolean().notNull().default(true),
  createdAt: createdAt(),
});

export type Role = "owner" | "admin" | "teacher" | "student" | "parent";

export const membership = pgTable(
  "membership",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text().$type<Role>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("membership_school_user").on(t.schoolId, t.userId)],
);

/** Приглашение по ссылке: школа зовёт преподавателя, ученика или родителя. */
export const invite = pgTable("invite", {
  id: id(),
  schoolId: text()
    .notNull()
    .references(() => school.id, { onDelete: "cascade" }),
  role: text().$type<Role>().notNull(),
  /** Код в ссылке /join/<code> */
  code: text().notNull().unique(),
  groupId: text(),
  /** Для приглашения родителя — чей он родитель. */
  studentUserId: text(),
  createdBy: text().references(() => user.id),
  usedBy: text().references(() => user.id),
  expiresAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
});

export const parentLink = pgTable(
  "parent_link",
  {
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    parentUserId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studentUserId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.schoolId, t.parentUserId, t.studentUserId] })],
);

/**
 * Согласия по закону РК о персональных данных. Хранится доказуемо:
 * кто, когда, на какую версию текста. Для несовершеннолетних — согласие родителя.
 */
export type ConsentKind = "pd_processing" | "cross_border_ai" | "parent_for_minor";

export const consent = pgTable("consent", {
  id: id(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  kind: text().$type<ConsentKind>().notNull(),
  textVersion: text().notNull(),
  grantedByUserId: text().references(() => user.id),
  grantedByPhone: text(),
  grantedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp({ withTimezone: true }),
});

/* ── Группы, уроки, посещаемость ─────────────────────────────────── */

export type Program = "ielts" | "sat" | "general";
export type ScheduleSlot = { weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; time: string; durationMin: number };

export const group = pgTable(
  "group",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    name: text().notNull(),
    program: text().$type<Program>().notNull(),
    level: text(),
    teacherId: text().references(() => user.id),
    maxStudents: integer().notNull().default(6),
    schedule: jsonb().$type<ScheduleSlot[]>().notNull().default([]),
    meetingUrl: text(),
    archived: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("group_school").on(t.schoolId)],
);

export const groupMember = pgTable(
  "group_member",
  {
    groupId: text()
      .notNull()
      .references(() => group.id, { onDelete: "cascade" }),
    studentId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    joinedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.studentId] })],
);

export const lesson = pgTable(
  "lesson",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    groupId: text()
      .notNull()
      .references(() => group.id, { onDelete: "cascade" }),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    durationMin: integer().notNull().default(60),
    topic: text(),
    /** План урока (markdown). Может быть собран AI и отредактирован преподавателем. */
    plan: text(),
    createdAt: createdAt(),
  },
  (t) => [index("lesson_group_time").on(t.groupId, t.startsAt)],
);

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export const attendance = pgTable(
  "attendance",
  {
    lessonId: text()
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    studentId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text().$type<AttendanceStatus>().notNull(),
    markedBy: text().references(() => user.id),
    markedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.studentId] })],
);

/* ── Домашка и обратная связь ────────────────────────────────────── */

export type AssignmentKind = "writing_task1" | "writing_task2" | "speaking" | "file" | "test";

export const assignment = pgTable(
  "assignment",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    groupId: text()
      .notNull()
      .references(() => group.id, { onDelete: "cascade" }),
    title: text().notNull(),
    instructions: text(),
    kind: text().$type<AssignmentKind>().notNull(),
    /** Если kind = test — какой тест пройти. */
    testId: text(),
    dueAt: timestamp({ withTimezone: true }),
    createdBy: text().references(() => user.id),
    createdAt: createdAt(),
  },
  (t) => [index("assignment_group").on(t.groupId)],
);

export type SubmissionStatus = "submitted" | "ai_drafted" | "reviewed";

export const submission = pgTable(
  "submission",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    assignmentId: text()
      .notNull()
      .references(() => assignment.id, { onDelete: "cascade" }),
    studentId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text(),
    /** Ключи в хранилище (src/lib/storage.ts) */
    fileKey: text(),
    audioKey: text(),
    attemptId: text(),
    status: text().$type<SubmissionStatus>().notNull().default("submitted"),
    submittedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("submission_assignment_student").on(t.assignmentId, t.studentId)],
);

/** Оценка по критериям IELTS: TR/TA, CC, LR, GRA для Writing; FC, LR, GRA, P для Speaking. */
export type CriterionScores = Record<string, number>;
export type InlineComment = { quote: string; issue: string; suggestion?: string; criterion?: string };

export type FeedbackBody = {
  criteria: CriterionScores;
  overall: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  comments: InlineComment[];
  /** Расшифровка речи для Speaking */
  transcript?: string;
};

export const feedback = pgTable(
  "feedback",
  {
    id: id(),
    schoolId: text().references(() => school.id, { onDelete: "cascade" }),
    submissionId: text().references(() => submission.id, { onDelete: "cascade" }),
    attemptId: text(),
    /** Какой раздел/задание теста оценено: writing.task1, speaking ... */
    target: text(),
    source: text().$type<"ai" | "teacher">().notNull(),
    /** draft — видит только преподаватель; published — видит ученик и родитель. */
    status: text().$type<"pending" | "draft" | "published" | "failed">().notNull().default("pending"),
    body: jsonb().$type<FeedbackBody>(),
    /**
     * Исходный черновик AI до правок преподавателя. Не меняется при публикации —
     * по нему считается точность AI против оценок преподавателей.
     */
    aiBody: jsonb().$type<FeedbackBody>(),
    /** Язык разбора: ru | kk. */
    lang: text().$type<Lang>().notNull().default("ru"),
    model: text(),
    error: text(),
    reviewerId: text().references(() => user.id),
    createdAt: createdAt(),
    publishedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index("feedback_submission").on(t.submissionId), index("feedback_attempt").on(t.attemptId)],
);

/* ── Пробные экзамены ────────────────────────────────────────────── */

/** nuet — вступительный в Назарбаев Университет, ent_english — английский ЕНТ. */
export type Exam = "ielts_academic" | "ielts_general" | "sat" | "nuet" | "ent_english";

export const test = pgTable("test", {
  /** Человекочитаемый id, совпадает с именем файла в src/content/tests */
  id: text().primaryKey(),
  exam: text().$type<Exam>().notNull(),
  title: text().notNull(),
  /** Демо-тест для разработки; заменяется пробниками школы. */
  isDemo: boolean().notNull().default(false),
  published: boolean().notNull().default(true),
  /** null — общий банк платформы; иначе тест только этой школы. */
  schoolId: text().references(() => school.id, { onDelete: "cascade" }),
  content: jsonb().$type<TestContent>().notNull(),
  createdAt: createdAt(),
});

export type AttemptStatus = "in_progress" | "submitted" | "graded";

export const testAttempt = pgTable(
  "test_attempt",
  {
    id: id(),
    testId: text()
      .notNull()
      .references(() => test.id),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    schoolId: text().references(() => school.id, { onDelete: "set null" }),
    /** Какие разделы проходятся: весь тест или один раздел. */
    sections: jsonb().$type<string[]>().notNull(),
    status: text().$type<AttemptStatus>().notNull().default("in_progress"),
    /** Ответы: ключ — id вопроса/задания, значение — ответ ученика. Аудио — ключ хранилища. */
    answers: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    /** Состояние движка: текущий раздел, таймеры, маршрут адаптивного SAT. */
    state: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    /** Баллы: IELTS { listening, reading, writing, speaking, overall } или SAT { rw, math, total } */
    scores: jsonb().$type<Record<string, number>>(),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index("attempt_user").on(t.userId)],
);

/* ── Оплаты (заготовка: Kaspi / Halyk ePay) ──────────────────────── */

export type PaymentProvider = "kaspi" | "kaspi_red" | "halyk" | "invoice" | "manual";

export const order = pgTable("order", {
  id: id(),
  userId: text().references(() => user.id),
  schoolId: text().references(() => school.id),
  product: text().notNull(),
  amountKzt: integer().notNull(),
  status: text().$type<"pending" | "paid" | "failed" | "refunded">().notNull().default("pending"),
  provider: text().$type<PaymentProvider>(),
  externalId: text(),
  /** Покупка пробника на витрине школы (white-label). */
  offerId: text(),
  /** Покупатель без аккаунта (витрина): имя и телефон для связи. */
  buyerName: text(),
  buyerPhone: text(),
  /** Рассрочка Kaspi Red: число месяцев (null — оплата сразу). */
  installments: integer(),
  /** Раздел выручки витрины: доля школы и комиссия платформы, ₸. */
  schoolShareKzt: integer(),
  platformFeeKzt: integer(),
  createdAt: createdAt(),
  paidAt: timestamp({ withTimezone: true }),
});

/** Кредиты на пробные экзамены: у ученика (B2C) или у школы (лимит тарифа). */
export const testCredit = pgTable("test_credit", {
  id: id(),
  userId: text().references(() => user.id, { onDelete: "cascade" }),
  schoolId: text().references(() => school.id, { onDelete: "cascade" }),
  exam: text().$type<Exam | "any">().notNull().default("any"),
  remaining: integer().notNull(),
  orderId: text().references(() => order.id),
  expiresAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
});

export type TestRow = typeof test.$inferSelect;
export type SchoolRow = typeof school.$inferSelect;
export type UserRow = typeof user.$inferSelect;

/* ── Состояние пользователя: черновики, пройденные туры, настройки ── */

/**
 * Ключи с пространствами имён:
 *   draft:<что>:<id>   — черновик формы/эссе (см. src/lib/user-state.ts)
 *   tour:<поверхность> — онбординг-тур пройден
 *   pref:<имя>         — настройки (тема и т.п.)
 * Видит и меняет только сам пользователь.
 */
export const userState = pgTable(
  "user_state",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text().notNull(),
    value: jsonb().$type<unknown>().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

/* ── Язык ────────────────────────────────────────────────────────── */

/** Язык разборов, отчётов и сообщений. Выбор пользователя — user_state "pref:lang". */
export type Lang = "ru" | "kk";

/* ── Цель ученика и прогноз ──────────────────────────────────────── */

/** Цель: какой экзамен, какой балл и к какой дате. По ней строится прогноз «сколько недель до балла». */
export const studentGoal = pgTable("student_goal", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  exam: text().$type<Exam>().notNull(),
  /** IELTS — band (6.5), SAT — 400–1600, NUET/ЕНТ — по шкале теста. */
  target: real().notNull(),
  /** Дата экзамена YYYY-MM-DD (необязательно). */
  examDate: text(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/* ── Повторение ошибок (интервальные повторения, коробки Лейтнера) ── */

/**
 * Вопрос пробника, на котором ученик ошибся. Возвращается к повторению через
 * 1, 3, 7, 14, 30 дней; после верного ответа в коробке 5 — освоен.
 */
export const reviewItem = pgTable(
  "review_item",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    testId: text()
      .notNull()
      .references(() => test.id, { onDelete: "cascade" }),
    questionId: text().notNull(),
    sourceAttemptId: text(),
    box: integer().notNull().default(0),
    dueAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastResult: text().$type<"wrong" | "right">(),
    reviews: integer().notNull().default(0),
    masteredAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("review_item_user_question").on(t.userId, t.testId, t.questionId), index("review_item_due").on(t.userId, t.dueAt)],
);

/* ── Сообщения: WhatsApp-отчёты родителям, Telegram ──────────────── */

export type Channel = "whatsapp" | "telegram" | "sms" | "console";

/** Журнал отправок. Уникальность (user, kind, period, channel) не даёт отправить дважды. */
export const messageLog = pgTable(
  "message_log",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    schoolId: text().references(() => school.id, { onDelete: "cascade" }),
    channel: text().$type<Channel>().notNull(),
    /** weekly_digest | daily_speaking | … */
    kind: text().notNull(),
    /** Период: 2026-W48 для недельного отчёта, 2026-11-26 для ежедневного. */
    periodKey: text().notNull(),
    status: text().$type<"queued" | "sent" | "failed" | "skipped">().notNull().default("queued"),
    externalId: text(),
    error: text(),
    createdAt: createdAt(),
    sentAt: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex("message_log_once").on(t.userId, t.kind, t.periodKey, t.channel)],
);

/** Привязка Telegram-чата к аккаунту: код из кабинета → /start <код> в боте. */
export const telegramLink = pgTable("telegram_link", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  chatId: text().unique(),
  linkCode: text().unique(),
  linkCodeExpiresAt: timestamp({ withTimezone: true }),
  dailySpeaking: boolean().notNull().default(true),
  linkedAt: timestamp({ withTimezone: true }),
});

/** Ежедневный Speaking в Telegram: один вопрос в день, голосовой ответ, разбор AI. */
export const dailySpeaking = pgTable(
  "daily_speaking",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD по времени Казахстана */
    day: text().notNull(),
    promptId: text().notNull(),
    audioKey: text(),
    transcript: text(),
    feedback: jsonb().$type<FeedbackBody>(),
    status: text().$type<"asked" | "pending" | "graded" | "failed">().notNull().default("asked"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("daily_speaking_user_day").on(t.userId, t.day)],
);

/* ── Живой экзаменатор Speaking ──────────────────────────────────── */

export type SlotStatus = "open" | "booked" | "done" | "cancelled" | "no_show";

/** Слот 15-минутного Speaking с экзаменатором по видео. schoolId null — экзаменаторы платформы. */
export const examinerSlot = pgTable(
  "examiner_slot",
  {
    id: id(),
    schoolId: text().references(() => school.id, { onDelete: "cascade" }),
    examinerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    durationMin: integer().notNull().default(15),
    meetingUrl: text(),
    status: text().$type<SlotStatus>().notNull().default("open"),
    bookedBy: text().references(() => user.id, { onDelete: "set null" }),
    bookedAt: timestamp({ withTimezone: true }),
    orderId: text().references(() => order.id),
    /** Оценка экзаменатора по критериям Speaking. */
    result: jsonb().$type<FeedbackBody>(),
    createdAt: createdAt(),
  },
  (t) => [index("examiner_slot_time").on(t.examinerId, t.startsAt), index("examiner_slot_booked").on(t.bookedBy)],
);

/* ── Витрина пробников школы (white-label) ───────────────────────── */

/** Пробник, который школа продаёт под своим брендом. Платформа берёт комиссию (PLATFORM_FEE_PCT). */
export const mockOffer = pgTable(
  "mock_offer",
  {
    id: id(),
    schoolId: text()
      .notNull()
      .references(() => school.id, { onDelete: "cascade" }),
    testId: text()
      .notNull()
      .references(() => test.id),
    title: text().notNull(),
    description: text(),
    priceKzt: integer().notNull(),
    includesExaminer: boolean().notNull().default(false),
    active: boolean().notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("mock_offer_school").on(t.schoolId)],
);

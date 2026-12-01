/**
 * Формат пробного экзамена.
 *
 * У КАЖДОГО задания есть разбор: правильный ответ, объяснение и собственное
 * видео школы (videoUrl). Разбор никогда не уходит в браузер во время теста —
 * его отрезает stripAnswers() и показывает только страница результатов.
 *
 * Пробники школы будут добавлены позже. Сейчас в папке лежит демо-тест
 * с пометкой isDemo, чтобы движок можно было собрать и проверить.
 */

/** Разбор задания: ответ + объяснение + видео. */
export type Explanation = {
  /** Правильный ответ. Для gap_fill — список допустимых вариантов. Для Writing/Speaking — образец ответа. */
  answer: string | string[];
  /** Почему именно так (markdown). */
  explanation?: string;
  /** То же объяснение на казахском (markdown). Показывается ученику с pref:lang = kk; нет — показываем explanation. */
  explanationKk?: string;
  /** Объяснение картинкой (например, официальный разбор, сканированный из PDF). */
  imageUrl?: string;
  /** Видеоразбор задания (собственный материал школы). YouTube/Vimeo/mp4. */
  videoUrl?: string;
};

type QBase = {
  id: string;
  /** Номер вопроса, как в экзамене (1–40 и т.п.) */
  number: number;
  explain: Explanation;
};

export type Question =
  | (QBase & { type: "single_choice"; prompt: string; options: string[] })
  | (QBase & { type: "multi_choice"; prompt: string; options: string[]; pick: number })
  | (QBase & { type: "true_false_ng"; statement: string })
  | (QBase & { type: "yes_no_ng"; statement: string })
  | (QBase & { type: "gap_fill"; prompt: string; maxWords?: number })
  | (QBase & { type: "matching"; prompt: string; options: string[] })
  /** SAT: ответ числом/дробью (student-produced response) */
  | (QBase & { type: "numeric"; prompt: string });

/** Блок вопросов с общей инструкцией («Questions 1–5: choose ONE WORD…») */
export type QuestionGroup = {
  id: string;
  instructions: string;
  questions: Question[];
};

/* ── IELTS ───────────────────────────────────────────────────────── */

export type ListeningPart = {
  id: string;
  title: string;
  audioUrl: string;
  /** Расшифровка показывается только в разборе */
  transcript?: string;
  groups: QuestionGroup[];
  videoUrl?: string;
};

export type ReadingPassage = {
  id: string;
  title: string;
  /** Текст пассажа (markdown, абзацы можно пометить буквами A, B, C…) */
  text: string;
  groups: QuestionGroup[];
  videoUrl?: string;
};

export type WritingTask = {
  id: string;
  kind: "task1" | "task2";
  prompt: string;
  imageUrl?: string;
  minWords: number;
  recommendedMinutes: number;
  explain: Explanation; // answer = образец ответа на Band 7+
};

export type SpeakingPart = {
  id: string;
  part: 1 | 2 | 3;
  questions: string[];
  cueCard?: { topic: string; points: string[] };
  prepSeconds?: number;
  speakSeconds?: number;
  explain: Explanation; // answer = образец ответа
};

export type IeltsContent = {
  exam: "ielts_academic" | "ielts_general";
  listening?: { durationMin: number; parts: ListeningPart[] };
  reading?: { durationMin: number; passages: ReadingPassage[] };
  writing?: { durationMin: number; tasks: WritingTask[] };
  speaking?: { parts: SpeakingPart[] };
};

/* ── Digital SAT (2 модуля на секцию, второй — по результату первого) ── */

export type SatQuestion = Question & {
  /** Короткий текст/график к вопросу (R&W — пассаж, Math — условие) */
  stimulus?: string;
  imageUrl?: string;
  /** Тема для разбора ошибок по темам */
  skill?: string;
  difficulty?: "easy" | "medium" | "hard";
};

export type SatModule = { id: string; durationMin: number; questions: SatQuestion[] };

export type SatSection = {
  module1: SatModule;
  module2Easy: SatModule;
  module2Hard: SatModule;
  /** Доля верных ответов в модуле 1, начиная с которой выдаётся сложный модуль 2. Наша калибровка. */
  hardThreshold: number;
};

export type SatContent = {
  exam: "sat";
  rw: SatSection;
  math: SatSection;
};

/* ── Секционные экзамены с выбором ответа: NUET, английский ЕНТ ─────────
 *
 * Общая модель: экзамен = разделы со своим таймером; раздел = блоки
 * (общий текст/стимул + группы вопросов); у вопроса может быть свой стимул.
 * Все числа (минуты, баллы, частичный балл, шкала) — в JSON теста,
 * движок их не знает.
 *
 * NUET (проверено 2026-11): два предмета — Mathematics и Critical Thinking and
 * Problem Solving, по 30 вопросов с выбором ответа и по 60 минут; стандартизированная
 * шкала 0–120 на предмет (таблица пересчёта не публикуется), минимум — 120 в сумме
 * и 50 по каждому предмету. Вопрос: стимул + вопрос + 5 вариантов (A–E).
 *   https://nu.edu.kz/wp-content/uploads/2025/12/admission-policy-and-procedures-to-the-nazarbayev-university-foundation-year-program-and-undergraduate-program-of-the-autonomous-organization-of-education-nazarbayev-university-4-1-2.pdf (п. 3.3.3–3.3.4, прил. 1)
 *   https://cps.nu.edu.kz/admissions (спецификации NUET 2026, © UCLES 2023)
 *
 * ЕНТ, профильный предмет (английский): 40 заданий, 50 баллов —
 * 25 с одним ответом из 4 (1 балл), 5 на основе контекста (1 балл),
 * 5 на соответствие (2 балла), 5 с одним или несколькими ответами (2 балла).
 * Время — 240 минут на весь ЕНТ (5 предметов), отдельного лимита на предмет нет.
 *   https://testcenter.kz/?page_id=15074&lang=ru
 * Частичный балл 2/1/0 («минус балл за ошибку») — по вторичным источникам,
 * подтвердить по методическим материалам НЦТ.
 */

/**
 * Частичный балл для multi_choice и match_pairs:
 *  - "all_or_nothing" — полный балл только за полностью верный ответ;
 *  - "minus_error"    — минус 1 балл за каждую ошибку (лишний или пропущенный
 *                       вариант, неверная пара), не ниже 0 (ЕНТ: 2 / 1 / 0);
 *  - "per_correct"    — балл за каждый верный вариант/пару (как в IELTS).
 */
export type PartialRule = "all_or_nothing" | "minus_error" | "per_correct";

/** ЕНТ «на установление соответствия»: строкам слева сопоставить варианты справа. */
export type MatchPairsQuestion = QBase & {
  type: "match_pairs";
  prompt: string;
  /** Левая колонка — что сопоставить (в ЕНТ обычно 2 строки). */
  items: string[];
  /** Правая колонка — варианты A, B, C… Ответ: буква для каждой строки по порядку, ["C", "A"]. */
  options: string[];
};

/** Любой объективный вопрос (Question — для IELTS/SAT, плюс новые виды). */
export type AnyQuestion = Question | MatchPairsQuestion;

export type ExamQuestion = AnyQuestion & {
  /** Свой текст/таблица к вопросу (кейс Critical Thinking, условие Problem Solving). */
  stimulus?: string;
  imageUrl?: string;
  /** Тема/навык — для разбора ошибок по темам. */
  skill?: string;
  /** Баллы за вопрос; по умолчанию — из scoring раздела по типу, иначе 1. */
  points?: number;
  /** Частичный балл (multi_choice, match_pairs); по умолчанию — из scoring раздела. */
  partial?: PartialRule;
  /** multi_choice ЕНТ: «один или несколько правильных» — ученик не знает, сколько. */
  anyNumber?: boolean;
};

export type ExamGroup = { id: string; instructions: string; questions: ExamQuestion[] };

export type ExamBlock = {
  id: string;
  title?: string;
  /** Общий текст блока (текст для чтения ЕНТ, общий кейс). Показывается слева, с маркером. */
  passage?: string;
  imageUrl?: string;
  groups: ExamGroup[];
  videoUrl?: string;
};

export type SectionScoring = {
  /** Баллы за вопрос по типу (например, ЕНТ: multi_choice 2, match_pairs 2). */
  points?: Partial<Record<AnyQuestion["type"], number>>;
  /** Частичный балл по умолчанию для multi_choice и match_pairs. */
  partial?: PartialRule;
};

export type ExamSection = {
  /** Ключ раздела и этапа: латиница, a-z0-9_ (например "mathematics", "ctps", "english"). */
  id: string;
  title: string;
  durationMin: number;
  /** Пункты правил перед началом раздела. */
  rules?: string[];
  scoring?: SectionScoring;
  /**
   * Официальный максимум раздела, если сумма баллов и есть официальный балл (ЕНТ: 50).
   * Если в демо-тесте баллов меньше — показываем пропорциональный пересчёт «оценочно».
   * Не задавать для экзаменов со стандартизированной шкалой (NUET).
   */
  scaleMax?: number;
  blocks: ExamBlock[];
  videoUrl?: string;
};

export type SectionedContent = {
  exam: "nuet" | "ent_english";
  sections: ExamSection[];
  /** Пояснение к баллам на странице результатов (источник шкалы, «оценочно»). */
  scoreNote?: string;
};

export type TestContent = IeltsContent | SatContent | SectionedContent;

export type IeltsSectionKey = "listening" | "reading" | "writing" | "speaking";
export type SatSectionKey = "rw" | "math";

/**
 * Убирает все разборы (ответы, объяснения, видеоразборы, расшифровки, образцы)
 * перед отправкой теста в браузер ученика.
 */
export function stripAnswers<T>(content: T): T {
  return JSON.parse(
    JSON.stringify(content, (key, value) =>
      key === "explain" || key === "transcript" || key === "videoUrl" ? undefined : value,
    ),
  );
}

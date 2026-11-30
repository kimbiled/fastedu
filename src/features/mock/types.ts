/**
 * Типы движка пробных экзаменов (общие для сервера и браузера).
 *
 * ФОРМАТ ОТВЕТОВ в test_attempt.answers (его читает модуль classroom — не менять):
 *   объективные вопросы  answers[questionId] = string | string[]
 *     single_choice / matching   → буква варианта "A", "B", …
 *     multi_choice               → ["A", "C"]
 *     match_pairs (ЕНТ)          → ["C", "A"] — буква для каждой строки по порядку ("" — не выбрано)
 *     true_false_ng              → "TRUE" | "FALSE" | "NOT GIVEN"
 *     yes_no_ng                  → "YES" | "NO" | "NOT GIVEN"
 *     gap_fill / numeric         → текст, как ввёл ученик
 *   writing                     answers[taskId] = string (текст эссе)
 *   speaking                    answers[partId] = { audioKey: string, durationSec: number }
 */

export type SpeakingAnswer = { audioKey: string; durationSec: number };

/** Этап попытки — единица со своим таймером. */
export type FixedStageKey =
  | "listening"
  | "reading"
  | "writing"
  | "speaking"
  | "rw.m1"
  | "rw.m2"
  | "math.m1"
  | "math.m2";

/**
 * NUET и английский ЕНТ: ключ этапа = id раздела из файла теста
 * ("mathematics", "ctps", "english" или свой, a-z0-9_). Так этап и раздел совпадают
 * (отчёты считают раздел закрытым по stage.key === раздел).
 */
export type StageKey = FixedStageKey | "mathematics" | "ctps" | "english" | (string & {});

export type SatModuleKey = "module1" | "module2Easy" | "module2Hard";

export type StageState = {
  key: StageKey;
  /** Для SAT: какой модуль выдан (module2* выбирается после модуля 1). */
  module?: SatModuleKey;
  startedAt?: string;
  deadline?: string;
  endedAt?: string;
  /** true — раздел закрыт сервером по истечении времени. */
  timedOut?: boolean;
};

/** Сводка проверки объективной части раздела. */
export type SectionResult = {
  correct: number;
  total: number;
  /** IELTS: сырой балл, приведённый к 40 */
  raw40?: number;
  band?: number;
  /** true — вопросов меньше 40, балл пересчитан пропорционально */
  estimated?: boolean;
  /** SAT */
  scaled?: number;
  route?: "easy" | "hard";
  m1?: { correct: number; total: number };
  m2?: { correct: number; total: number };
  /**
   * NUET, ЕНТ: correct/total — набранные и возможные баллы раздела;
   * right/count — полностью верных заданий из всех; percent — доля баллов.
   * scaleMax/scaled — пропорциональный пересчёт к официальному максимуму (ЕНТ — 50), оценочно.
   */
  right?: number;
  count?: number;
  percent?: number;
  scaleMax?: number;
};

export type AttemptState = {
  v: 1;
  stages: StageState[];
  /** Индекс текущего этапа; = stages.length, когда всё сдано. */
  current: number;
  /** Задание (домашка), из которого запущена попытка в кабинете школы. */
  assignmentId?: string;
  /** Пробник (test_credit), списанный за эту попытку. */
  creditId?: string;
  /** Части Listening, аудио которых уже запускалось (повтор запрещён). */
  audioPlayed?: string[];
  /** IELTS: listening/reading; SAT: rw/math; NUET/ЕНТ: id разделов из файла теста. */
  results?: Partial<Record<"listening" | "reading" | "rw" | "math" | (string & {}), SectionResult>>;
};

/* ── То, что уходит в браузер во время теста (без разборов) ─────────── */

export type ClientQuestion = {
  id: string;
  number: number;
  type: "single_choice" | "multi_choice" | "true_false_ng" | "yes_no_ng" | "gap_fill" | "matching" | "numeric" | "match_pairs";
  prompt?: string;
  statement?: string;
  options?: string[];
  pick?: number;
  maxWords?: number;
  /** SAT, NUET */
  stimulus?: string;
  imageUrl?: string;
  /** match_pairs: строки, которым сопоставляются options */
  items?: string[];
  /** multi_choice «один или несколько» (ЕНТ): число верных не сообщается */
  anyNumber?: boolean;
};

export type ClientBlock = { id: string; title?: string; passage?: string; imageUrl?: string; groups: ClientGroup[] };

export type ClientGroup = { id: string; instructions: string; questions: ClientQuestion[] };

export type ClientStage =
  | { kind: "listening"; parts: { id: string; title: string; audioUrl: string; groups: ClientGroup[] }[] }
  | { kind: "reading"; passages: { id: string; title: string; text: string; groups: ClientGroup[] }[] }
  | {
      kind: "writing";
      tasks: { id: string; kind: "task1" | "task2"; prompt: string; imageUrl?: string; minWords: number; recommendedMinutes: number }[];
    }
  | {
      kind: "speaking";
      parts: {
        id: string;
        part: 1 | 2 | 3;
        questions: string[];
        cueCard?: { topic: string; points: string[] };
        prepSeconds?: number;
        speakSeconds?: number;
      }[];
    }
  | { kind: "sat"; section: "rw" | "math"; module: 1 | 2; questions: ClientQuestion[] }
  /** NUET, английский ЕНТ */
  | { kind: "exam"; section: string; title: string; blocks: ClientBlock[] };

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };
export type StageResult = { ok: true } | { ok: false; error: string };
/** Содержимое раздела приходит только в ответе на «Начать раздел» (или после начала — со страницей). */
export type BeginResult = { ok: true; deadline: string; serverNow: string; content: ClientStage } | { ok: false; error: string };

/** Что показать на экране перед началом раздела — без самих заданий. */
export type StageIntro = { kind: ClientStage["kind"]; questionCount?: number; module?: 1 | 2; rules?: string[] };

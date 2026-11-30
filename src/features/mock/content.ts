/**
 * Навигация по содержимому теста: разделы, этапы, таймеры, вопросы,
 * и сборка «чистой» версии раздела для браузера (белый список полей —
 * разборы, ответы, видео, расшифровки и сложность не уходят никогда).
 */
import type {
  AnyQuestion,
  ExamQuestion,
  ExamSection,
  IeltsContent,
  Question,
  QuestionGroup,
  SatContent,
  SatModule,
  SatQuestion,
  SectionedContent,
  TestContent,
} from "@/content/tests/types";
import { TRADEMARK_NOTE } from "@/config/platform";
import { resolveSectionQuestions } from "./scoring";
import type { ClientGroup, ClientQuestion, ClientStage, SatModuleKey, StageIntro, StageKey, StageState } from "./types";

export const isSat = (c: TestContent): c is SatContent => c.exam === "sat";
/** NUET, английский ЕНТ: разделы с выбором ответа, по таймеру на раздел. */
export const isSectioned = (c: TestContent): c is SectionedContent => c.exam === "nuet" || c.exam === "ent_english";
export const isIelts = (c: TestContent): c is IeltsContent => c.exam === "ielts_academic" || c.exam === "ielts_general";

export const EXAM_LABEL: Record<TestContent["exam"], string> = {
  ielts_academic: "в формате IELTS® Academic",
  ielts_general: "в формате IELTS® General Training",
  sat: "в формате Digital SAT®",
  nuet: "в формате NUET — вступительного теста Назарбаев Университета",
  ent_english: "по английскому языку в формате ЕНТ",
};

/** Оговорка о названиях экзаменов: TRADEMARK_NOTE + NUET/ЕНТ, если они есть на странице. */
export function examNote(exams: Iterable<string>): string {
  const set = new Set(exams);
  const extra: string[] = [];
  if (set.has("nuet"))
    extra.push("NUET — вступительный тест Назарбаев Университета; платформа не связана с университетом и его тестовым партнёром.");
  if (set.has("ent_english"))
    extra.push("ЕНТ проводит Национальный центр тестирования; платформа с ним не связана.");
  if (extra.length) extra.push("Задания демо-тестов составлены школой, это не задания настоящих экзаменов.");
  return [TRADEMARK_NOTE, ...extra].join(" ");
}

export const SECTION_LABEL: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  rw: "Reading and Writing",
  math: "Math",
  // Рекомендуемые ключи разделов NUET и ЕНТ (названия из файла теста важнее — см. sectionTitle)
  mathematics: "Mathematics",
  ctps: "Critical Thinking and Problem Solving",
  english: "Английский язык",
};

export const STAGE_LABEL: Record<StageKey, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  "rw.m1": "Reading and Writing · модуль 1",
  "rw.m2": "Reading and Writing · модуль 2",
  "math.m1": "Math · модуль 1",
  "math.m2": "Math · модуль 2",
  mathematics: "Mathematics",
  ctps: "Critical Thinking and Problem Solving",
  english: "Английский язык",
};

/** Раздел секционного экзамена по ключу. */
export function examSection(c: SectionedContent, id: string): ExamSection {
  const s = c.sections.find((x) => x.id === id);
  if (!s) throw new Error(`unknown section ${id}`);
  return s;
}

/** Название раздела: из файла теста (NUET/ЕНТ) или общее. */
export function sectionTitle(c: TestContent, id: string): string {
  if (isSectioned(c)) return c.sections.find((x) => x.id === id)?.title ?? SECTION_LABEL[id] ?? id;
  return SECTION_LABEL[id] ?? id;
}

/** Название этапа для плеера и списков. */
export function stageLabel(c: TestContent, key: StageKey): string {
  if (isSectioned(c)) return sectionTitle(c, key);
  return STAGE_LABEL[key] ?? key;
}

/** Минуты на проверку бланка после аудио Listening. */
export const LISTENING_REVIEW_MIN = 2;
/** Лимит на весь Speaking (сам экзамен 11–14 минут + запас на подготовку и загрузку). */
export const SPEAKING_LIMIT_MIN = 20;
/** Ответы принимаются ещё столько секунд после дедлайна (задержка сети). */
export const GRACE_SEC = 15;

/** Разделы теста в экзаменационном порядке. */
export function sectionsOf(c: TestContent): string[] {
  if (isSat(c)) return ["rw", "math"];
  if (isSectioned(c)) return c.sections.map((s) => s.id);
  const order = ["listening", "reading", "writing", "speaking"] as const;
  return order.filter((k) => c[k]);
}

/** Этапы (единицы с таймером) для выбранных разделов. */
export function stagesFor(c: TestContent, sections: string[]): StageState[] {
  const out: StageState[] = [];
  for (const s of sectionsOf(c)) {
    if (!sections.includes(s)) continue;
    if (s === "rw" || s === "math") {
      out.push({ key: `${s}.m1` as StageKey, module: "module1" });
      out.push({ key: `${s}.m2` as StageKey });
    } else out.push({ key: s as StageKey });
  }
  return out;
}

/** Минуты на раздел (как показывать на странице теста). */
export function sectionMinutes(c: TestContent, section: string): number {
  if (isSectioned(c)) return c.sections.find((s) => s.id === section)?.durationMin ?? 0;
  if (isSat(c)) {
    const sec = c[section as "rw" | "math"];
    return sec.module1.durationMin + sec.module2Easy.durationMin;
  }
  if (section === "listening") return (c.listening?.durationMin ?? 30) + LISTENING_REVIEW_MIN;
  if (section === "reading") return c.reading?.durationMin ?? 60;
  if (section === "writing") return c.writing?.durationMin ?? 60;
  if (section === "speaking") return SPEAKING_LIMIT_MIN;
  return 0;
}

/** Минуты на этап. */
export function stageMinutes(c: TestContent, st: StageState): number {
  if (isSectioned(c)) return examSection(c, st.key).durationMin;
  if (isSat(c)) {
    const [sec] = st.key.split(".") as ["rw" | "math"];
    return c[sec][st.module ?? "module1"].durationMin;
  }
  return sectionMinutes(c, st.key);
}

export function satModule(c: SatContent, st: StageState): SatModule {
  const [sec] = st.key.split(".") as ["rw" | "math"];
  return c[sec][st.module ?? "module1"];
}

const flat = (groups: QuestionGroup[]) => groups.flatMap((g) => g.questions);

/**
 * Объективные вопросы этапа со всеми видами (в том числе match_pairs ЕНТ).
 * NUET/ЕНТ — с применёнными правилами раздела (баллы, частичный балл).
 */
export function stageAnyQuestions(c: TestContent, st: StageState): AnyQuestion[] {
  if (isSectioned(c)) return resolveSectionQuestions(examSection(c, st.key));
  return stageQuestions(c, st);
}

/**
 * Объективные вопросы этапа (для проверки и валидации ключей).
 * Тип Question[] сохранён для совместимости; для NUET/ЕНТ среди них могут быть
 * match_pairs — scoreQuestion/marksFor их понимают. Новому коду — stageAnyQuestions().
 */
export function stageQuestions(c: TestContent, st: StageState): Question[] {
  if (isSectioned(c)) return resolveSectionQuestions(examSection(c, st.key)) as Question[];
  if (isSat(c)) return satModule(c, st).questions;
  const ic = c as IeltsContent;
  if (st.key === "listening") return (ic.listening?.parts ?? []).flatMap((p) => flat(p.groups));
  if (st.key === "reading") return (ic.reading?.passages ?? []).flatMap((p) => flat(p.groups));
  return [];
}

/** Ключи ответов, которые ученик может сохранить на этом этапе (кроме Speaking — только через загрузку). */
export function stageAnswerKeys(c: TestContent, st: StageState): Map<string, AnyQuestion["type"] | "writing"> {
  const m = new Map<string, AnyQuestion["type"] | "writing">();
  for (const q of stageAnyQuestions(c, st)) m.set(q.id, q.type);
  if (st.key === "writing" && isIelts(c)) for (const t of c.writing?.tasks ?? []) m.set(t.id, "writing");
  return m;
}

/* ── Версия для браузера ────────────────────────────────────────── */

function clientQuestion(q: AnyQuestion | SatQuestion | ExamQuestion): ClientQuestion {
  const out: ClientQuestion = { id: q.id, number: q.number, type: q.type };
  const eq = q as ExamQuestion;
  if ("prompt" in q) out.prompt = q.prompt;
  if ("statement" in q) out.statement = q.statement;
  if ("options" in q) out.options = [...q.options];
  if (q.type === "match_pairs") out.items = [...q.items];
  // «Один или несколько»: сколько верных — не сообщаем (pick не уходит в браузер)
  if (q.type === "multi_choice") {
    if (eq.anyNumber) out.anyNumber = true;
    else out.pick = q.pick;
  }
  if (q.type === "gap_fill" && q.maxWords) out.maxWords = q.maxWords;
  if (eq.stimulus) out.stimulus = eq.stimulus;
  if (eq.imageUrl) out.imageUrl = eq.imageUrl;
  return out;
}

const clientGroups = (groups: QuestionGroup[]): ClientGroup[] =>
  groups.map((g) => ({ id: g.id, instructions: g.instructions, questions: g.questions.map(clientQuestion) }));

export function clientStage(c: TestContent, st: StageState): ClientStage {
  if (isSectioned(c)) {
    const sec = examSection(c, st.key);
    return {
      kind: "exam",
      section: sec.id,
      title: sec.title,
      blocks: sec.blocks.map((b) => ({
        id: b.id,
        ...(b.title ? { title: b.title } : {}),
        ...(b.passage ? { passage: b.passage } : {}),
        ...(b.imageUrl ? { imageUrl: b.imageUrl } : {}),
        groups: b.groups.map((g) => ({ id: g.id, instructions: g.instructions, questions: g.questions.map(clientQuestion) })),
      })),
    };
  }
  if (isSat(c)) {
    const [sec, m] = st.key.split(".") as ["rw" | "math", "m1" | "m2"];
    return { kind: "sat", section: sec, module: m === "m1" ? 1 : 2, questions: satModule(c, st).questions.map(clientQuestion) };
  }
  switch (st.key) {
    case "listening":
      return {
        kind: "listening",
        parts: (c.listening?.parts ?? []).map((p) => ({ id: p.id, title: p.title, audioUrl: p.audioUrl ?? "", groups: clientGroups(p.groups) })),
      };
    case "reading":
      return {
        kind: "reading",
        passages: (c.reading?.passages ?? []).map((p) => ({ id: p.id, title: p.title, text: p.text, groups: clientGroups(p.groups) })),
      };
    case "writing":
      return {
        kind: "writing",
        tasks: (c.writing?.tasks ?? []).map((t) => ({
          id: t.id,
          kind: t.kind,
          prompt: t.prompt,
          imageUrl: t.imageUrl,
          minWords: t.minWords,
          recommendedMinutes: t.recommendedMinutes,
        })),
      };
    case "speaking":
      return {
        kind: "speaking",
        parts: (c.speaking?.parts ?? []).map((p) => ({
          id: p.id,
          part: p.part,
          questions: [...p.questions],
          cueCard: p.cueCard ? { topic: p.cueCard.topic, points: [...p.cueCard.points] } : undefined,
          prepSeconds: p.prepSeconds,
          speakSeconds: p.speakSeconds,
        })),
      };
    default:
      throw new Error(`unknown stage ${st.key}`);
  }
}

/** Сведения для экрана «перед началом раздела»: без вопросов, текстов и аудио. */
export function stageIntro(c: TestContent, st: StageState): StageIntro {
  if (isSectioned(c)) {
    const sec = examSection(c, st.key);
    return {
      kind: "exam",
      questionCount: sec.blocks.reduce((n, b) => n + b.groups.reduce((m, g) => m + g.questions.length, 0), 0),
      rules: sec.rules ?? [],
    };
  }
  if (isSat(c)) {
    return { kind: "sat", questionCount: satModule(c, st).questions.length, module: st.key.endsWith("m1") ? 1 : 2 };
  }
  return { kind: st.key as StageIntro["kind"] };
}

export function moduleKeyForRoute(route: "easy" | "hard"): SatModuleKey {
  return route === "hard" ? "module2Hard" : "module2Easy";
}

/** Количество слов (для Writing). */
export function countWords(s: string): number {
  const m = s.trim().match(/[^\s]+/g);
  return m ? m.length : 0;
}

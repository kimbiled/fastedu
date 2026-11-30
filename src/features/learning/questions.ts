/**
 * Вопросы пробника для ленты ошибок: где вопрос лежит (раздел, пассаж/часть/блок,
 * инструкция группы), к какому навыку относится и какие вопросы попытки
 * ученик решил неверно или пропустил.
 *
 * IELTS/SAT — общий обход содержимого по форме объектов; NUET/ЕНТ (секционные
 * экзамены) — по разделам с применёнными правилами баллов (resolveSectionQuestions),
 * чтобы повторная проверка считала так же, как экзамен.
 * В браузер вопрос уходит только через toClientQuestion() — белый список
 * полей без explain (ответ, объяснение, видео) и без числа верных для «один или несколько».
 */
import type { AnyQuestion, ExamQuestion, SatQuestion, TestContent } from "@/content/tests/types";
import { isSectioned, SECTION_LABEL, stageAnyQuestions } from "@/features/mock/content";
import { marksFor, resolveSectionQuestions, scoreQuestion } from "@/features/mock/scoring";
import type { AttemptState, ClientQuestion } from "@/features/mock/types";

const QTYPES = new Set(["single_choice", "multi_choice", "true_false_ng", "yes_no_ng", "gap_fill", "matching", "numeric", "match_pairs"]);

export const TYPE_LABEL: Record<AnyQuestion["type"], string> = {
  single_choice: "Выбор одного ответа",
  multi_choice: "Выбор нескольких ответов",
  true_false_ng: "True / False / Not Given",
  yes_no_ng: "Yes / No / Not Given",
  gap_fill: "Заполнение пропусков",
  matching: "Соотнесение",
  numeric: "Числовой ответ",
  match_pairs: "На соответствие",
};

export type QuestionContext = {
  q: AnyQuestion;
  /** listening | reading | rw | math | id раздела NUET/ЕНТ */
  section: string;
  sectionLabel: string;
  /** Пассаж Reading / часть Listening / блок с текстом */
  container?: { title: string; text?: string; audioUrl?: string; transcript?: string; videoUrl?: string };
  instructions?: string;
  /** Модуль SAT: module1 | module2Easy | module2Hard */
  module?: string;
  /** Навык для группировки: «Reading · True / False / Not Given», «Math · Linear equations» */
  skillKey: string;
  skillLabel: string;
};

type Ctx = Omit<QuestionContext, "q" | "skillKey" | "skillLabel">;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

function isQuestion(v: Record<string, unknown>): boolean {
  return typeof v.id === "string" && typeof v.type === "string" && QTYPES.has(v.type) && isObj(v.explain);
}

function withSkill(ctx: Ctx, q: AnyQuestion): QuestionContext {
  const kind = str((q as ExamQuestion).skill) ?? TYPE_LABEL[q.type] ?? q.type;
  return { ...ctx, q, skillKey: `${ctx.section}|${kind}`, skillLabel: `${ctx.sectionLabel} · ${kind}` };
}

/** Индекс всех объективных вопросов теста: id → контекст. */
export function indexQuestions(content: TestContent): Map<string, QuestionContext> {
  const out = new Map<string, QuestionContext>();

  if (isSectioned(content)) {
    for (const sec of content.sections) {
      const resolved = new Map(resolveSectionQuestions(sec).map((q) => [q.id, q]));
      for (const b of sec.blocks)
        for (const g of b.groups)
          for (const raw of g.questions) {
            const q = resolved.get(raw.id) ?? raw;
            const ctx: Ctx = {
              section: sec.id,
              sectionLabel: sec.title,
              container: b.passage ? { title: b.title ?? sec.title, text: b.passage, videoUrl: b.videoUrl } : undefined,
              instructions: g.instructions,
            };
            out.set(q.id, withSkill(ctx, q));
          }
    }
    return out;
  }

  const visit = (node: unknown, ctx: Ctx, key?: string) => {
    if (Array.isArray(node)) {
      for (const n of node) visit(n, ctx);
      return;
    }
    if (!isObj(node)) return;
    if (isQuestion(node)) {
      const q = node as unknown as AnyQuestion;
      out.set(q.id, withSkill(ctx, q));
      return;
    }
    let next = ctx;
    if (Array.isArray(node.groups) && typeof node.title === "string") {
      next = {
        ...next,
        container: {
          title: node.title,
          text: str(node.text),
          audioUrl: str(node.audioUrl),
          transcript: str(node.transcript),
          videoUrl: str(node.videoUrl),
        },
      };
    }
    if (typeof node.instructions === "string" && Array.isArray(node.questions)) next = { ...next, instructions: node.instructions };
    if (key && /^module/.test(key) && Array.isArray(node.questions)) next = { ...next, module: key };
    for (const [k, v] of Object.entries(node)) {
      if (k === "explain") continue;
      if (typeof v === "object" && v !== null) visit(v, next, k);
    }
  };
  for (const [section, v] of Object.entries(content as unknown as Record<string, unknown>)) {
    if (section === "exam" || typeof v !== "object" || v === null) continue;
    visit(v, { section, sectionLabel: SECTION_LABEL[section] ?? section }, section);
  }
  return out;
}

/**
 * Вопросы, которые ученик реально получил в попытке: по этапам движка
 * (для SAT — модуль 2 по маршруту; для NUET/ЕНТ — с правилами баллов раздела).
 * Если формат движку незнаком — все вопросы выбранных разделов.
 */
export function attemptQuestions(content: TestContent, sections: string[], state: Partial<AttemptState>): AnyQuestion[] {
  try {
    const out: AnyQuestion[] = [];
    for (const st of state.stages ?? []) {
      // Модуль 2 SAT ещё не выдан — иначе satModule вернул бы модуль 1 повторно.
      if (/\.m2$/.test(st.key) && !st.module) continue;
      out.push(...stageAnyQuestions(content, st));
    }
    if (out.length || (state.stages ?? []).length) return out;
  } catch {
    /* неизвестный формат — ниже общий обход */
  }
  return [...indexQuestions(content).values()].filter((c) => sections.includes(c.section)).map((c) => c.q);
}

/** id вопросов попытки, где ответ неверный, неполный или пустой. */
export function wrongQuestionIds(questions: AnyQuestion[], answers: Record<string, unknown>): string[] {
  return questions.filter((q) => scoreQuestion(q, answers[q.id]) < marksFor(q)).map((q) => q.id);
}

/** Вопрос для браузера: только то, что нужно, чтобы ответить. Без explain. */
export function toClientQuestion(q: AnyQuestion | SatQuestion | ExamQuestion): ClientQuestion {
  const out: ClientQuestion = { id: q.id, number: q.number, type: q.type };
  const eq = q as ExamQuestion;
  if ("prompt" in q) out.prompt = q.prompt;
  if ("statement" in q) out.statement = q.statement;
  if ("options" in q) out.options = [...q.options];
  if (q.type === "match_pairs") out.items = [...q.items];
  // «Один или несколько»: сколько верных — не сообщаем
  if (q.type === "multi_choice") {
    if (eq.anyNumber) out.anyNumber = true;
    else out.pick = q.pick;
  }
  if (q.type === "gap_fill" && q.maxWords) out.maxWords = q.maxWords;
  if (eq.stimulus) out.stimulus = eq.stimulus;
  if (eq.imageUrl) out.imageUrl = eq.imageUrl;
  return out;
}

import "server-only";
import * as z from "zod";
import type { FeedbackBody, InlineComment, Lang } from "@/lib/db/schema";
import { aiProvider, isApiError, modelFor, structuredCall, type AiProvider } from "@/features/ai/llm";
import type { SpeechMetrics } from "@/features/ai/stt";
import { clampCriterion, countWords, overallFromCriteria } from "./bands";
import { demoSpeaking, demoWriting } from "./demo";
import { SPEAKING_SYSTEM, WRITING_SYSTEM } from "./rubric";

/**
 * Движок оценки: принимает ТОЛЬКО текст задания и текст/расшифровку ученика
 * (ст. 16 закона РК о ПД — никаких имён и контактов в AI).
 * Провайдер — по AI_PROVIDER и ключам (src/features/ai/provider.ts): по умолчанию OpenAI.
 * Без ключей возвращает детерминированную демо-оценку (model "demo").
 * model в результате — «провайдер:модель» (openai:gpt-6.2-sol).
 */

export type WritingTaskType = "task1" | "task2";
/** lang — язык текста разбора (summary, strengths, improvements, issue). Сохраняется в feedback.lang. */
export type GradeResult = { body: FeedbackBody; model: string; lang: Lang };

/**
 * Строка для user-сообщения: на каком языке писать разбор. Сам system-промпт
 * (рубрика) статичен и кэшируется, поэтому язык передаётся здесь.
 */
export function languageLine(lang: Lang = "ru") {
  return lang === "kk"
    ? "Feedback language: KAZAKH (kk). Write summary, strengths, improvements and every comment \"issue\" in Kazakh. Quotes stay exactly as in the student's text; suggestions stay in English."
    : "Feedback language: RUSSIAN (ru).";
}

const commentSchema = z.object({
  quote: z.string(),
  issue: z.string(),
  suggestion: z.string(),
  criterion: z.string(),
});

const common = {
  summary: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  comments: z.array(commentSchema),
};

const WritingOut = z.object({
  criteria: z.object({ task: z.number(), CC: z.number(), LR: z.number(), GRA: z.number() }),
  ...common,
});

const SpeakingOut = z.object({
  criteria: z.object({ FC: z.number(), LR: z.number(), GRA: z.number(), P: z.number() }),
  ...common,
});

const MIN_WORDS: Record<WritingTaskType, number> = { task1: 150, task2: 250 };

/** Цитата должна быть точной подстрокой текста. Мягко чиним пробелы/регистр, иначе выбрасываем. */
export function anchorComments(text: string, comments: z.infer<typeof commentSchema>[], keys: string[]): InlineComment[] {
  const out: InlineComment[] = [];
  const seen = new Set<string>();
  for (const c of comments) {
    let quote = c.quote.trim().replace(/^["“«']|["”»']$/g, "");
    if (!quote) continue;
    if (!text.includes(quote)) {
      const pattern = quote
        .split(/\s+/)
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("\\s+");
      const m = new RegExp(pattern, "i").exec(text);
      if (!m) continue;
      quote = m[0];
    }
    if (seen.has(quote)) continue;
    seen.add(quote);
    out.push({
      quote,
      issue: c.issue.trim(),
      ...(c.suggestion.trim() ? { suggestion: c.suggestion.trim() } : {}),
      ...(keys.includes(c.criterion) ? { criterion: c.criterion } : {}),
    });
  }
  return out;
}

function clean(xs: string[]) {
  return xs.map((s) => s.trim()).filter(Boolean);
}

/** Сначала основная модель; при невалидном ответе/отказе — сильная модель того же провайдера. */
async function withEscalation<T>(provider: AiProvider, run: (model: string) => Promise<T>): Promise<T> {
  try {
    return await run(modelFor(provider, "grading"));
  } catch (e) {
    // Ошибки API (сеть, лимиты, 4xx) не лечатся сменой модели — пробрасываем.
    if (isApiError(e)) throw e;
    return run(modelFor(provider, "gradingHard"));
  }
}

export async function gradeWriting(input: { task: WritingTaskType; prompt: string; text: string; lang?: Lang }): Promise<GradeResult> {
  const text = input.text.trim();
  const words = countWords(text);
  const lang = input.lang ?? "ru";
  const provider = aiProvider();
  if (!provider) return demoWriting(input.task, text, words, lang);

  const taskKey = input.task === "task1" ? "TA" : "TR";
  const user = [
    `Task type: Writing ${input.task === "task1" ? "Task 1" : "Task 2"} (minimum ${MIN_WORDS[input.task]} words).`,
    `Word count of the response (computed by us): ${words}.`,
    languageLine(lang),
    "",
    "<task_prompt>",
    (input.prompt || "(prompt not provided)").trim(),
    "</task_prompt>",
    "",
    "<student_text>",
    text,
    "</student_text>",
  ].join("\n");

  return withEscalation(provider, async (model) => {
    const { data, model: used } = await structuredCall({
      provider,
      model,
      system: WRITING_SYSTEM,
      user,
      schema: WritingOut,
      schemaName: "writing_feedback",
      cacheKey: "fast-grading-writing",
    });
    const criteria: Record<string, number> = {
      [taskKey]: clampCriterion(data.criteria.task),
      CC: clampCriterion(data.criteria.CC),
      LR: clampCriterion(data.criteria.LR),
      GRA: clampCriterion(data.criteria.GRA),
    };
    // Страховка к рубрике: очень короткий текст не может получить высокий балл за выполнение задания.
    if (words < MIN_WORDS[input.task] * 0.5) criteria[taskKey] = Math.min(criteria[taskKey], 4);
    const comments = anchorComments(
      text,
      data.comments.map((c) => ({ ...c, criterion: c.criterion === "task" ? taskKey : c.criterion })),
      Object.keys(criteria),
    );
    return {
      model: used,
      lang,
      body: {
        criteria,
        overall: overallFromCriteria(criteria),
        summary: data.summary.trim(),
        strengths: clean(data.strengths),
        improvements: clean(data.improvements),
        comments,
      },
    };
  });
}

export type SpeakingInput = {
  /** Вопросы/карточка части; для домашки — инструкции задания. */
  prompt: string;
  part?: 1 | 2 | 3;
  /** Расшифровка; null — распознавание не подключено. */
  transcript: string | null;
  metrics?: SpeechMetrics;
  /** Язык разбора; по умолчанию русский. */
  lang?: Lang;
};

/** Ответ на почти пустую запись — без запроса к AI. */
const EMPTY_SPEECH: Record<Lang, { summary: string; improvement: string }> = {
  ru: {
    summary: "В записи почти нет речи на английском — оценить ответ невозможно. Проверьте микрофон и запишите ответ заново.",
    improvement: "Запишите полный ответ: в Part 2 говорите 1–2 минуты.",
  },
  // ⚠ Вычитать носителю казахского.
  kk: {
    summary: "Жазбада ағылшынша сөйлеу жоқтың қасы — жауапты бағалау мүмкін емес. Микрофонды тексеріп, жауапты қайта жазыңыз.",
    improvement: "Толық жауап жазып беріңіз: Part 2-де 1–2 минут сөйлеңіз.",
  },
};

function metricsLine(m?: SpeechMetrics) {
  if (!m) return "Speech metrics: not available.";
  const parts = [
    m.durationSec != null && `duration ${Math.round(m.durationSec)} s`,
    m.wordsPerMinute != null && `${m.wordsPerMinute} words per minute`,
    m.longPauses != null && `${m.longPauses} pauses longer than 2 s`,
    m.fillers != null && `${m.fillers} filler words`,
    m.pronunciation != null && `external pronunciation score ${m.pronunciation}/100`,
  ].filter(Boolean);
  return parts.length ? `Speech metrics: ${parts.join(", ")}.` : "Speech metrics: not available.";
}

export async function gradeSpeaking(input: SpeakingInput): Promise<GradeResult> {
  const transcript = input.transcript?.trim() ?? "";
  const lang = input.lang ?? "ru";
  const provider = aiProvider();
  if (!provider || !input.transcript) return demoSpeaking(input.transcript, { noStt: !input.transcript, lang });
  if (countWords(transcript) < 5) {
    // Почти пустая запись: не тратим запрос, оцениваем минимально и честно.
    const criteria = { FC: 1, LR: 1, GRA: 1, P: 1 };
    return {
      model: "rule",
      lang,
      body: {
        criteria,
        overall: 1,
        summary: EMPTY_SPEECH[lang].summary,
        strengths: [],
        improvements: [EMPTY_SPEECH[lang].improvement],
        comments: [],
        transcript: transcript || "—",
      },
    };
  }

  const user = [
    `Test part: ${input.part ? `Part ${input.part}` : "homework speaking task"}.`,
    metricsLine(input.metrics),
    languageLine(lang),
    "",
    "<task_prompt>",
    (input.prompt || "(prompt not provided)").trim(),
    "</task_prompt>",
    "",
    "<student_text>",
    transcript,
    "</student_text>",
  ].join("\n");

  return withEscalation(provider, async (model) => {
    const { data, model: used } = await structuredCall({
      provider,
      model,
      system: SPEAKING_SYSTEM,
      user,
      schema: SpeakingOut,
      schemaName: "speaking_feedback",
      cacheKey: "fast-grading-speaking",
    });
    const criteria: Record<string, number> = {
      FC: clampCriterion(data.criteria.FC),
      LR: clampCriterion(data.criteria.LR),
      GRA: clampCriterion(data.criteria.GRA),
      // Без внешнего API произношения — не выше 7 (см. рубрику).
      P: input.metrics?.pronunciation != null ? clampCriterion(data.criteria.P) : Math.min(7, clampCriterion(data.criteria.P)),
    };
    return {
      model: used,
      lang,
      body: {
        criteria,
        overall: overallFromCriteria(criteria),
        summary: data.summary.trim(),
        strengths: clean(data.strengths),
        improvements: clean(data.improvements),
        comments: anchorComments(transcript, data.comments, Object.keys(criteria)),
        transcript,
      },
    };
  });
}

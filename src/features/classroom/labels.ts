import type { AssignmentKind, AttendanceStatus, Program, Role, SubmissionStatus } from "@/lib/db/schema";

export const PROGRAM_LABEL: Record<Program, string> = {
  ielts: "IELTS",
  sat: "SAT",
  general: "General English",
};

export const KIND_LABEL: Record<AssignmentKind, string> = {
  writing_task1: "Writing Task 1",
  writing_task2: "Writing Task 2",
  speaking: "Speaking",
  file: "Файл",
  test: "Пробный тест",
};

/** Минимум слов по формату экзамена. */
export const MIN_WORDS: Partial<Record<AssignmentKind, number>> = {
  writing_task1: 150,
  writing_task2: 250,
};

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  present: "Был",
  late: "Опоздал",
  absent: "Не был",
  excused: "Уваж. причина",
};

export const SUBMISSION_LABEL: Record<SubmissionStatus, string> = {
  submitted: "Сдано",
  ai_drafted: "На проверке",
  reviewed: "Проверено",
};

export const FEEDBACK_STATUS_LABEL = {
  pending: "AI пишет черновик",
  draft: "Черновик AI",
  failed: "AI не справился",
  published: "Опубликовано",
} as const;

export const INVITE_ROLES: Role[] = ["student", "parent", "teacher", "admin"];

/** Критерии IELTS: подписи для формы проверки. */
export const CRITERION_LABEL: Record<string, string> = {
  TA: "TA · выполнение задания",
  TR: "TR · ответ на вопрос",
  CC: "CC · связность",
  LR: "LR · лексика",
  GRA: "GRA · грамматика",
  FC: "FC · беглость",
  P: "P · произношение",
};

const CRITERIA_ORDER = ["TA", "TR", "CC", "LR", "GRA", "FC", "P"];

/** Критерии в порядке бланка IELTS, неизвестные — в конце. */
export function sortCriteria(keys: string[]) {
  const rank = (k: string) => (CRITERIA_ORDER.includes(k) ? CRITERIA_ORDER.indexOf(k) : 99);
  return [...keys].sort((a, b) => rank(a) - rank(b));
}

export function defaultCriteria(kind: "writing_task1" | "writing_task2" | "speaking" | "writing" | string): string[] {
  if (kind === "speaking") return ["FC", "LR", "GRA", "P"];
  if (kind === "writing_task1") return ["TA", "CC", "LR", "GRA"];
  return ["TR", "CC", "LR", "GRA"];
}

export function countWords(text: string) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function pct(part: number, total: number) {
  return total ? Math.round((part / total) * 100) : null;
}

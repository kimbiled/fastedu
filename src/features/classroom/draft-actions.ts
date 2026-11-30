"use server";

import { getState, type Stored } from "@/lib/user-state";
import { requireSchoolAccess, STAFF } from "@/lib/tenant";
import { staffFeedback } from "./access";

/**
 * Черновик текущего пользователя по ключу draft:… — для форм, которые
 * загружают его на клиенте (страницы не передают черновик пропсом).
 * getState сам ограничен текущим пользователем из сессии.
 */
export async function loadDraftAction(key: string): Promise<Stored<unknown> | null> {
  if (typeof key !== "string" || !key.startsWith("draft:")) return null;
  return getState<unknown>(key);
}

/**
 * Текст эссе, к которому относится проверка, — чтобы редактор проверки мог
 * подсветить цитаты комментариев. Права те же, что у страницы проверки.
 */
export async function loadReviewEssayAction(slug: string, feedbackId: string): Promise<string | null> {
  const ctx = await requireSchoolAccess(slug, STAFF);
  const found = await staffFeedback(ctx, feedbackId);
  if (!found) return null;
  if (found.submission) return found.submission.text ?? null;
  if (found.attempt) {
    const [section, partId = ""] = (found.feedback.target ?? "").split(".");
    if (section !== "writing") return null;
    const answer = (found.attempt.answers as Record<string, unknown>)[partId];
    return typeof answer === "string" ? answer : null;
  }
  return null;
}

import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Текущая сессия (кэш на один запрос). */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Требует входа. На поддомене школы "/login" — это вход в кабинет этой школы. */
export async function requireUser(loginPath = "/login") {
  const session = await getSession();
  if (!session) redirect(loginPath);
  return session;
}

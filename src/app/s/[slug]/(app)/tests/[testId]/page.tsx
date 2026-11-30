import type { Metadata } from "next";
import { schoolCtx } from "@/features/mock/access";
import { TestIntro } from "@/features/mock/ui/TestIntro";

export const metadata: Metadata = { title: "Пробный экзамен" };

export default async function SchoolTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; testId: string }>;
  searchParams: Promise<{ assignment?: string | string[] }>;
}) {
  const [{ slug, testId }, sp] = await Promise.all([params, searchParams]);
  const ctx = await schoolCtx(slug);
  const assignment = typeof sp.assignment === "string" ? sp.assignment : undefined;
  return <TestIntro ctx={ctx} testId={testId} assignmentId={assignment} />;
}

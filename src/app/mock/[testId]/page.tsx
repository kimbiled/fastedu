import type { Metadata } from "next";
import { rootCtx } from "@/features/mock/access";
import { TestIntro } from "@/features/mock/ui/TestIntro";

export const metadata: Metadata = { title: "Пробный экзамен", robots: { index: false } };

export default async function MockTestPage({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const ctx = await rootCtx(`/mock/${testId}`);
  return <TestIntro ctx={ctx} testId={testId} />;
}

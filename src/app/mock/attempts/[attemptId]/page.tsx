import type { Metadata } from "next";
import { rootCtx } from "@/features/mock/access";
import { AttemptScreen } from "@/features/mock/ui/AttemptScreen";

export const metadata: Metadata = { title: "Попытка", robots: { index: false } };

export default async function MockAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const ctx = await rootCtx(`/mock/attempts/${attemptId}`);
  return <AttemptScreen ctx={ctx} attemptId={attemptId} />;
}

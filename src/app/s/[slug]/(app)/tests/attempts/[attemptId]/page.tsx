import type { Metadata } from "next";
import { schoolCtx } from "@/features/mock/access";
import { AttemptScreen } from "@/features/mock/ui/AttemptScreen";

export const metadata: Metadata = { title: "Попытка" };

export default async function SchoolAttemptPage({ params }: { params: Promise<{ slug: string; attemptId: string }> }) {
  const { slug, attemptId } = await params;
  const ctx = await schoolCtx(slug);
  return <AttemptScreen ctx={ctx} attemptId={attemptId} />;
}

import type { Metadata } from "next";
import { schoolCtx } from "@/features/mock/access";
import { Catalog } from "@/features/mock/ui/Catalog";

export const metadata: Metadata = { title: "Пробные экзамены" };

export default async function SchoolTestsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await schoolCtx(slug);
  return <Catalog ctx={ctx} />;
}

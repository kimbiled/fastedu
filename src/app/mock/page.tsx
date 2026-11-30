import type { Metadata } from "next";
import { rootCtx } from "@/features/mock/access";
import { Catalog } from "@/features/mock/ui/Catalog";

export const metadata: Metadata = { title: "Пробные экзамены", robots: { index: false } };

export default async function MockCatalogPage() {
  const ctx = await rootCtx("/mock");
  return <Catalog ctx={ctx} />;
}

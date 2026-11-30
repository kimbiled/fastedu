import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TRADEMARK_NOTE } from "@/config/platform";
import { studentSignup as copy } from "@/content/platform";
import { AsideList, AuthSection, PublicPage } from "@/features/auth/chrome";
import { safeNext } from "@/features/auth/schemas";
import { StudentSignupForm } from "@/features/auth/StudentSignupForm";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Регистрация ученика",
  description: "Аккаунт для пробных экзаменов: попытки, разборы заданий и AI-разбор Writing и Speaking.",
};

export default async function StudentSignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next, "/mock");
  if (await getSession()) redirect(target);
  return (
    <PublicPage>
      <AuthSection
        marker="Регистрация"
        title={copy.title}
        lede={copy.lede}
        aside={
          <>
            <AsideList items={copy.aside} />
            <p className="mt-6 text-micro text-muted-paper">{TRADEMARK_NOTE}</p>
          </>
        }
      >
        <StudentSignupForm next={next ? target : undefined} />
      </AuthSection>
    </PublicPage>
  );
}

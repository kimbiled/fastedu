import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginCopy as copy } from "@/content/platform";
import { AuthSection, PublicPage } from "@/features/auth/chrome";
import { LoginForm } from "@/features/auth/LoginForm";
import { safeNext } from "@/features/auth/schemas";
import { FormFootLink } from "@/features/auth/ui";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Вход",
  description: "Вход по номеру телефона или по почте.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next, "/mock");
  if (await getSession()) redirect(target);
  const signupHref = next ? `/signup/student?next=${encodeURIComponent(target)}` : "/signup";
  return (
    <PublicPage>
      <AuthSection
        marker="Вход"
        title={copy.title}
        lede={copy.lede}
        aside={
          <p className="mt-8 border-t border-rule-paper pt-5 text-small text-muted-paper">
            Кабинет вашей школы открывается по её адресу — входите там, по ссылке от школы.
          </p>
        }
      >
        <LoginForm
          where="root"
          next={next ? target : undefined}
          footer={<FormFootLink text="Нет аккаунта?" href={signupHref} label="Зарегистрироваться" />}
        />
      </AuthSection>
    </PublicPage>
  );
}

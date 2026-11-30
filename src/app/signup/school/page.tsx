import type { Metadata } from "next";
import { PLATFORM_NAME } from "@/config/platform";
import { schoolSignup as copy } from "@/content/platform";
import { AsideList, AuthSection, PublicPage } from "@/features/auth/chrome";
import { SchoolSignupForm } from "@/features/auth/SchoolSignupForm";

export const metadata: Metadata = {
  title: { absolute: `Подключить школу — ${PLATFORM_NAME}` },
  description: "Пилот на 14 дней: кабинет учебного центра на своём поддомене.",
};

export default function SchoolSignupPage() {
  return (
    <PublicPage brand={PLATFORM_NAME} brandHref="/schools">
      <AuthSection
        marker="Подключение"
        title={copy.title}
        lede={copy.lede}
        aside={<AsideList items={copy.aside} />}
      >
        <SchoolSignupForm />
      </AuthSection>
    </PublicPage>
  );
}

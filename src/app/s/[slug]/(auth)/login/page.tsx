import { loginCopy as copy } from "@/content/platform";
import { AuthSection } from "@/features/auth/chrome";
import { LoginForm } from "@/features/auth/LoginForm";
import { normalizePhone, safeNext } from "@/features/auth/schemas";
import { FormNotice } from "@/features/auth/ui";
import { getSession } from "@/lib/session";
import { getMembership, getSchoolBySlug } from "@/lib/tenant";
import { notFound, redirect } from "next/navigation";

export default async function SchoolLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ new?: string; email?: string; phone?: string; next?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const school = await getSchoolBySlug(slug);
  if (!school) notFound();

  const next = safeNext(sp.next, "/");
  const session = await getSession();
  const member = session ? await getMembership(school.id, session.user.id) : undefined;
  if (member) redirect(next);

  const defaultPhone = sp.phone ? (normalizePhone(sp.phone) ?? undefined) : undefined;
  const notice =
    session && !member ? (
      <FormNotice>{copy.school.notMember}</FormNotice>
    ) : sp.new === "1" ? (
      <FormNotice tone="success">{copy.school.created}</FormNotice>
    ) : null;

  return (
    <AuthSection
      marker="Вход"
      title={
        <>
          Вход в кабинет
          <span className="mt-2 block text-muted-paper">{school.name}</span>
        </>
      }
      lede={copy.school.lede}
      aside={
        <p className="mt-8 border-t border-rule-paper pt-5 text-small text-muted-paper">{copy.school.noAccount}</p>
      }
    >
      <LoginForm
        where="school"
        next={sp.next ? next : undefined}
        initial={defaultPhone ? "phone" : "email"}
        defaultEmail={sp.email}
        defaultPhone={defaultPhone}
        notice={notice}
      />
    </AuthSection>
  );
}

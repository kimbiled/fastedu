import Link from "next/link";
import { joinAccept, joinSignin, joinSignup } from "@/features/auth/actions";
import { AuthSection } from "@/features/auth/chrome";
import { JoinAccept, JoinGuest } from "@/features/auth/JoinForms";
import { INVITE_ERRORS, consentGaps, loadInvite } from "@/features/auth/server";
import { paperLink } from "@/features/auth/ui";
import { getSession } from "@/lib/session";
import { getMembership, ROLE_LABEL } from "@/lib/tenant";
import type { Role } from "@/lib/db/schema";

const ROLE_WHO: Record<Role, string> = {
  owner: "владельцем",
  admin: "администратором",
  teacher: "преподавателем",
  student: "учеником",
  parent: "родителем ученика",
};

export default async function JoinPage({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { slug, code } = await params;
  const session = await getSession();
  const inv = await loadInvite(slug, code, session?.user.id);

  if (!inv.ok) {
    return (
      <AuthSection marker="Приглашение" title="Приглашение недействительно" lede={INVITE_ERRORS[inv.reason]}>
        <p className="text-small text-muted-paper">
          Уже состоите в школе?{" "}
          <Link href="/login" className={paperLink}>
            Войти
          </Link>
        </p>
      </AuthSection>
    );
  }

  const { invite, school, groupName } = inv;
  const role = invite.role;
  const member = session ? await getMembership(school.id, session.user.id) : undefined;

  const lede = (
    <>
      {school.name} приглашает вас {ROLE_WHO[role]}
      {groupName ? <> в группу «{groupName}»</> : null}.
    </>
  );
  const facts = (
    <dl className="mt-8 border-t border-rule-paper text-small">
      <div className="flex gap-4 border-b border-rule-paper py-3">
        <dt className="w-24 shrink-0 text-muted-paper">Школа</dt>
        <dd>{school.name}</dd>
      </div>
      <div className="flex gap-4 border-b border-rule-paper py-3">
        <dt className="w-24 shrink-0 text-muted-paper">Роль</dt>
        <dd>{ROLE_LABEL[role]}</dd>
      </div>
      {groupName ? (
        <div className="flex gap-4 border-b border-rule-paper py-3">
          <dt className="w-24 shrink-0 text-muted-paper">Группа</dt>
          <dd>{groupName}</dd>
        </div>
      ) : null}
      {invite.expiresAt ? (
        <div className="flex gap-4 border-b border-rule-paper py-3">
          <dt className="w-24 shrink-0 text-muted-paper">Действует до</dt>
          <dd className="tnum">{invite.expiresAt.toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty" })}</dd>
        </div>
      ) : null}
    </dl>
  );

  let body: React.ReactNode;
  if (session) {
    const gaps = await consentGaps(session.user.id, role);
    body = (
      <JoinAccept
        action={joinAccept.bind(null, code)}
        gaps={gaps}
        who={
          <p className="text-small text-muted-paper">
            Вы вошли как <span className="text-ink">{session.user.name}</span>.
            {member ? " Вы уже состоите в этой школе — приглашение добавит то, что в нём указано (например, группу)." : null}
          </p>
        }
      />
    );
  } else {
    body = (
      <JoinGuest
        student={role === "student"}
        signup={joinSignup.bind(null, code)}
        signin={joinSignin.bind(null, code)}
      />
    );
  }

  return (
    <AuthSection marker="Приглашение" title="Приглашение в школу" lede={lede} aside={facts}>
      {body}
    </AuthSection>
  );
}

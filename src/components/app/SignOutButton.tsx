"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ to = "/login", className }: { to?: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className ?? "inline-flex min-h-10 items-center text-small text-muted transition-colors duration-150 hover:text-chalk"}
      onClick={async () => {
        await authClient.signOut();
        router.push(to);
        router.refresh();
      }}
    >
      Выйти
    </button>
  );
}

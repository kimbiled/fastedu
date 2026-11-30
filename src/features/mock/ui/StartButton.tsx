"use client";

import { useFormStatus } from "react-dom";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 px-5 text-small font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

export function StartButton({ children, primary }: { children: React.ReactNode; primary?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${base} ${primary ? "bg-blue text-white hover:bg-blue-deep" : "border border-rule-strong bg-ink-2 text-chalk hover:border-chalk"}`}
    >
      {pending ? "Создаём попытку…" : children}
    </button>
  );
}

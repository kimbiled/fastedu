"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";

type Theme = "paper" | "board";

/** Меню профиля: имя, роль, тема, дополнительные пункты (тур), «Выйти». */
export function ProfileMenu({
  name,
  role,
  theme,
  extra,
  signOutTo = "/login",
}: {
  name?: string;
  role?: string;
  theme: Theme;
  extra?: ReactNode;
  signOutTo?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initials = (name ?? "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div ref={box} className="relative flex items-stretch">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Профиль: ${name ?? ""}`}
        onClick={() => setOpen((x) => !x)}
        className="flex items-center gap-3 px-4 text-small transition-colors duration-150 hover:bg-ink-2 aria-expanded:bg-ink-2 sm:px-5"
      >
        <span aria-hidden className="tnum inline-flex size-8 items-center justify-center bg-chalk font-[family-name:var(--font-display)] text-micro font-bold text-ink">
          {initials}
        </span>
        <span className="hidden min-w-0 text-left leading-tight md:block">
          <span className="block max-w-48 truncate">{name}</span>
          {role ? <span className="block text-micro text-muted">{role}</span> : null}
        </span>
        <svg aria-hidden viewBox="0 0 16 16" className="hidden size-3 text-muted md:block">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      {open ? (
        <div
          id={id}
          className="absolute top-full right-0 z-[70] w-72 border border-rule-strong bg-ink-2 text-chalk"
        >
          <div className="border-b border-rule px-4 py-3">
            <div className="truncate text-small font-medium">{name}</div>
            {role ? <div className="text-micro text-muted">{role}</div> : null}
          </div>
          <div className="border-b border-rule px-4 py-3">
            <div className="mb-2 text-micro text-muted">Тема</div>
            <ThemeToggle initial={theme} />
          </div>
          {extra ? <div className="border-b border-rule px-4 py-2">{extra}</div> : null}
          <div className="px-4 py-2">
            <SignOutButton to={signOutTo} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/** Ссылка навигации, помечающая текущий раздел через aria-current. */
export function NavLink({ href, ...p }: ComponentProps<typeof Link> & { href: string }) {
  const path = usePathname() ?? "/";
  // На поддомене pathname — «/groups», а при прямом доступе — «/s/<slug>/groups»
  const clean = path.replace(/^\/s\/[^/]+/, "") || "/";
  const active = href === "/" ? clean === "/" : clean === href || clean.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? "page" : undefined} {...p} />;
}

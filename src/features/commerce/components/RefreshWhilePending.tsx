"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Пока заказ ждёт оплаты в приложении банка — перерисовывать страницу раз в 5 секунд (до 10 минут). */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      if (Date.now() - started > 10 * 60_000) return clearInterval(t);
      router.refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}

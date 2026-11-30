"use client";

import { useState, useTransition } from "react";
import { Button, Notice } from "@/components/app/ui";

/** «Оплатить (демо)»: имитирует уведомление провайдера и ведёт к началу экзамена. */
export function PayDemoButton({ action }: { action: () => Promise<{ redirectTo?: string; error?: string }> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  return (
    <div className="grid gap-3">
      <Button
        tone="lime"
        disabled={pending || leaving}
        onClick={() =>
          start(async () => {
            const r = await action();
            if (r.redirectTo) {
              setLeaving(true);
              window.location.assign(r.redirectTo);
            } else setError(r.error ?? "Не получилось");
          })
        }
        className="w-full sm:w-auto"
      >
        {pending || leaving ? "Проводим оплату…" : "Оплатить (демо)"}
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import { TOUR_EVENT } from "./TourClient";

/**
 * Пункт меню «Пройти тур заново» (например, в menuExtra у ProfileMenu).
 * Открывает тур текущей страницы через TourClient, смонтированный в layout.
 */
export function TourMenuItem({ className, children = "Пройти тур заново" }: { className?: string; children?: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}>
      {children}
    </button>
  );
}

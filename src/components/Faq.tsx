"use client";

import { useState } from "react";
import { faq } from "@/content/site";
import { H2, Plus, Row } from "./primitives";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <Row id="faq" marker="FAQ" tone="ink">
      <div className="grid grid-cols-1 gap-x-16 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div>
          <H2>{faq.title}</H2>
        </div>

        <div className="mt-10 border-t border-rule lg:mt-0">
          {faq.items.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={item.q} className="border-b border-rule">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    id={`faq-button-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-start justify-between gap-6 py-5 text-left transition-colors duration-150 hover:text-chalk"
                  >
                    <span className={`text-[1.02rem] leading-snug ${isOpen ? "text-chalk" : "text-muted"}`}>
                      {item.q}
                    </span>
                    <span className={`mt-1 shrink-0 ${isOpen ? "text-lime" : "text-muted"}`}>
                      <Plus open={isOpen} />
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-panel-${i}`}
                  role="region"
                  aria-labelledby={`faq-button-${i}`}
                  hidden={!isOpen}
                  className="grid"
                >
                  <p className="u-body pb-6 pr-10 text-[0.98rem] text-muted">{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Row>
  );
}

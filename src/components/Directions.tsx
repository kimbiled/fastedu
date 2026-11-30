"use client";

import { useState } from "react";
import { directions, wa, waLink, type Direction } from "@/content/site";
import { Arrow, H2, Row, RuledList } from "./primitives";
import { Modal } from "./Modal";

export function Directions() {
  const [active, setActive] = useState<Direction | null>(null);

  return (
    <Row id="directions" marker="Направления" tone="ink2">
      <H2>Выберите свою цель</H2>

      <div className="mt-12 border-t border-rule">
        {directions.map((d) => (
          <article key={d.id} className="group border-b border-rule">
            <div className="grid grid-cols-1 gap-x-10 gap-y-6 py-9 lg:grid-cols-[minmax(0,7rem)_minmax(0,1fr)_minmax(0,20rem)]">
              <div>
                <span className="u-display block text-h3 leading-none">{d.name}</span>
                <span className="u-label mt-3 block text-muted">{d.kind}</span>
              </div>

              <div>
                <p className="u-body text-lead">{d.summary}</p>
                <ul className="mt-5 flex flex-wrap gap-x-2 gap-y-2">
                  {d.parts.map((p) => (
                    <li key={p} className="border border-rule-strong px-3 py-1.5 text-micro text-muted">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={(e) => {
                    // Safari не фокусирует <button> по клику, поэтому делаем это сами:
                    // модалка запоминает активный элемент, чтобы вернуть фокус при закрытии.
                    e.currentTarget.focus();
                    setActive(d);
                  }}
                  className="u-label inline-flex items-center gap-3 border border-rule-strong px-5 py-3.5 text-chalk transition-colors duration-150 ease-[var(--ease-out)] hover:border-blue hover:bg-blue"
                >
                  {d.cta}
                  <Arrow />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal open={active !== null} onClose={() => setActive(null)} labelledBy="direction-title">
        {active && (
          <div>
            <div className="border-b border-rule px-6 py-8 pr-14 sm:px-10">
              <h3 id="direction-title" className="u-display text-[clamp(1.8rem,5vw,2.6rem)]">
                {active.name}
              </h3>
              <p className="u-label mt-4 text-muted">{active.kind}</p>
            </div>
            <div className="px-6 py-8 sm:px-10">
              {active.detail.map((p) => (
                <p key={p} className="u-body mb-4 text-muted last:mb-0">
                  {p}
                </p>
              ))}
              <p className="u-label mt-8 text-muted">В программе</p>
              <RuledList className="mt-3" items={active.parts.map((p) => <span key={p}>{p}</span>)} />
              <a
                href="#lead"
                onClick={() => setActive(null)}
                className="u-label mt-8 inline-flex w-full items-center justify-between gap-3 bg-blue px-6 py-4 text-chalk transition-colors duration-150 hover:bg-[#3350ff] sm:w-auto"
              >
                Записаться на диагностику
                <Arrow />
              </a>
              <a
                href={waLink(wa.direction(active.name))}
                target="_blank"
                rel="noopener noreferrer"
                className="u-label mt-3 inline-flex w-full items-center justify-between gap-3 border border-rule-strong px-6 py-4 text-chalk transition-colors duration-150 hover:border-chalk sm:ml-3 sm:w-auto"
              >
                Спросить в WhatsApp
                <Arrow />
              </a>
            </div>
          </div>
        )}
      </Modal>
    </Row>
  );
}

"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Markdown } from "./Markdown";

/**
 * Текст Reading с маркером, как на компьютерном IELTS: выделили фрагмент —
 * «Выделить»; нажали на выделенное — «Снять». Только в этом браузере
 * (localStorage по попытке и тексту), на сервер не уходит.
 *
 * Метки — смещения в textContent контейнера, поэтому переживают перерисовку
 * и переключение текстов. Markdown внутри мемоизирован: React его не
 * перерисовывает, и вставленные <mark> ему не мешают.
 */

type Span = [number, number];

// Маленькое хранилище поверх localStorage: useSyncExternalStore читает его без эффектов
const listeners = new Set<() => void>();
const memory = new Map<string, string>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? "[]";
  } catch {
    return memory.get(key) ?? "[]";
  }
};
const parse = (raw: string): Span[] => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => Array.isArray(x) && x.length === 2) : [];
  } catch {
    return [];
  }
};
const store = (key: string, spans: Span[]) => {
  const raw = JSON.stringify(spans);
  memory.set(key, raw);
  try {
    localStorage.setItem(key, raw);
  } catch {
    /* приватный режим — маркер живёт до перезагрузки */
  }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

function merge(spans: Span[]): Span[] {
  const s = [...spans].filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Span[] = [];
  for (const [a, b] of s) {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

function offsetOf(root: HTMLElement, node: Node, offset: number) {
  const r = document.createRange();
  r.setStart(root, 0);
  r.setEnd(node, offset);
  return r.toString().length;
}

function paint(root: HTMLElement, spans: Span[]) {
  root.querySelectorAll("mark.hl").forEach((m) => m.replaceWith(...Array.from(m.childNodes)));
  if (!spans.length) return;
  const nodes: { node: Text; start: number }[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0;
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n as Text;
    nodes.push({ node: t, start: pos });
    pos += t.length;
  }
  for (const { node, start } of nodes) {
    const end = start + node.length;
    const local = spans
      .filter(([a, b]) => a < end && b > start)
      .map(([a, b]) => [Math.max(a, start) - start, Math.min(b, end) - start] as Span)
      .reverse();
    for (const [a, b] of local) {
      if (b < node.length) node.splitText(b);
      const mid = a > 0 ? node.splitText(a) : node;
      const mark = document.createElement("mark");
      mark.className = "hl";
      mid.replaceWith(mark);
      mark.appendChild(mid);
    }
  }
}

const Text = memo(function Text({ text }: { text: string }) {
  return <Markdown text={text} className="max-w-[68ch] text-body leading-[1.7]" />;
});

type Tool = { x: number; y: number; span: Span; mode: "add" | "remove" };

export function PassageText({ storageKey, text }: { storageKey: string; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const raw = useSyncExternalStore(subscribe, () => read(storageKey), () => "[]");
  const spans = useMemo(() => parse(raw), [raw]);
  const [tool, setTool] = useState<Tool | null>(null);

  useEffect(() => {
    if (ref.current) paint(ref.current, spans);
  }, [spans]);

  const commit = useCallback(
    (next: Span[]) => store(storageKey, merge(next)),
    [storageKey],
  );

  // Выделение мышью или пальцем → плашка «Выделить» над ним
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const onSel = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const root = ref.current;
        const sel = document.getSelection();
        if (!root || !sel || sel.isCollapsed || !sel.rangeCount) return;
        const r = sel.getRangeAt(0);
        if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return;
        const a = offsetOf(root, r.startContainer, r.startOffset);
        const b = offsetOf(root, r.endContainer, r.endOffset);
        if (b - a < 1) return;
        const rect = r.getBoundingClientRect();
        setTool({ x: rect.left + rect.width / 2, y: rect.top, span: [a, b], mode: "add" });
      }, 180);
    };
    document.addEventListener("selectionchange", onSel);
    return () => {
      clearTimeout(t);
      document.removeEventListener("selectionchange", onSel);
    };
  }, []);

  // Плашка исчезает при прокрутке и по Esc
  useEffect(() => {
    if (!tool) return;
    const hide = () => setTool(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    window.addEventListener("scroll", hide, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("keydown", key);
    };
  }, [tool]);

  function onClick(e: React.MouseEvent) {
    const root = ref.current;
    const m = (e.target as HTMLElement).closest("mark.hl");
    if (!root || !m) return;
    const sel = document.getSelection();
    if (sel && !sel.isCollapsed) return;
    const a = offsetOf(root, m, 0);
    const rect = m.getBoundingClientRect();
    setTool({ x: rect.left + rect.width / 2, y: rect.top, span: [a, a + (m.textContent?.length ?? 0)], mode: "remove" });
  }

  function act() {
    if (!tool) return;
    const [a, b] = tool.span;
    if (tool.mode === "add") commit([...spans, [a, b]]);
    else commit(spans.filter(([x, y]) => !(x < b && y > a)));
    document.getSelection()?.removeAllRanges();
    setTool(null);
  }

  return (
    <div>
      <div ref={ref} onClick={onClick}>
        <Text text={text} />
      </div>
      {spans.length ? (
        <button type="button" onClick={() => commit([])} className="mt-6 text-micro text-muted underline underline-offset-4 hover:text-chalk">
          Стереть все выделения ({spans.length})
        </button>
      ) : null}
      {tool ? (
        <div
          className="fixed z-[95] -translate-x-1/2 -translate-y-full border border-rule-strong bg-ink-2 p-1"
          style={{ left: Math.max(70, Math.min(tool.x, window.innerWidth - 70)), top: Math.max(56, tool.y - 6) }}
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={act}
            className="inline-flex min-h-9 items-center gap-2 px-3 text-small font-medium hover:bg-surface-2"
          >
            <span aria-hidden className="size-3 bg-[var(--color-mark)] outline outline-1 outline-rule-strong" />
            {tool.mode === "add" ? "Выделить" : "Снять выделение"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

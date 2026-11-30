"use client";

import { useCallback, useEffect, useMemo, useState, type RefObject } from "react";

/**
 * Связь комментариев проверки с текстом эссе на странице.
 *
 * Эссе рисует страница (серверный компонент) одним текстовым узлом. Мы находим
 * этот узел по точному совпадению текста и подсвечиваем цитаты через CSS Custom
 * Highlight API — DOM, которым владеет React, не меняется.
 *  — клик по подсвеченной цитате → onPick(i) (редактор прокручивает к комментарию);
 *  — scrollToQuote(i) → прокрутка эссе к цитате и активная подсветка;
 *  — selection — выделенный в эссе фрагмент для «+ Комментарий к выделенному».
 * Если узел не найден (страница рисует текст иначе), linked = false и редактор
 * показывает собственную копию текста с пометками.
 */

export type QuoteSpan = { start: number; end: number } | null;

export const HL_ALL = "fe-quote";
export const HL_ACTIVE = "fe-quote-active";

/** Где цитата в тексте: сначала точное совпадение, потом без учёта регистра и лишних пробелов. */
export function locateQuote(text: string, quote: string): QuoteSpan {
  const q = quote.trim();
  if (q.length < 2) return null;
  const exact = text.indexOf(q);
  if (exact >= 0) return { start: exact, end: exact + q.length };
  const lower = text.toLowerCase();
  const i = lower.indexOf(q.toLowerCase());
  if (i >= 0) return { start: i, end: i + q.length };
  // Цитата с другими пробелами/переносами: ищем по словам.
  const words = q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const m = new RegExp(words.join("\\s+"), "i").exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

function findTextNode(essay: string, exclude: Element | null): Text | null {
  if (typeof document === "undefined" || !essay) return null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (t.data.length === essay.length && t.data === essay && !(exclude && exclude.contains(t))) return t;
  }
  return null;
}

function scrollParent(el: Element | null): HTMLElement | null {
  for (let p = el; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p as HTMLElement;
  }
  return null;
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function caretOffset(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
  if (typeof d.caretPositionFromPoint === "function") {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  if (typeof d.caretRangeFromPoint === "function") {
    const r = d.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

export function useEssayLinks({
  essay,
  quotes,
  active,
  onPick,
  exclude,
}: {
  essay: string | null;
  quotes: string[];
  active: number | null;
  onPick: (i: number) => void;
  /** Свой блок редактора — в нём текст не ищем. */
  exclude: RefObject<HTMLElement | null>;
}) {
  const [node, setNode] = useState<Text | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const quotesKey = quotes.join("\u0000");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- пересчитываем по содержимому цитат
  const spans = useMemo<QuoteSpan[]>(() => (essay ? quotes.map((q) => locateQuote(essay, q)) : quotes.map(() => null)), [essay, quotesKey]);

  // Найти узел с эссе; страница может перерисоваться (router.refresh) — тогда ищем снова.
  useEffect(() => {
    if (!essay) return;
    const find = () => {
      setNode((cur) => (cur && cur.isConnected && cur.data === essay ? cur : findTextNode(essay, exclude.current)));
    };
    find();
    const mo = new MutationObserver(find);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [essay, exclude]);

  const rangeFor = useCallback(
    (i: number) => {
      const s = spans[i];
      if (!node || !s || s.end > node.length) return null;
      const r = new Range();
      r.setStart(node, s.start);
      r.setEnd(node, s.end);
      return r;
    },
    [node, spans],
  );

  // Подсветка цитат.
  useEffect(() => {
    if (!node || typeof CSS === "undefined" || !("highlights" in CSS) || typeof Highlight === "undefined") return;
    const all = new Highlight();
    spans.forEach((_, i) => {
      const r = rangeFor(i);
      if (r) all.add(r);
    });
    CSS.highlights.set(HL_ALL, all);
    const ar = active != null ? rangeFor(active) : null;
    if (ar) CSS.highlights.set(HL_ACTIVE, new Highlight(ar));
    else CSS.highlights.delete(HL_ACTIVE);
    return () => {
      CSS.highlights.delete(HL_ALL);
      CSS.highlights.delete(HL_ACTIVE);
    };
  }, [node, spans, active, rangeFor]);

  // Клик по цитате в эссе → комментарий.
  useEffect(() => {
    if (!node) return;
    const onClick = (e: MouseEvent) => {
      const host = node.parentElement;
      if (!host || !host.contains(e.target as Node)) return;
      if (!document.getSelection()?.isCollapsed) return; // человек выделяет текст, а не кликает
      const c = caretOffset(e.clientX, e.clientY);
      if (!c || c.node !== node) return;
      const i = spans.findIndex((s) => s && c.offset >= s.start && c.offset <= s.end);
      if (i >= 0) onPick(i);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [node, spans, onPick]);

  // Выделение в эссе → «+ Комментарий к выделенному».
  useEffect(() => {
    const onSel = () => {
      const sel = document.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return setSelection(null);
      const r = sel.getRangeAt(0);
      let text = "";
      if (node && r.startContainer === node && r.endContainer === node) {
        // Дотягиваем выделение до границ слов: «ys many stu» → «Nowadays many students».
        const d = node.data;
        let a = r.startOffset;
        let z = r.endOffset;
        while (a > 0 && /[\p{L}\p{N}'’-]/u.test(d[a - 1])) a--;
        while (z < d.length && /[\p{L}\p{N}'’-]/u.test(d[z])) z++;
        text = d.slice(a, z);
      }
      else if (exclude.current?.querySelector("[data-essay-copy]")?.contains(r.commonAncestorContainer)) text = sel.toString();
      text = text.trim();
      setSelection(text.length >= 2 ? text.slice(0, 300) : null);
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [node, exclude]);

  const scrollToQuote = useCallback(
    (i: number) => {
      const r = rangeFor(i);
      if (!r || !node?.parentElement) return false;
      const behavior: ScrollBehavior = reduceMotion() ? "auto" : "smooth";
      const box = scrollParent(node.parentElement);
      const rect = r.getBoundingClientRect();
      if (box) {
        const b = box.getBoundingClientRect();
        box.scrollTo({ top: box.scrollTop + rect.top - b.top - b.height / 3, behavior });
        const after = box.getBoundingClientRect();
        if (after.top < 0 || after.bottom > window.innerHeight) box.scrollIntoView({ block: "nearest", behavior });
      } else {
        window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior });
      }
      return true;
    },
    [rangeFor, node],
  );

  return { linked: Boolean(node), spans, selection, scrollToQuote };
}

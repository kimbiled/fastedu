"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Маркер и заметки, как на компьютерном экзамене: выделили текст — «Highlight» / «Notes»;
 * нажали на выделенное — «Notes» / «Clear» / «Clear all». Работает и в тексте, и в вопросах.
 *
 * DOM не трогаем: подсветка рисуется через CSS Custom Highlight API (::highlight),
 * поэтому React спокойно перерисовывает вопросы и поля ввода. Метки — смещения в
 * тексте области без [data-hl-skip], кнопок и списков (их текст меняется при ответах).
 * Хранятся в localStorage этого браузера: hl:<попытка>:<область> = [[start, end, note?], …].
 * Старый формат [[start, end]] (маркер Reading до этой версии) читается как есть.
 */

export type Mark = [number, number, string?];

const listeners = new Set<() => void>();
const memory = new Map<string, string>();
const readRaw = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? "[]";
  } catch {
    return memory.get(key) ?? "[]";
  }
};
const parse = (raw: string): Mark[] => {
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((x) => Array.isArray(x) && (x.length === 2 || x.length === 3) && Number.isInteger(x[0]) && Number.isInteger(x[1]) && x[1] > x[0])
      .map((x) => (typeof x[2] === "string" && x[2].trim() ? [x[0], x[1], x[2]] : [x[0], x[1]]) as Mark);
  } catch {
    return [];
  }
};
const store = (key: string, marks: Mark[]) => {
  const raw = JSON.stringify(marks);
  memory.set(key, raw);
  try {
    localStorage.setItem(key, raw);
  } catch {
    /* приватный режим — метки живут до перезагрузки */
  }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Новое выделение вбирает пересекающиеся, заметки пересечённых сохраняются (склеиваются). */
function addMark(marks: Mark[], a: number, b: number, note?: string): Mark[] {
  const hit = marks.filter(([x, y]) => x < b && y > a);
  const rest = marks.filter(([x, y]) => !(x < b && y > a));
  const start = Math.min(a, ...hit.map((m) => m[0]));
  const end = Math.max(b, ...hit.map((m) => m[1]));
  const notes = [...hit.map((m) => m[2]).filter(Boolean), note].filter(Boolean).join("\n");
  const merged: Mark = notes ? [start, end, notes] : [start, end];
  return [...rest, merged].sort((x, y) => x[0] - y[0]);
}

/* ── Текст области ─────────────────────────────────────────────── */

function textNodes(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const skip = n.parentElement?.closest("[data-hl-skip], button, select, option, textarea, script, style");
      return skip && root.contains(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n as Text);
  return out;
}

function pointOffset(root: HTMLElement, node: Node, off: number) {
  const r = document.createRange();
  r.setStart(root, 0);
  try {
    r.setEnd(node, off);
  } catch {
    return 0;
  }
  let pos = 0;
  for (const t of textNodes(root)) {
    if (t === node) return pos + off;
    if (r.intersectsNode(t)) pos += t.length;
  }
  return pos;
}

function rangeOf(root: HTMLElement, a: number, b: number): Range | null {
  let pos = 0;
  let started = false;
  const r = document.createRange();
  for (const t of textNodes(root)) {
    const end = pos + t.length;
    if (!started && a < end) {
      r.setStart(t, Math.max(0, a - pos));
      started = true;
    }
    if (started && b <= end) {
      r.setEnd(t, Math.max(0, b - pos));
      return r;
    }
    pos = end;
  }
  if (started) {
    r.setEndAfter(root.lastChild ?? root);
    return r;
  }
  return null;
}

/* ── Подсветка всех областей разом ─────────────────────────────── */

type HighlightCtor = new (...ranges: Range[]) => unknown;
type Registry = { set: (name: string, h: unknown) => void; delete: (name: string) => void };
const api = () => {
  if (typeof window === "undefined") return null;
  const H = (window as unknown as { Highlight?: HighlightCtor }).Highlight;
  const reg = (CSS as unknown as { highlights?: Registry }).highlights;
  return H && reg ? { H, reg } : null;
};
/** Поддерживает ли браузер подсветку без правки DOM (Chrome 105+, Safari 17.2+, Firefox 140+). */
export const marksSupported = () => api() !== null;

const painted = new Map<string, { plain: Range[]; noted: Range[] }>();
function repaint() {
  const a = api();
  if (!a) return;
  const plain: Range[] = [];
  const noted: Range[] = [];
  painted.forEach((v) => {
    plain.push(...v.plain);
    noted.push(...v.noted);
  });
  a.reg.set("cd-hl", new a.H(...plain));
  a.reg.set("cd-note", new a.H(...noted));
}

/* ── Область с маркером ────────────────────────────────────────── */

type Menu =
  | { kind: "selection"; x: number; y: number; a: number; b: number }
  | { kind: "mark"; x: number; y: number; index: number }
  | { kind: "note"; x: number; y: number; index: number; draft: string };

const btnCls = "inline-flex min-h-9 items-center px-3 text-small text-chalk transition-colors hover:bg-surface-2 focus-visible:bg-surface-2";

export function Markable({ storageKey, children, className }: { storageKey: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const raw = useSyncExternalStore(subscribe, () => readRaw(storageKey), () => "[]");
  const marks = useMemo(() => parse(raw), [raw]);
  const [menu, setMenu] = useState<Menu | null>(null);
  const menuBox = useRef<HTMLDivElement>(null);
  const supported = useSyncExternalStore(
    () => () => {},
    () => marksSupported(),
    () => false,
  );

  const commit = useCallback((next: Mark[]) => store(storageKey, next), [storageKey]);

  // Диапазоны пересчитываем при изменении меток и DOM области (ответы, смена вопросов)
  useEffect(() => {
    const root = ref.current;
    if (!root || !supported) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const plain: Range[] = [];
        const noted: Range[] = [];
        for (const [a, b, note] of marks) {
          const r = rangeOf(root, a, b);
          if (r) (note ? noted : plain).push(r);
        }
        painted.set(storageKey, { plain, noted });
        repaint();
      });
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      painted.delete(storageKey);
      repaint();
    };
  }, [marks, storageKey, supported]);

  // Выделение мышью или пальцем → меню над ним
  useEffect(() => {
    if (!supported) return;
    let t: ReturnType<typeof setTimeout>;
    const onSel = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const root = ref.current;
        const sel = document.getSelection();
        if (!root || !sel || sel.isCollapsed || !sel.rangeCount) return;
        const r = sel.getRangeAt(0);
        if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return;
        const a = pointOffset(root, r.startContainer, r.startOffset);
        const b = pointOffset(root, r.endContainer, r.endOffset);
        if (b - a < 1) return;
        const rect = r.getBoundingClientRect();
        setMenu({ kind: "selection", x: rect.left + rect.width / 2, y: rect.top, a, b });
      }, 200);
    };
    document.addEventListener("selectionchange", onSel);
    return () => {
      clearTimeout(t);
      document.removeEventListener("selectionchange", onSel);
    };
  }, [supported]);

  // Меню закрывается по Esc, по клику мимо и при прокрутке (заметка — только по Esc и кнопкам)
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    const down = (e: PointerEvent) => {
      if (!menuBox.current?.contains(e.target as Node)) setMenu((m) => (m?.kind === "note" ? m : null));
    };
    const scroll = () => setMenu((m) => (m?.kind === "note" ? m : null));
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    window.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
      window.removeEventListener("scroll", scroll, true);
    };
  }, [menu]);

  /** Какая метка под точкой нажатия. */
  function markAt(x: number, y: number) {
    const root = ref.current;
    if (!root) return -1;
    const d = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    let node: Node | null = null;
    let off = 0;
    const cp = d.caretPositionFromPoint?.(x, y);
    if (cp) {
      node = cp.offsetNode;
      off = cp.offset;
    } else {
      const cr = d.caretRangeFromPoint?.(x, y);
      if (cr) {
        node = cr.startContainer;
        off = cr.startOffset;
      }
    }
    if (!node || !root.contains(node)) return -1;
    const pos = pointOffset(root, node, off);
    return marks.findIndex(([a, b]) => pos >= a && pos < b);
  }

  function onClick(e: React.MouseEvent) {
    if (!supported) return;
    if ((e.target as HTMLElement).closest("input, button, select, textarea, [data-hl-skip]")) return;
    const sel = document.getSelection();
    if (sel && !sel.isCollapsed) return;
    const i = markAt(e.clientX, e.clientY);
    if (i >= 0) setMenu({ kind: "mark", x: e.clientX, y: e.clientY - 8, index: i });
  }

  // Правый клик по выделенному или по метке — то же меню, как на экзамене
  function onContextMenu(e: React.MouseEvent) {
    if (!supported) return;
    const sel = document.getSelection();
    if (sel && !sel.isCollapsed && menu?.kind === "selection") {
      e.preventDefault();
      return;
    }
    const i = markAt(e.clientX, e.clientY);
    if (i >= 0) {
      e.preventDefault();
      setMenu({ kind: "mark", x: e.clientX, y: e.clientY - 8, index: i });
    }
  }

  function highlight(withNote: boolean) {
    if (menu?.kind !== "selection") return;
    const next = addMark(marks, menu.a, menu.b);
    commit(next);
    document.getSelection()?.removeAllRanges();
    if (withNote) {
      const index = next.findIndex(([x, y]) => x <= menu.a && y >= menu.b);
      setMenu({ kind: "note", x: menu.x, y: menu.y, index, draft: next[index]?.[2] ?? "" });
    } else setMenu(null);
  }

  function saveNote(index: number, text: string) {
    const t = text.trim().slice(0, 500);
    commit(marks.map((m, i) => (i === index ? ((t ? [m[0], m[1], t] : [m[0], m[1]]) as Mark) : m)));
    setMenu(null);
  }

  const pos = menu
    ? {
        left: Math.max(8, Math.min(menu.x - (menu.kind === "note" ? 150 : 90), (typeof window !== "undefined" ? window.innerWidth : 1200) - (menu.kind === "note" ? 308 : 220))),
        top: Math.max(8, menu.y - (menu.kind === "note" ? 196 : 48)),
      }
    : null;

  return (
    <div className={className}>
      <div ref={ref} onClick={onClick} onContextMenu={onContextMenu}>
        {children}
      </div>
      {menu && pos ? (
        <div
          ref={menuBox}
          role={menu.kind === "note" ? "dialog" : "menu"}
          aria-label={menu.kind === "note" ? "Note" : "Highlight"}
          className="fixed z-[96] border border-rule-strong bg-ink-2 text-chalk shadow-[0_4px_16px_rgb(0_0_0/0.18)]"
          style={pos}
          data-hl-skip
        >
          {menu.kind === "selection" ? (
            <div className="flex">
              <button type="button" role="menuitem" className={btnCls} onMouseDown={(e) => e.preventDefault()} onClick={() => highlight(false)}>
                <span aria-hidden className="mr-2 inline-block size-3 border border-rule-strong bg-[var(--color-mark)]" />
                Highlight
              </button>
              <button type="button" role="menuitem" className={btnCls} onMouseDown={(e) => e.preventDefault()} onClick={() => highlight(true)}>
                Notes
              </button>
            </div>
          ) : menu.kind === "mark" ? (
            <div className="flex">
              <button
                type="button"
                role="menuitem"
                className={btnCls}
                onClick={() => setMenu({ kind: "note", x: menu.x, y: menu.y, index: menu.index, draft: marks[menu.index]?.[2] ?? "" })}
              >
                {marks[menu.index]?.[2] ? "View note" : "Notes"}
              </button>
              <button
                type="button"
                role="menuitem"
                className={btnCls}
                onClick={() => {
                  commit(marks.filter((_, i) => i !== menu.index));
                  setMenu(null);
                }}
              >
                Clear
              </button>
              {marks.length > 1 ? (
                <button
                  type="button"
                  role="menuitem"
                  className={btnCls}
                  onClick={() => {
                    commit([]);
                    setMenu(null);
                  }}
                >
                  Clear all
                </button>
              ) : null}
            </div>
          ) : (
            <NoteEditor
              draft={menu.draft}
              hasNote={Boolean(marks[menu.index]?.[2])}
              onSave={(t) => saveNote(menu.index, t)}
              onCancel={() => setMenu(null)}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function NoteEditor({ draft, hasNote, onSave, onCancel }: { draft: string; hasNote: boolean; onSave: (t: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(draft);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    area.current?.focus();
  }, []);
  return (
    <div className="w-[300px] p-3">
      <label className="text-micro font-bold" htmlFor="cd-note">
        Note
      </label>
      <textarea
        id="cd-note"
        ref={area}
        value={text}
        maxLength={500}
        rows={4}
        onChange={(e) => setText(e.target.value)}
        className="mt-1.5 block w-full resize-none border border-rule-strong bg-ink px-2 py-1.5 text-small text-chalk focus:border-focus focus:outline-none"
      />
      <div className="mt-2 flex justify-end gap-1">
        {hasNote ? (
          <button type="button" className={btnCls} onClick={() => onSave("")}>
            Delete
          </button>
        ) : null}
        <button type="button" className={btnCls} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={`${btnCls} border border-chalk font-bold`} onClick={() => onSave(text)}>
          Save
        </button>
      </div>
    </div>
  );
}

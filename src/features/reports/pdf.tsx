import "server-only";
import path from "node:path";
import type { ReactNode } from "react";
import { Font, StyleSheet, Text, View } from "@react-pdf/renderer";
import { TRADEMARK_NOTE } from "@/config/platform";

/**
 * Общие примитивы PDF-отчётов. Мир «Расписание»: залитая полоса-шапка цветом
 * бренда, тонкие линейки, без скруглений и теней, удобно печатать.
 *
 * Шрифт PT Sans (OFL, кириллица) лежит в public/fonts — у Helvetica нет кириллицы.
 * Для Docker standalone папку public нужно копировать в образ (стандартно для Next).
 */

let fontsReady = false;
export function registerFonts() {
  if (fontsReady) return;
  const dir = path.join(process.cwd(), "public", "fonts");
  Font.register({
    family: "PTSans",
    fonts: [
      { src: path.join(dir, "PTSans-Regular.ttf"), fontWeight: "normal" },
      { src: path.join(dir, "PTSans-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  // Без автопереносов: в русском тексте они ломают слова по английским правилам.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

export const BRAND_DEFAULT = "#2440ff";
export const safeColor = (c?: string | null) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : BRAND_DEFAULT);

const INK = "#111111";
const MUTED = "#5b5b5b";
const RULE = "#bdbdbd";

export const s = StyleSheet.create({
  page: { fontFamily: "PTSans", fontSize: 10, color: INK, paddingTop: 0, paddingBottom: 64, paddingHorizontal: 0, lineHeight: 1.35 },
  band: { paddingHorizontal: 36, paddingTop: 22, paddingBottom: 18, color: "#ffffff" },
  bandSchool: { fontSize: 11, fontWeight: "bold", letterSpacing: 0.4 },
  bandTitle: { fontSize: 20, fontWeight: "bold", marginTop: 6, lineHeight: 1.2 },
  bandMeta: { fontSize: 10, marginTop: 4, lineHeight: 1.3 },
  body: { paddingHorizontal: 36, paddingTop: 18 },
  h2: { fontSize: 12.5, lineHeight: 1.25, fontWeight: "bold", marginTop: 16, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 0.75, borderBottomColor: INK },
  h3: { fontSize: 11, lineHeight: 1.25, fontWeight: "bold", marginTop: 10, marginBottom: 4 },
  muted: { color: MUTED },
  small: { fontSize: 8.5 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: RULE, paddingVertical: 3.5 },
  headRow: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: INK, paddingVertical: 3.5 },
  th: { fontWeight: "bold", fontSize: 9 },
  cell: { paddingRight: 6 },
  stats: { flexDirection: "row", borderTopWidth: 0.75, borderTopColor: INK, borderBottomWidth: 0.5, borderBottomColor: RULE },
  stat: { flex: 1, paddingVertical: 8, paddingHorizontal: 8, borderRightWidth: 0.5, borderRightColor: RULE },
  statLast: { borderRightWidth: 0 },
  statValue: { fontSize: 18, fontWeight: "bold", lineHeight: 1.15 },
  statLabel: { fontSize: 8.5, color: MUTED, marginTop: 2 },
  bullet: { flexDirection: "row", marginBottom: 2 },
  quote: { fontStyle: "normal", backgroundColor: "#f1f1f1", paddingHorizontal: 3 },
  footerNote: { position: "absolute", bottom: 30, left: 36, right: 36, fontSize: 7.5, lineHeight: 1.3, color: MUTED, borderTopWidth: 0.5, borderTopColor: RULE, paddingTop: 4 },
  footerLeft: { position: "absolute", bottom: 16, left: 36, right: 36, fontSize: 7.5, color: MUTED },
  note: { fontSize: 9, color: MUTED, marginTop: 4 },
});

export function Band({ color, school, title, meta }: { color: string; school: string; title: string; meta: string[] }) {
  return (
    <View style={[s.band, { backgroundColor: color }]}>
      <Text style={s.bandSchool}>{school.toUpperCase()}</Text>
      <Text style={s.bandTitle}>{title}</Text>
      {meta.map((m, i) => (
        <Text key={i} style={s.bandMeta}>
          {m}
        </Text>
      ))}
    </View>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return (
    <Text style={s.h2} minPresenceAhead={40}>
      {children}
    </Text>
  );
}

export function Stats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={s.stats} wrap={false}>
      {items.map((it, i) => (
        <View key={it.label} style={i === items.length - 1 ? [s.stat, s.statLast] : s.stat}>
          <Text style={s.statValue}>{it.value}</Text>
          <Text style={s.statLabel}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Таблица на линейках. widths — доли колонок (flex). */
export function Table({ head, rows, widths }: { head: string[]; rows: string[][]; widths: number[] }) {
  return (
    <View>
      <View style={s.headRow} wrap={false}>
        {head.map((h, i) => (
          <Text key={i} style={[s.th, s.cell, { flex: widths[i] }]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={s.row} wrap={false}>
          {r.map((c, i) => (
            <Text key={i} style={[s.cell, { flex: widths[i] }]}>
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((t, i) => (
        <View key={i} style={s.bullet}>
          <Text style={{ width: 10 }}>—</Text>
          <Text style={{ flex: 1 }}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

/** note — дисклеймер о товарных знаках на языке отчёта (по умолчанию русский TRADEMARK_NOTE). */
export function Footer({ left, note = TRADEMARK_NOTE }: { left: string; note?: string }) {
  return (
    <>
      <Text style={s.footerNote} fixed>
        {note}
      </Text>
      {/* Номера страниц через render-prop в этой сборке не печатаются — оставили статичную строку. */}
      <Text style={s.footerLeft} fixed>
        {left}
      </Text>
    </>
  );
}

export const fmtBand = (x?: number | null) => (typeof x === "number" ? x.toFixed(1) : "—");

const TZ = "Asia/Almaty";
export const fmtDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(d) : "—";
export const fmtShortDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", timeZone: TZ }).format(d) : "—";

export const CRITERION_ORDER = ["TA", "TR", "FC", "CC", "LR", "GRA", "P"];
export const sortedCriteria = (c: Record<string, number>) =>
  Object.entries(c).sort(([a], [b]) => CRITERION_ORDER.indexOf(a) - CRITERION_ORDER.indexOf(b));

export const CRITERION_LABEL: Record<string, string> = {
  TA: "Task Achievement",
  TR: "Task Response",
  CC: "Coherence & Cohesion",
  LR: "Lexical Resource",
  GRA: "Grammatical Range & Accuracy",
  FC: "Fluency & Coherence",
  P: "Pronunciation",
};

export function pdfResponse(buf: Uint8Array, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

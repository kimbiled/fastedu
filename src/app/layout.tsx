import type { Metadata, Viewport } from "next";
import { Geologica, Golos_Text } from "next/font/google";
import "./globals.css";

const geologica = Geologica({
  subsets: ["cyrillic", "latin"],
  axes: ["CRSV", "SHRP", "slnt"],
  display: "swap",
  variable: "--font-geologica",
});

const golos = Golos_Text({
  subsets: ["cyrillic", "latin"],
  display: "swap",
  variable: "--font-golos",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fasteducation.kz"),
  title: {
    default: "FAST EDUCATION — подготовка к IELTS и SAT онлайн, группы до 6 человек",
    template: "%s — FAST EDUCATION",
  },
  description:
    "Онлайн-школа подготовки к IELTS, SAT, CSCA и повышения уровня английского. Группы до 6 учеников, программы Standard и Intensive, бесплатная диагностика уровня перед стартом.",
  keywords: ["IELTS", "SAT", "английский онлайн", "подготовка к IELTS", "General English", "Казахстан"],
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "FAST EDUCATION",
    title: "FAST EDUCATION — IELTS, SAT и английский онлайн",
    description:
      "Группы до 6 учеников, программы Standard и Intensive, бесплатная диагностика уровня перед выбором курса.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0a0c11",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${geologica.variable} ${golos.variable}`}>
      <body>{children}</body>
    </html>
  );
}

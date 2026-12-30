import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AutoReport", template: "%s — AutoReport" },
  description: "Цифровые диагностические отчёты для автосервисов",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Все страницы рендерятся на запрос: nonce для CSP у каждого ответа свой
  await connection();
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

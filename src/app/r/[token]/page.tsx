import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { ReportView } from "@/components/report/report-view";
import { getPublicReport } from "@/server/services/public-report";
import { ViewBeacon } from "./view-beacon";

// Заголовок без марки и номера: он попадает в превью ссылки в мессенджерах
export const metadata: Metadata = {
  title: { absolute: "Отчёт о диагностике автомобиля" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PublicReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const report = await getPublicReport(token);
  if (!report) notFound();
  return (
    <main>
      <ReportView report={report} token={token} />
      <ViewBeacon token={token} />
      <AutoRefresh />
    </main>
  );
}

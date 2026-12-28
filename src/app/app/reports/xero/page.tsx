import type { Metadata } from "next";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { BooksReportView } from "@/components/app/reports/books-report";
import { requirePermission } from "@/auth/session";
import { xeroReport } from "@/server/xero/reports";

export const metadata: Metadata = { title: "Xero figures" };

export default async function XeroReportPage() {
  const session = await requirePermission("costs.view");
  return (
    <LiveAppShell active="reports" crumbs={["Reports", "Xero figures"]}>
      <BooksReportView system="Xero" slug="xero" report={await xeroReport(session.orgId)} />
    </LiveAppShell>
  );
}

import type { Metadata } from "next";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { BooksReportView } from "@/components/app/reports/books-report";
import { requirePermission } from "@/auth/session";
import { quickBooksReport } from "@/server/quickbooks/reports";

export const metadata: Metadata = { title: "QuickBooks figures" };

export default async function QuickBooksReportPage() {
  const session = await requirePermission("costs.view");
  return (
    <LiveAppShell active="reports" crumbs={["Reports", "QuickBooks figures"]}>
      <BooksReportView system="QuickBooks" slug="quickbooks" report={await quickBooksReport(session.orgId)} />
    </LiveAppShell>
  );
}

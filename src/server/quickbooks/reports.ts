/** Figures read live from QuickBooks for the Reports page: cash, the last 12 months' profit, money owed, and profit per job. */
import "server-only";
import { addDays, ukToday } from "@/core/payment-plan";
import { qboProfitAndLoss, qboProfitByJob, toPence } from "@/core/quickbooks";
import { withTenant } from "@/db";
import { getQboConnection } from "@/db/quickbooks";
import type { BooksReport } from "../books-report";
import { QboApiError, QboClient } from "./client";

export async function quickBooksReport(orgId: string): Promise<BooksReport | { error: string } | null> {
  const conn = await withTenant(orgId, (tx) => getQboConnection(tx, orgId));
  if (!conn?.settings) return null;
  const to = ukToday();
  const from = addDays(to, -364);
  const q = new QboClient(orgId);
  const dates = {
    start_date: from,
    end_date: to,
    accounting_method: "Accrual",
  };
  try {
    const [bank, pnl, open, jobs] = await Promise.all([
      q.query<{ Name: string; CurrentBalance?: number }>("Account", "where AccountType = 'Bank' and Active = true maxresults 100"),
      q.request("GET", "/reports/ProfitAndLoss", { query: dates }),
      q.query<{ Balance: number; DueDate?: string }>("Invoice", "where Balance > '0' maxresults 1000"),
      // Not on every QuickBooks plan: without it, the rest of the page still works.
      conn.settings.trackJobs
        ? q
            .request("GET", "/reports/ProfitAndLoss", {
              query: { ...dates, summarize_column_by: "Customers" },
            })
            .catch((e) => {
              if (e instanceof QboApiError && (e.status === 400 || e.status === 403)) return null;
              throw e;
            })
        : Promise.resolve(null),
    ]);
    const sum = (list: { Balance: number }[]) => list.reduce((a, i) => a + toPence(i.Balance), 0);
    return {
      organisation: conn.companyName,
      from,
      to,
      bank: bank.map((b) => ({
        account: b.Name,
        balance: toPence(b.CurrentBalance),
      })),
      pnl: qboProfitAndLoss(pnl),
      owed: {
        total: sum(open),
        overdue: sum(open.filter((i) => (i.DueDate ?? to) < to)),
        count: open.length,
      },
      jobs: jobs ? qboProfitByJob(jobs).filter((j) => j.income !== 0 || j.costs !== 0) : null,
    };
  } catch (error) {
    if (error instanceof QboApiError) return { error: error.message };
    throw error;
  }
}

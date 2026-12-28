/** Figures read live from QuickBooks for the Reports page: cash, the last 12 months' profit, money owed, and profit per job. */
import "server-only";
import { addDays, ukToday } from "@/core/payment-plan";
import { qboProfitAndLoss, qboProfitByJob, toPence } from "@/core/quickbooks";
import { withTenant } from "@/db";
import { getQboConnection } from "@/db/quickbooks";
import type { BooksReport } from "../books-report";
import { QboApiError, QboClient } from "./client";

/** One row per job, from both halves of the year. */
function addUpJobs(rows: ReturnType<typeof qboProfitByJob>) {
  const jobs = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    const j = jobs.get(r.option);
    jobs.set(r.option, j ? { ...j, income: j.income + r.income, costs: j.costs + r.costs, profit: j.profit + r.profit } : r);
  }
  return [...jobs.values()];
}

export async function quickBooksReport(orgId: string): Promise<BooksReport | { error: string } | null> {
  const conn = await withTenant(orgId, (tx) => getQboConnection(tx, orgId));
  if (!conn?.settings) return null;
  const to = ukToday();
  const from = addDays(to, -364);
  const q = new QboClient(orgId);
  // Intuit asks for no more than six months in one report, so the year is read in two halves and added up.
  const middle = addDays(from, 182);
  const halves = [
    [from, addDays(middle, -1)],
    [middle, to],
  ];
  const profit = (extra: Record<string, string> = {}) =>
    Promise.all(halves.map(([start_date, end_date]) => q.request("GET", "/reports/ProfitAndLoss", { query: { start_date, end_date, accounting_method: "Accrual", ...extra } })));
  try {
    const [bank, pnl, open, jobs] = await Promise.all([
      q.query<{ Name: string; CurrentBalance?: number }>("Account", "where AccountType = 'Bank' and Active = true maxresults 100"),
      profit(),
      q.query<{ Balance: number; DueDate?: string }>("Invoice", "where Balance > '0' maxresults 1000"),
      // Not on every QuickBooks plan: without it, the rest of the page still works.
      conn.settings.trackJobs
        ? profit({ summarize_column_by: "Customers" }).catch((e) => {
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
      pnl: pnl.map(qboProfitAndLoss).reduce((a, b) => ({ ...a, income: a.income + b.income, netProfit: a.netProfit + b.netProfit })),
      owed: {
        total: sum(open),
        overdue: sum(open.filter((i) => (i.DueDate ?? to) < to)),
        count: open.length,
      },
      jobs: jobs ? addUpJobs(jobs.flatMap((r) => qboProfitByJob(r))).filter((j) => j.income !== 0 || j.costs !== 0) : null,
    };
  } catch (error) {
    if (error instanceof QboApiError) return { error: error.message };
    throw error;
  }
}

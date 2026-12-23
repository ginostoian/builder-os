import type { Metadata } from "next";
import Link from "next/link";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { requirePermission, withSession } from "@/auth/session";
import { BANDS, nextStep } from "@/core/chasing";
import { formatGBP } from "@/core/money";
import { ukToday } from "@/core/payment-plan";
import { agedDebt } from "@/db/chasing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Who owes you" };

/** Aged debt: everyone with an overdue invoice, how old it is, and what to do next. */
export default async function ChasingPage() {
  const session = await requirePermission("invoices.manage");
  const today = ukToday();
  const rows = await withSession(session, (tx) => agedDebt(tx, session.orgId, today));
  const total = rows.reduce((a, r) => a + r.total, 0);
  return (
    <LiveAppShell active="invoices" crumbs={["Payments", "Who owes you"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <ScreenTitle title="Who owes you" subtitle={rows.length ? `${formatGBP(total)} is past its due date. The older it gets, the harder it is to collect, so start at the top.` : "Overdue invoices, oldest first."} />
        {rows.length === 0 ? (
          <Panel className="px-6 py-14 text-center">
            <p className="font-medium">Nobody&apos;s late</p>
            <p className="mx-auto mt-1 max-w-[440px] text-subtle">When an invoice passes its due date, the client appears here with how long it&apos;s been and what to do next.</p>
          </Panel>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {BANDS.map((label, i) => {
                const sum = rows.reduce((a, r) => a + r.bands[i]!, 0);
                return (
                  <Panel key={label} className="px-4 py-3.5">
                    <div className="text-[12.5px] text-subtle">{label} late</div>
                    <div className={cn("mt-1 text-[22px] font-semibold tracking-[-0.02em] tabular", sum === 0 ? "text-faint" : i >= 2 && "text-danger")}>{formatGBP(sum, 0)}</div>
                  </Panel>
                );
              })}
            </div>
            <Panel className="overflow-hidden">
              <ul>
                {rows.map((r) => (
                  <li key={r.clientId} className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-hairline px-4 py-3 last:border-0 hover:bg-surface">
                    <div className="min-w-0 flex-1 basis-[260px]">
                      <Link href={`/app/payments/chasing/${r.clientId}`} className="font-medium after:absolute after:inset-0">
                        {r.clientName}
                      </Link>
                      <div className={cn("text-[12.5px]", r.brokenPromise && !r.letterReplyBy ? "text-danger" : "text-ink-2")}>{nextStep({ ...r, promisedOn: r.promisedOn, today })}</div>
                    </div>
                    <div className="text-[12.5px] text-subtle sm:w-[190px]">
                      {r.invoices} {r.invoices === 1 ? "invoice" : "invoices"}, oldest {r.oldestDays} {r.oldestDays === 1 ? "day" : "days"} late
                    </div>
                    <div className="ml-auto text-right font-semibold tabular sm:w-[120px]">{formatGBP(r.total)}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </LiveAppShell>
  );
}

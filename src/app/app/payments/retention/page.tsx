import type { Metadata } from "next";
import Link from "next/link";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { shortDate } from "@/components/app/invoices/status";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { Badge } from "@/components/ui/badge";
import { requirePermission, withSession } from "@/auth/session";
import { formatGBP } from "@/core/money";
import { invoiceRef, ukToday } from "@/core/payment-plan";
import { allHeldRetentions } from "@/db/retentions";

export const metadata: Metadata = { title: "Retention" };

/** Every pound held back from the company's invoices, and when to ask for it. */
export default async function RetentionPage() {
  const session = await requirePermission("invoices.manage");
  const held = await withSession(session, (tx) => allHeldRetentions(tx, session.orgId));
  const today = ukToday();
  const total = held.reduce((a, h) => a + h.totalPence, 0);
  return (
    <LiveAppShell active="invoices" crumbs={["Payments", "Retention"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <ScreenTitle title="Retention" subtitle={held.length ? `${formatGBP(total)} held back from your invoices. We remind you on the day each part falls due.` : "Money clients hold back until the job has stood for a while."} />
        {held.length === 0 ? (
          <Panel className="px-6 py-14 text-center">
            <p className="font-medium">Nobody is holding money back</p>
            <p className="mx-auto mt-1 max-w-[440px] text-subtle">If a client keeps back a percentage, tick “The client is holding back retention” when you create the invoice. It&apos;s tracked here until you ask for it.</p>
          </Panel>
        ) : (
          <Panel className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="border-b border-hairline text-[12px] text-subtle">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Job</th>
                  <th className="px-4 py-2.5 font-medium">Client</th>
                  <th className="px-4 py-2.5 font-medium">Held from</th>
                  <th className="px-4 py-2.5 font-medium">Due</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {held.map((h) => (
                  <tr key={h.id} className="relative border-b border-hairline last:border-0 hover:bg-surface">
                    <td className="px-4 py-2.5 font-medium">
                      <Link href={`/app/quotes/${h.quoteId}`} className="after:absolute after:inset-0">
                        {h.quoteTitle}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-ink-2">{h.clientName}</td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-ink-2">
                      {invoiceRef(h.invoiceNumber)} ({h.rateBps / 100}%)
                    </td>
                    <td className="px-4 py-2.5 text-ink-2">
                      {shortDate(h.releaseOn)} {h.releaseOn <= today && <Badge tone="amber">Ask for it</Badge>}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium tabular">{formatGBP(h.totalPence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </div>
    </LiveAppShell>
  );
}

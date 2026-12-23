import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Gavel, Phone } from "lucide-react";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LogChase } from "@/components/app/chasing/log-chase";
import { SectionHeading } from "@/components/app/form-fields";
import { shortDate } from "@/components/app/invoices/status";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { WhatsAppButton } from "@/components/app/whatsapp-button";
import { Button } from "@/components/ui/button";
import { requirePermission, withSession } from "@/auth/session";
import { CHASE_LABEL } from "@/core/chase-kinds";
import { daysLate, nextStep, statutoryClaim, type OpenInvoice } from "@/core/chasing";
import { formatGBP } from "@/core/money";
import { invoiceRef, ukToday } from "@/core/payment-plan";
import { longDate } from "@/core/quote-snapshot";
import { id as uuid } from "@/core/schemas";
import { clientAccount } from "@/db/chasing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Chase a payment" };

export default async function ChaseClientPage({ params }: { params: Promise<{ clientId: string }> }) {
  const session = await requirePermission("invoices.manage");
  const { clientId } = await params;
  if (!uuid.safeParse(clientId).success) notFound();
  const today = ukToday();
  const a = await withSession(session, (tx) => clientAccount(tx, session.orgId, clientId, today));
  if (!a) notFound();
  const overdue = a.late.reduce((s, i) => s + i.totalPence, 0);
  const claim = a.client.kind === "business" && overdue > 0 ? statutoryClaim(a.late as OpenInvoice[], today) : null;
  return (
    <LiveAppShell active="invoices" crumbs={["Payments", a.client.name]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <ScreenTitle title={a.client.name} subtitle={overdue ? `${formatGBP(overdue)} overdue. ${nextStep({ ...a, today })}` : a.open.length ? "Nothing's late, but there are invoices still to pay." : "They don't owe you anything."} />
        <div className="flex flex-wrap gap-2">
          {a.client.phone && (
            <Button variant="secondary" asChild>
              <a href={`tel:${a.client.phone.replace(/[^+\d]/g, "")}`}>
                <Phone className="text-ink-2" />
                {a.client.phone}
              </a>
            </Button>
          )}
          {overdue > 0 && (
            <WhatsAppButton
              phone={a.client.phone}
              text={`Hi ${a.client.name.split(" ")[0]}, ${a.late.length === 1 ? `invoice ${invoiceRef(a.late[0]!.number)}` : `${a.late.length} invoices`} for ${formatGBP(overdue)} ${a.late.length === 1 ? "is" : "are"} past the due date. Can you let me know when you'll be paying?`}
            />
          )}
          {a.open.length > 0 && (
            <Button variant="secondary" asChild>
              <Link href={`/app/payments/chasing/${clientId}/statement`}>
                <FileText className="text-ink-2" />
                Statement
              </Link>
            </Button>
          )}
          {overdue > 0 && (
            <Button variant="secondary" asChild>
              <Link href={`/app/payments/chasing/${clientId}/letter`}>
                <Gavel className="text-ink-2" />
                Letter before action
              </Link>
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <Panel className="overflow-x-auto">
              {a.open.length === 0 ? (
                <p className="px-5 py-8 text-center text-subtle">No unpaid invoices.</p>
              ) : (
                <table className="w-full min-w-[460px] text-left">
                  <thead className="border-b border-hairline text-[12px] text-subtle">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Invoice</th>
                      <th className="px-4 py-2.5 font-medium">For</th>
                      <th className="px-4 py-2.5 font-medium">Due</th>
                      <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.open.map((i) => {
                      const d = daysLate(i.dueDate, today);
                      return (
                        <tr key={i.id} className="relative border-b border-hairline last:border-0 hover:bg-surface">
                          <td className="px-4 py-2.5 font-mono text-[12px] text-ink-2">
                            <Link href={`/app/invoices/${i.id}`} className="after:absolute after:inset-0">
                              {invoiceRef(i.number)}
                            </Link>
                          </td>
                          <td className="px-4 py-2.5">{i.description}</td>
                          <td className={cn("px-4 py-2.5 whitespace-nowrap", d ? "text-danger" : "text-ink-2")}>
                            {shortDate(i.dueDate)}
                            {d > 0 && ` · ${d} ${d === 1 ? "day" : "days"} late`}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium tabular">{formatGBP(i.totalPence)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </Panel>
            {claim && (
              <Panel className="px-5 py-4">
                <SectionHeading title="What you can add for lateness" hint="The law gives you this on overdue invoices to a business, whether or not your terms mention it." />
                <dl className="mt-3 grid max-w-[420px] grid-cols-[1fr_auto] gap-y-1.5 tabular">
                  <dt className="text-ink-2">Interest so far, at {[...new Set(claim.lines.map((l) => `${l.ratePct}%`))].join(" and ")} a year</dt>
                  <dd className="text-right">{formatGBP(claim.interest)}</dd>
                  <dt className="text-ink-2">Fixed compensation</dt>
                  <dd className="text-right">{formatGBP(claim.compensation)}</dd>
                  <dt className="font-medium">With what they owe</dt>
                  <dd className="text-right font-semibold">{formatGBP(claim.total)}</dd>
                </dl>
                <p className="mt-2.5 text-[12.5px] text-subtle">
                  {claim.estimated && "The Bank of England rate for this period may have changed since we last updated it, so check it before you claim. "}
                  Many firms use it to settle the argument: pay this week and we&apos;ll drop the interest.
                </p>
              </Panel>
            )}
            {a.client.kind === "homeowner" && overdue > 0 && (
              <p className="px-1 text-[12.5px] text-subtle">
                {a.client.name} is marked as a homeowner, so statutory late payment interest doesn&apos;t apply.{" "}
                <Link href={`/app/clients/${clientId}`} className="underline underline-offset-2">
                  Change that
                </Link>{" "}
                if they&apos;re a business.
              </p>
            )}
          </div>
          <Panel className="flex flex-col gap-4 px-5 py-4">
            <SectionHeading title="What you've tried" hint="A dated record helps if this ever goes to court." />
            <LogChase clientId={clientId} />
            {a.log.length > 0 && (
              <ol className="flex flex-col gap-3 border-t border-hairline pt-4">
                {a.log.map((l) => (
                  <li key={l.id} className="text-[12.5px]">
                    <div className="flex justify-between gap-3">
                      <span className="font-medium">
                        {CHASE_LABEL[l.kind]}
                        {l.promisedOn && ` by ${longDate(l.promisedOn)}`}
                      </span>
                      <span className="flex-none text-subtle">{shortDate(ukToday(l.createdAt))}</span>
                    </div>
                    {l.body && <p className="mt-0.5 whitespace-pre-line text-ink-2">{l.body}</p>}
                    {l.kind === "letter" && (
                      <p className="mt-0.5 text-ink-2">
                        Reply by {longDate(l.replyBy!)}.{" "}
                        <Link href={`/app/payments/chasing/${clientId}/letter?sent=${l.id}`} className="underline underline-offset-2">
                          Open the letter
                        </Link>
                      </p>
                    )}
                    {l.memberName && <p className="text-subtle">{l.memberName}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </LiveAppShell>
  );
}

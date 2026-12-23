import { CompanyMark } from "@/components/portal/quote-document";
import { shortDate } from "@/components/app/invoices/status";
import { daysLate } from "@/core/chasing";
import { formatGBP } from "@/core/money";
import { invoiceRef } from "@/core/payment-plan";
import { longDate } from "@/core/quote-snapshot";
import type { ClientAccount } from "@/db/chasing";
import { cn } from "@/lib/utils";

/** A client's account on one page: what's unpaid and how late, and what they've paid lately. */
export function Statement({ account: a, today }: { account: ClientAccount; today: string }) {
  const total = a.open.reduce((s, i) => s + i.totalPence, 0);
  const overdue = a.late.reduce((s, i) => s + i.totalPence, 0);
  return (
    <article>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <CompanyMark company={{ ...a.company, name: a.company.legalName }} />
          <div>
            <div className="font-semibold">{a.company.name}</div>
            {a.company.address && <div className="text-[12px] whitespace-pre-line text-subtle">{a.company.address}</div>}
            <div className="text-[12px] text-subtle">{[a.company.phone, a.company.email].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        <div className="text-right">
          <h1 className="text-[18px] font-semibold">Statement of account</h1>
          <div className="text-[12.5px] text-subtle">{longDate(today)}</div>
        </div>
      </div>
      <div className="mt-6">
        <div className="text-[12px] text-subtle">For</div>
        <div className="font-medium">{a.client.name}</div>
        {a.client.address && <div className="text-ink-2">{a.client.address}</div>}
      </div>
      <table className="mt-6 w-full text-left">
        <thead className="border-b border-hairline text-[12px] text-subtle">
          <tr>
            <th className="py-2 pr-3 font-medium">Invoice</th>
            <th className="py-2 pr-3 font-medium">For</th>
            <th className="py-2 pr-3 font-medium">Due</th>
            <th className="py-2 text-right font-medium">Unpaid</th>
          </tr>
        </thead>
        <tbody>
          {a.open.map((i) => {
            const d = daysLate(i.dueDate, today);
            return (
              <tr key={i.id} className="border-b border-hairline align-top print:break-inside-avoid">
                <td className="py-2 pr-3 font-mono text-[12px]">{invoiceRef(i.number)}</td>
                <td className="py-2 pr-3">{i.description}</td>
                <td className={cn("py-2 pr-3", d > 0 && "text-danger")}>
                  {shortDate(i.dueDate)}
                  {d > 0 && <span className="block text-[12px]">{d} {d === 1 ? "day" : "days"} late</span>}
                </td>
                <td className="py-2 text-right tabular">{formatGBP(i.totalPence)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <dl className="mt-3 ml-auto grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1 text-right tabular">
        {overdue > 0 && (
          <>
            <dt className="text-danger">Overdue now</dt>
            <dd className="font-medium text-danger">{formatGBP(overdue)}</dd>
          </>
        )}
        <dt className="font-semibold">Total unpaid</dt>
        <dd className="font-semibold">{formatGBP(total)}</dd>
      </dl>
      {a.paid.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">Paid in the last 90 days</h2>
          <ul className="mt-1.5">
            {a.paid.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 border-b border-hairline py-1.5 text-ink-2 last:border-0">
                <span>
                  {invoiceRef(i.number)}, received {shortDate(i.paidOn!)}
                </span>
                <span className="tabular">{formatGBP(i.totalPence)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <BankDetails bank={a.company.bank} />
    </article>
  );
}

export function BankDetails({ bank }: { bank: { accountName: string; sortCode: string; accountNumber: string } | null }) {
  if (!bank) return null;
  return (
    <section className="mt-6 rounded-lg bg-surface px-4 py-3 print:break-inside-avoid print:border print:border-hairline">
      <h2 className="font-semibold">How to pay</h2>
      <p className="text-ink-2">
        Bank transfer to {bank.accountName}, sort code {bank.sortCode.replace(/(\d\d)(?=\d)/g, "$1-")}, account number {bank.accountNumber}. Use the invoice number as the reference.
      </p>
    </section>
  );
}

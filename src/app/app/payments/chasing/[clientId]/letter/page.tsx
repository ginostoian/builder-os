import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BankDetails } from "@/components/app/chasing/statement";
import { SendLetter } from "@/components/app/chasing/chase-buttons";
import { PrintFrame } from "@/components/app/chasing/print-frame";
import { PrintButton } from "@/components/portal/print-button";
import { requirePermission, withSession } from "@/auth/session";
import { DEBT_PROTOCOL_URL, type LetterSnapshot, type LetterTo } from "@/core/chasing";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";
import { id as uuid } from "@/core/schemas";
import { clientAccount, draftLetter, sentLetter } from "@/db/chasing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Letter before action" };

/** The letter before action: a draft that follows today's figures, or (`?sent=`) one that was posted. */
export default async function LetterPage({ params, searchParams }: { params: Promise<{ clientId: string }>; searchParams: Promise<{ to?: string | string[]; sent?: string | string[] }> }) {
  const session = await requirePermission("invoices.manage");
  const { clientId } = await params;
  const q = await searchParams;
  const sentId = typeof q.sent === "string" ? q.sent : null;
  if (!uuid.safeParse(clientId).success || (sentId && !uuid.safeParse(sentId).success)) notFound();
  const data = await withSession(session, async (tx) => ({
    account: await clientAccount(tx, session.orgId, clientId),
    sent: sentId ? await sentLetter(tx, session.orgId, clientId, sentId) : null,
  }));
  if (!data.account || (sentId && !data.sent)) notFound();
  const { client, company } = data.account;
  const to: LetterTo = client.kind === "homeowner" || q.to === "person" ? "person" : "company";
  const letter = data.sent ?? draftLetter(data.account, to, session.memberName);
  if (!letter) notFound();
  const missing = [!company.address && "your business address (Settings)", !client.address && "their address (on the client)", !company.bank && "your bank details (Settings, Payments)"].filter(Boolean);
  const here = `/app/payments/chasing/${clientId}`;
  return (
    <PrintFrame
      back={here}
      backLabel={client.name}
      actions={
        <>
          <PrintButton />
          {!data.sent && missing.length === 0 && <SendLetter clientId={clientId} to={to} />}
        </>
      }
      notice={
        <div className="flex flex-col gap-3">
          {!data.sent && client.kind === "business" && (
            <nav aria-label="Who it's to" className="flex flex-wrap items-center gap-2">
              <span className="text-ink-2">They are:</span>
              {(
                [
                  ["company", "A limited company or LLP"],
                  ["person", "A sole trader"],
                ] as const
              ).map(([k, label]) => (
                <Link key={k} href={`${here}/letter?to=${k}`} aria-current={to === k ? "page" : undefined} className={cn("rounded-full px-3 py-1 text-[12.5px] font-medium", to === k ? "bg-ink text-white" : "bg-white text-ink-2 shadow-ring hover:text-ink")}>
                  {label}
                </Link>
              ))}
            </nav>
          )}
          {missing.length > 0 && !data.sent && <p className="rounded-[10px] bg-warning-soft px-4 py-2.5 text-warning">Before you can send this, add {missing.join(" and ")}.</p>}
          <div className="rounded-[10px] bg-white px-4 py-3 text-ink-2 shadow-ring">
            <p className="font-medium text-ink">{data.sent ? `Posted ${longDate(letter.date)}. They have until ${longDate(letter.replyBy)}.` : "Before you post it"}</p>
            <ul className="mt-1 list-disc pl-4">
              {data.sent ? null : <li>Check every figure and the address. This is the last step before court, so ring them first if you haven&apos;t.</li>}
              <li>Print it, sign it and post it the same day. Ask for proof of postage. If they&apos;ve asked for everything by email, email it too.</li>
              <li>
                Put the{" "}
                <Link href={`${here}/statement`} className="underline underline-offset-2">
                  statement
                </Link>{" "}
                in with it.
                {letter.to === "person" && (
                  <>
                    {" "}
                    For a person or sole trader you must also enclose the forms at the end of the{" "}
                    <a href={DEBT_PROTOCOL_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      Pre-Action Protocol for Debt Claims
                    </a>
                    : the Information Sheet, Reply Form and Financial Statement. A judge can hold it against you if you leave them out.
                  </>
                )}
              </li>
              <li>This is for England and Wales. Scotland and Northern Ireland have their own courts and rules. For a large sum or a real dispute, speak to a solicitor first.</li>
            </ul>
          </div>
        </div>
      }
    >
      <Letter letter={letter} />
    </PrintFrame>
  );
}

function Letter({ letter: l }: { letter: LetterSnapshot }) {
  const extras = l.totals.interest + l.totals.compensation > 0;
  return (
    <article className="flex flex-col gap-4">
      <div className="ml-auto text-right">
        <div className="font-semibold">{l.from.name}</div>
        {l.from.address && <div className="whitespace-pre-line">{l.from.address}</div>}
        <div>{[l.from.phone, l.from.email].filter(Boolean).join(" · ")}</div>
      </div>
      <div>
        <div>{l.client.name}</div>
        {l.client.address && <div>{l.client.address}</div>}
      </div>
      <div>{longDate(l.date)}</div>
      <h1 className="text-[15px] font-semibold">Letter before action: {formatGBP(l.totals.total)} owed</h1>
      <p>Dear {l.client.name},</p>
      <p>{l.paragraphs[0]}</p>
      <table className="w-full text-left">
        <thead className="border-b border-hairline text-[12px] text-subtle">
          <tr>
            <th className="py-1.5 pr-3 font-medium">Invoice</th>
            <th className="py-1.5 pr-3 font-medium">Due</th>
            <th className="py-1.5 pr-3 text-right font-medium">Amount</th>
            {extras && <th className="py-1.5 pr-3 text-right font-medium">Interest</th>}
            {extras && <th className="py-1.5 text-right font-medium">Compensation</th>}
          </tr>
        </thead>
        <tbody className="tabular">
          {l.lines.map((i) => (
            <tr key={i.ref} className="border-b border-hairline align-top">
              <td className="py-1.5 pr-3">
                {i.ref}
                <span className="block text-[12px] text-subtle">{i.description}</span>
              </td>
              <td className="py-1.5 pr-3">{longDate(i.due)}</td>
              <td className="py-1.5 pr-3 text-right">{formatGBP(i.amount)}</td>
              {extras && <td className="py-1.5 pr-3 text-right">{formatGBP(i.interest)}</td>}
              {extras && <td className="py-1.5 text-right">{formatGBP(i.compensation)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-right font-semibold">Total: {formatGBP(l.totals.total)}</p>
      {l.paragraphs.slice(1).map((p) => (
        <p key={p}>{p}</p>
      ))}
      <BankDetails bank={l.bank} />
      <div className="print:break-inside-avoid">
        <p>Yours sincerely,</p>
        <p className="mt-12 font-medium">{l.signedBy}</p>
        <p>{l.from.name}</p>
      </div>
      <p className="text-[12.5px] text-ink-2">Enclosed: {l.enclosures.join("; ")}.</p>
    </article>
  );
}

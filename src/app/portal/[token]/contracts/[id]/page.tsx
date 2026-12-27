import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, ShieldCheck } from "lucide-react";
import { ContractPaper } from "@/components/contracts/contract-view";
import { CancelContract } from "@/components/portal/cancellation";
import { ContractSign } from "@/components/portal/contract-sign";
import { PortalBlocked } from "@/components/portal/portal-gate";
import { PrintButton } from "@/components/portal/print-button";
import { CompanyMark } from "@/components/portal/quote-document";
import { longDate } from "@/core/quote-snapshot";
import { id as uuid } from "@/core/schemas";
import { withTenant } from "@/db";
import { cancelRights, contractCancellation } from "@/db/cancellations";
import { portalContract } from "@/db/contracts";
import { portalHeader } from "@/db/portal";
import { requirePortal } from "@/server/portal-auth";

export const metadata: Metadata = { title: { absolute: "Your contract" } };

/** The client reads the contract, signs it or asks for a change. Afterwards, their copy. */
export default async function PortalContractPage({ params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const access = await requirePortal(token);
  if (!access) return <PortalBlocked token={token} />;
  if (!uuid.safeParse(id).success) notFound();
  const data = await withTenant(access.orgId, async (tx) => {
    const header = await portalHeader(tx, access.orgId, access.clientId);
    const v = await portalContract(tx, access.orgId, access.clientId, id);
    if (!header) return null;
    return { header, v, rights: v?.quoteId && v.signedAt ? await cancelRights(tx, access.orgId, v.quoteId) : null, cancelled: v?.quoteId && v.quoteStatus === "cancelled" ? ((await contractCancellation(tx, access.orgId, v.quoteId)) ?? null) : null };
  });
  if (!data) notFound();
  const { v } = data;
  const s = v?.snapshot;
  const company = data.header.company.tradingName ?? data.header.company.name;
  return (
    <div className="min-h-screen bg-muted font-sans text-[13.5px] text-ink antialiased print:bg-white">
      <header className="flex h-[60px] items-center gap-3 border-b border-hairline bg-card px-4 sm:px-10 print:hidden">
        <Link href={`/portal/${token}`} aria-label="Back to your quotes and projects" className="flex size-8 items-center justify-center rounded-md text-subtle hover:bg-accent">
          <ChevronLeft className="size-4" />
        </Link>
        <CompanyMark company={data.header.company} />
        <div className="min-w-0 flex-1 truncate font-semibold">{company}</div>
        {s && <PrintButton />}
      </header>
      <main className="mx-auto flex max-w-[820px] flex-col gap-4 px-4 py-6 sm:py-8 print:max-w-none print:p-0">
        {!v || !s ? (
          <section className="rounded-[14px] bg-card px-6 py-10 text-center shadow-ring">
            <h1 className="text-lg font-semibold">This contract isn&apos;t here right now</h1>
            <p className="mt-1.5 text-ink-2">{company} may be updating it. They&apos;ll send it again when it&apos;s ready.</p>
          </section>
        ) : (
          <>
            {v.signedAt ? (
              <section className="rounded-[14px] bg-card px-5 py-4 shadow-ring print:hidden">
                {data.cancelled === null && (
                  <div className="flex items-center gap-2 font-semibold text-success">
                    <Check className="size-4" />
                    You signed this on {longDate(v.signedAt)}
                  </div>
                )}
                {s.quote && <CancelContract token={token} company={company} quoteNumber={s.quote.number} rights={data.rights} cancelled={data.cancelled} hasNotice={s.blocks.cancellation !== null} />}
              </section>
            ) : (
              <p className="px-1 text-ink-2">
                {company} has sent you this contract for {s.project.name}. Read it through, then sign it or ask for a change at the bottom.
              </p>
            )}
            <ContractPaper title={s.title} data={s} doc={s.doc} values={s.values} company={s.signedBy} client={v.signedAt ? { fullName: v.fullName!, signature: v.signature!, at: v.signedAt } : null} reference={v.contentHash} />
            {!v.signedAt && <ContractSign token={token} contractId={id} contentHash={v.contentHash} company={company} canCancel={s.blocks.cancellation !== null} note={v.changeNote} />}
          </>
        )}
        <div className="flex items-center gap-1.5 px-1 text-xs text-subtle print:hidden">
          <ShieldCheck className="size-[13px]" />
          Private link from {company}. Powered by Builder OS.
        </div>
      </main>
    </div>
  );
}

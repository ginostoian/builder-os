import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { PrintButton } from "@/components/app/costs/print-button";
import { ContractPaper } from "@/components/contracts/contract-view";
import { id as uuid } from "@/core/schemas";
import { getContract } from "@/db/contracts";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Contract" };

export default async function PrintContractPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("contracts.edit");
  const { id } = await params;
  if (!uuid.safeParse(id).success || !(await hasFeature("contracts"))) notFound();
  const c = await withSession(session, (tx) => getContract(tx, session.orgId, id, session.memberId));
  if (!c) notFound();
  const v = c.status === "draft" ? null : c.version;
  const s = v?.snapshot;
  const { company, client, project, quote } = c.facts;
  return (
    <div className="min-h-screen bg-muted text-[13.5px] dark:bg-background print:bg-white">
      <header className="flex h-[60px] items-center gap-3 border-b border-hairline bg-card px-4 sm:px-10 print:hidden">
        <Link href={`/app/contracts/${c.id}`} className="flex min-w-0 items-center gap-1 text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4 flex-none" />
          <span className="truncate">{c.title}</span>
        </Link>
        <span className="flex-1" />
        <PrintButton />
      </header>
      <main className="mx-auto max-w-[820px] px-4 py-6 sm:py-8 print:max-w-none print:p-0">
        <ContractPaper
          title={s?.title ?? c.title}
          draft={!v?.signedAt}
          data={s ?? { company, client: { name: client.name }, project: { name: project.name }, quote: quote && quote.snapshot.quote, blocks: c.blocks }}
          doc={s?.doc ?? c.doc}
          values={s?.values ?? c.values}
          company={s?.signedBy ?? null}
          client={v?.signedAt ? { fullName: v.fullName!, signature: v.signature!, at: v.signedAt } : null}
          reference={v?.contentHash}
        />
      </main>
    </div>
  );
}

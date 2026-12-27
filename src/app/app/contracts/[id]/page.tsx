import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ContractEditor } from "@/components/contracts/contract-editor";
import { blocksAvailable } from "@/core/contracts/contract";
import { quoteRef } from "@/core/quote";
import { id as uuid } from "@/core/schemas";
import { acceptedQuotes, getContract } from "@/db/contracts";
import { ensurePortalToken } from "@/db/sending";
import { emailConfigured } from "@/server/email";
import { appOrigin, portalContractUrl } from "@/server/origin";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Contract" };

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("contracts.edit");
  if (!(await hasFeature("contracts"))) return <LiveAppShell active="contracts">{null}</LiveAppShell>;
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const data = await withSession(session, async (tx) => {
    const c = await getContract(tx, session.orgId, id, session.memberId);
    if (!c) return null;
    return { c, quotes: await acceptedQuotes(tx, session.orgId, c.facts.client.id), token: c.version ? await ensurePortalToken(tx, session.orgId, c.version.clientId) : null };
  });
  if (!data) notFound();
  const { c } = data;
  const { company, client, project, quote } = c.facts;
  const v = c.version;
  const s = v?.snapshot;
  return (
    <LiveAppShell active="contracts" crumbs={[project.name, "Contract"]}>
      <ContractEditor
        key={c.id}
        signer={session.memberName}
        emailEnabled={emailConfigured()}
        quotes={data.quotes.map((q) => ({ id: q.id, ref: quoteRef(q.number), title: q.title, totalPence: q.totalPence }))}
        contract={{
          id: c.id,
          revision: c.revision,
          sentCount: v?.versionNo ?? 0,
          title: c.title,
          kind: c.kind,
          doc: c.doc,
          status: c.status,
          quoteId: quote ? c.quoteId : null,
          project: { id: project.id, name: project.name },
          client: { id: client.id, name: client.name, kind: client.kind, email: client.email, phone: client.phone },
          values: c.values,
          data: { company, client: { name: client.name }, project: { name: project.name }, quote: quote && { number: quote.snapshot.quote.number, ref: quote.snapshot.quote.ref, title: quote.snapshot.quote.title }, blocks: c.blocks },
          available: blocksAvailable(c.blocks),
          sent: v && s && data.token
            ? {
                doc: s.doc,
                title: s.title,
                values: s.values,
                data: s,
                sentAt: v.sentAt,
                signedBy: s.signedBy,
                client: v.signedAt ? { fullName: v.fullName!, signature: v.signature!, at: v.signedAt } : null,
                startEarly: v.startEarly,
                changeNote: v.changeNote,
                hash: v.contentHash,
                url: portalContractUrl(await appOrigin(), data.token, c.id),
              }
            : null,
        }}
      />
    </LiveAppShell>
  );
}

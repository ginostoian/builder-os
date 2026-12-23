import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmailStatement } from "@/components/app/chasing/chase-buttons";
import { PrintFrame } from "@/components/app/chasing/print-frame";
import { Statement } from "@/components/app/chasing/statement";
import { PrintButton } from "@/components/portal/print-button";
import { requirePermission, withSession } from "@/auth/session";
import { ukToday } from "@/core/payment-plan";
import { id as uuid } from "@/core/schemas";
import { clientAccount } from "@/db/chasing";
import { emailConfigured } from "@/server/email";

export const metadata: Metadata = { title: "Statement of account" };

export default async function StatementPage({ params }: { params: Promise<{ clientId: string }> }) {
  const session = await requirePermission("invoices.manage");
  const { clientId } = await params;
  if (!uuid.safeParse(clientId).success) notFound();
  const today = ukToday();
  const account = await withSession(session, (tx) => clientAccount(tx, session.orgId, clientId, today));
  if (!account) notFound();
  return (
    <PrintFrame
      back={`/app/payments/chasing/${clientId}`}
      backLabel={account.client.name}
      actions={
        <>
          <PrintButton />
          {emailConfigured() && account.client.email && account.open.length > 0 && <EmailStatement clientId={clientId} to={account.client.email} />}
        </>
      }
    >
      <Statement account={account} today={today} />
    </PrintFrame>
  );
}

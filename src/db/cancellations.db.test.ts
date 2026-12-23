/** Cancelling an accepted quote within 14 days (or on record by the team), as the app role. */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appUrl } from "@/test/db-urls";
import { CancelError, cancelContract, cancelledMoney, contractCancellation } from "./cancellations";
import { createClient } from "./clients";
import { ukToday } from "@/core/payment-plan";
import { closeDb, withTenant, type Tx } from "./index";
import { InvoiceError, createInvoice, getInvoice, markPaid, savePaymentSettings } from "./invoices";
import { decide, portalQuote } from "./portal";
import { createQuote, getQuote, saveQuote } from "./quotes";
import { organizations } from "./schema";
import { reviseQuote, sendQuote } from "./sending";

const line = { name: "Skim", qty: 10, unit: "m²", ratePence: 10_000, markupBps: 0, noteVisible: false, kind: "normal" as const };
const reason = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof CancelError || e instanceof InvoiceError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)),
  );
const evidence = { ip: "203.0.113.9", userAgent: "test" };

async function newOrg() {
  const orgId = randomUUID();
  const memberId = await withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${`org_${orgId.replaceAll("-", "")}`}, 'Hale & Sons')`);
    await tx.update(organizations).set({ contactAddress: "Unit 4, Leeds", contactEmail: "office@hale.example" }).where(eq(organizations.id, orgId));
    await savePaymentSettings(tx, orgId, { bankAccountName: "Hale", bankSortCode: "123456", bankAccountNumber: "12345678", paymentTermsDays: 14, remindersEnabled: true });
    const rows = await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + orgId.slice(0, 8)}, 'admin', 'Jo') returning id`);
    return rows[0].id;
  });
  return { orgId, memberId };
}

async function accepted(tx: Tx, orgId: string, memberId: string, o: { kind?: "homeowner" | "business"; notice?: boolean; startEarly?: boolean } = {}) {
  const clientId = await createClient(tx, orgId, { name: "Sarah Hale", kind: o.kind });
  const quoteId = await createQuote(tx, orgId, { clientId, title: "Kitchen" });
  const q = (await getQuote(tx, orgId, quoteId))!;
  const stages = [randomUUID(), randomUUID()];
  await saveQuote(tx, orgId, {
    quoteId,
    baseVersion: 0,
    ops: [{ op: "addLine", sectionId: q.sections[0].id, lineId: randomUUID(), position: 0, line }],
    paymentPlan: [
      { id: stages[0], label: "Deposit", amountKind: "percent", amountValue: 2500, dueKind: "on_acceptance" },
      { id: stages[1], label: "Completion", amountKind: "balance", dueKind: "milestone" },
    ],
  });
  const sent = await sendQuote(tx, orgId, { quoteId, baseVersion: (await getQuote(tx, orgId, quoteId))!.quote.version, memberId, cancellationNotice: o.notice });
  await decide(tx, orgId, clientId, q.quote.number, { decision: "accepted", fullName: "Sarah Hale", signature: "Sarah Hale", agree: true, startEarly: o.startEarly }, evidence);
  return { clientId, quoteId, number: q.quote.number, stages, snapshot: sent.snapshot };
}
const days = (n: number) => new Date(Date.now() + n * 86_400_000);

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(async () => {
  await closeDb();
});

describe("cancelling a contract", () => {
  it("puts the notice on homeowners' quotes only, unless whoever sends it says otherwise", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      expect((await accepted(tx, orgId, memberId)).snapshot.cancellation).toEqual({ address: "Unit 4, Leeds", email: "office@hale.example", phone: null });
      expect((await accepted(tx, orgId, memberId, { kind: "business" })).snapshot.cancellation).toBeUndefined();
      expect((await accepted(tx, orgId, memberId, { notice: false })).snapshot.cancellation).toBeUndefined();
      expect((await accepted(tx, orgId, memberId, { kind: "business", notice: true })).snapshot.cancellation).toBeDefined();
    });
  });

  it("lets the client cancel within 14 days, once: unpaid invoices go, paid ones are left to refund", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      const c = await accepted(tx, orgId, memberId);
      const deposit = await createInvoice(tx, orgId, { quoteId: c.quoteId, stageId: c.stages[0], memberId });
      const rest = await createInvoice(tx, orgId, { quoteId: c.quoteId, stageId: c.stages[1], memberId });
      await markPaid(tx, orgId, deposit.id, ukToday());
      const by = { clientId: c.clientId, fullName: "Sarah Hale", note: "Changed our minds", ...evidence };
      expect(await reason(cancelContract(tx, orgId, { number: c.number }, by, days(16)))).toBe("too_late");
      const r = await cancelContract(tx, orgId, { number: c.number }, by);
      expect(r).toEqual({ quoteId: c.quoteId, voided: [rest.id] });
      expect((await getInvoice(tx, orgId, rest.id))!.status).toBe("void");
      expect(await cancelledMoney(tx, orgId, c.quoteId)).toEqual({ paid: deposit.totalPence, unpaid: 0 });
      const seen = (await portalQuote(tx, orgId, c.clientId, c.number))!;
      expect(seen.cancelled).toMatchObject({ fullName: "Sarah Hale", startEarly: false });
      expect(await reason(cancelContract(tx, orgId, { number: c.number }, by))).toBe("not_accepted");
      // Nothing more can be invoiced, and it can't be reopened.
      expect(await reason(createInvoice(tx, orgId, { quoteId: c.quoteId, stageId: c.stages[1], memberId }))).toBe("not_accepted");
      await expect(reviseQuote(tx, orgId, c.quoteId, memberId)).rejects.toThrow();
    });
  });

  it("keeps invoices when they'd asked for an early start, because work done can be charged", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      const c = await accepted(tx, orgId, memberId, { startEarly: true });
      const deposit = await createInvoice(tx, orgId, { quoteId: c.quoteId, stageId: c.stages[0], memberId });
      expect((await cancelContract(tx, orgId, { number: c.number }, { clientId: c.clientId, fullName: "Sarah Hale", ...evidence })).voided).toEqual([]);
      expect(await cancelledMoney(tx, orgId, c.quoteId)).toEqual({ paid: 0, unpaid: deposit.totalPence });
      expect(await reason(createInvoice(tx, orgId, { quoteId: c.quoteId, stageId: c.stages[1], memberId }))).toBe("ok");
    });
  });

  it("gives a client no button without the notice, but the team can still record it", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      const c = await accepted(tx, orgId, memberId, { kind: "business" });
      expect(await reason(cancelContract(tx, orgId, { number: c.number }, { clientId: c.clientId, fullName: "Sarah", ...evidence }))).toBe("too_late");
      await cancelContract(tx, orgId, { quoteId: c.quoteId }, { memberId, fullName: "Sarah", note: "Rang us" }, days(40));
      expect(await contractCancellation(tx, orgId, c.quoteId)).toMatchObject({ memberId, note: "Rang us", startEarly: null });
    });
  });

  it("can't reach another client's or company's quote, and can't be edited afterwards", async () => {
    const a = await newOrg();
    const b = await newOrg();
    const c = await withTenant(a.orgId, (tx) => accepted(tx, a.orgId, a.memberId));
    await withTenant(a.orgId, async (tx) => {
      const other = await createClient(tx, a.orgId, { name: "Someone else" });
      expect(await reason(cancelContract(tx, a.orgId, { number: c.number }, { clientId: other, fullName: "X", ...evidence }))).toBe("not_found");
    });
    await withTenant(b.orgId, async (tx) => expect(await reason(cancelContract(tx, a.orgId, { quoteId: c.quoteId }, { memberId: b.memberId, fullName: "X" }))).toBe("not_found"));
    await withTenant(a.orgId, (tx) => cancelContract(tx, a.orgId, { quoteId: c.quoteId }, { memberId: a.memberId, fullName: "Sarah" }));
    expect(await reason(withTenant(a.orgId, (tx) => tx.execute(sql`update contract_cancellations set full_name = 'X'`)))).toBe("42501");
    expect(await reason(withTenant(a.orgId, (tx) => tx.execute(sql`delete from contract_cancellations`)))).toBe("42501");
  });
});

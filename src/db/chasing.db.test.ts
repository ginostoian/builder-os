/** Aged debt, the chase log and letters before action, as the app role. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, ukToday } from "@/core/payment-plan";
import { appUrl } from "@/test/db-urls";
import { agedDebt, clientAccount, logChase, recordLetter, sentLetter } from "./chasing";
import { createClient } from "./clients";
import { closeDb, withTenant, type Tx } from "./index";
import { createInvoice, markPaid, savePaymentSettings } from "./invoices";
import { decide } from "./portal";
import { createQuote, getQuote, saveQuote } from "./quotes";
import { sendQuote } from "./sending";

/** Calendar days, not 24-hour steps: those land a day out near midnight once the clocks have changed. */
const iso = (n: number) => addDays(ukToday(), n);
const code = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => String((e as { cause?: { code?: string } }).cause?.code ?? e));

async function newOrg() {
  const orgId = randomUUID();
  const memberId = await withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${`org_${orgId.replaceAll("-", "")}`}, 'Hale & Sons')`);
    await savePaymentSettings(tx, orgId, { bankAccountName: "Hale", bankSortCode: "123456", bankAccountNumber: "12345678", paymentTermsDays: 14, remindersEnabled: true });
    const rows = await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + orgId.slice(0, 8)}, 'admin', 'Jo') returning id`);
    return rows[0].id;
  });
  return { orgId, memberId };
}

/** A client with £600 and £600 invoices, the first issued `days` ago on 14-day terms, the second today. */
async function owing(tx: Tx, orgId: string, memberId: string, kind: "homeowner" | "business", days: number) {
  const clientId = await createClient(tx, orgId, { name: kind === "business" ? "Acme Ltd" : "Sarah Hale", kind });
  const quoteId = await createQuote(tx, orgId, { clientId, title: "Kitchen" });
  const q = (await getQuote(tx, orgId, quoteId))!;
  const stages = [randomUUID(), randomUUID()];
  await saveQuote(tx, orgId, {
    quoteId,
    baseVersion: 0,
    ops: [{ op: "addLine", sectionId: q.sections[0].id, lineId: randomUUID(), position: 0, line: { name: "Skim", qty: 1, unit: "job", ratePence: 100_000, markupBps: 0, noteVisible: false, kind: "normal" } }],
    paymentPlan: [
      { id: stages[0], label: "Deposit", amountKind: "percent", amountValue: 5000, dueKind: "on_acceptance" },
      { id: stages[1], label: "Completion", amountKind: "balance", dueKind: "milestone" },
    ],
  });
  await sendQuote(tx, orgId, { quoteId, baseVersion: (await getQuote(tx, orgId, quoteId))!.quote.version, memberId });
  await decide(tx, orgId, clientId, q.quote.number, { decision: "accepted", fullName: "S", signature: "S", agree: true }, { ip: null, userAgent: null });
  const late = await createInvoice(tx, orgId, { quoteId, stageId: stages[0], memberId }, iso(-days));
  await createInvoice(tx, orgId, { quoteId, stageId: stages[1], memberId });
  return { clientId, late };
}

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(async () => {
  await closeDb();
});

describe("chasing late payment", () => {
  it("lists who's overdue by age, oldest first, with broken promises", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      const recent = await owing(tx, orgId, memberId, "homeowner", 20);
      const old = await owing(tx, orgId, memberId, "business", 100);
      await owing(tx, orgId, memberId, "homeowner", 5); // not late yet
      await logChase(tx, orgId, { clientId: old.clientId, kind: "promise", promisedOn: iso(-2), memberId });
      const rows = await agedDebt(tx, orgId);
      expect(rows.map((r) => [r.clientId, r.oldestDays, r.bands, r.brokenPromise])).toEqual([
        [old.clientId, 86, [0, 0, 60_000, 0], true],
        [recent.clientId, 6, [60_000, 0, 0, 0], false],
      ]);
      await markPaid(tx, orgId, recent.late.id, ukToday());
      expect(await agedDebt(tx, orgId)).toHaveLength(1);
      const account = (await clientAccount(tx, orgId, recent.clientId))!;
      expect([account.open.length, account.late.length, account.paid.length]).toEqual([1, 0, 1]);
      // Nothing late: no letter.
      expect(await recordLetter(tx, orgId, { clientId: recent.clientId, to: "person", signedBy: "Jo", memberId })).toBeNull();
    });
  });

  it("keeps the letter as sent, and treats a homeowner as a person whatever's asked", async () => {
    const { orgId, memberId } = await newOrg();
    await withTenant(orgId, async (tx) => {
      const home = await owing(tx, orgId, memberId, "homeowner", 60);
      const id = (await recordLetter(tx, orgId, { clientId: home.clientId, to: "company", signedBy: "Jo", memberId }))!;
      expect(await sentLetter(tx, orgId, home.clientId, id)).toMatchObject({ to: "person", replyBy: iso(30), totals: { amount: 60_000, interest: 0, total: 60_000 } });
      expect((await agedDebt(tx, orgId))[0]).toMatchObject({ lastKind: "letter", letterReplyBy: iso(30) });
      const firm = await owing(tx, orgId, memberId, "business", 60);
      const letter = (await sentLetter(tx, orgId, firm.clientId, (await recordLetter(tx, orgId, { clientId: firm.clientId, to: "company", signedBy: "Jo", memberId }))!))!;
      expect(letter.replyBy).toBe(iso(14));
      expect(letter.totals.compensation).toBe(4_000);
      // One client's letter can't be opened from another's page.
      expect(await sentLetter(tx, orgId, firm.clientId, id)).toBeNull();
    });
  });

  it("stays inside the company, and can't be edited", async () => {
    const a = await newOrg();
    const b = await newOrg();
    const c = await withTenant(a.orgId, async (tx) => {
      const o = await owing(tx, a.orgId, a.memberId, "homeowner", 60);
      await logChase(tx, a.orgId, { clientId: o.clientId, kind: "call", body: "Rang", memberId: a.memberId });
      return o;
    });
    await withTenant(b.orgId, async (tx) => {
      expect(await agedDebt(tx, a.orgId)).toEqual([]);
      expect(await clientAccount(tx, a.orgId, c.clientId)).toBeUndefined();
    });
    expect(await code(withTenant(b.orgId, (tx) => logChase(tx, b.orgId, { clientId: c.clientId, kind: "call", memberId: b.memberId })))).toBe("23503");
    expect(await code(withTenant(a.orgId, (tx) => tx.execute(sql`update chase_log set body = 'x'`)))).toBe("42501");
    expect(await code(withTenant(a.orgId, (tx) => tx.execute(sql`delete from chase_log`)))).toBe("42501");
  });
});

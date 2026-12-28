/**
 * The QuickBooks sync end to end against real Postgres and a fake QuickBooks (fetch is stubbed): invoices
 * with the right VAT code and job, payments one way and back, voids, retries that don't duplicate, rounding,
 * token refresh, connecting, and never mixing up two QuickBooks companies.
 */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { QBO_REVOKE_URL, QBO_TOKEN_URL } from "@/core/quickbooks";
import type { QuoteLineInput } from "@/core/schemas";
import { appUrl } from "@/test/db-urls";
import { closeDb, findOrgByQboRealm, findOrgsWithDueQboJobs, findOrgsWithQbo, withTenant } from "@/db";
import { createClient } from "@/db/clients";
import { createInvoice, getInvoice, markPaid, markUnpaid, savePaymentSettings, voidInvoice } from "@/db/invoices";
import { decide } from "@/db/portal";
import { deleteQboConnection, getQboConnection, qboActivity, qboLink, queueQboInvoice, retryFailedQboJobs, saveQboConnection, saveQboSettings } from "@/db/quickbooks";
import { createQuote, getQuote, saveQuote } from "@/db/quotes";
import { organizations, qboConnections, qboJobs } from "@/db/schema";
import { sendQuote } from "@/db/sending";
import { saveXeroConnection } from "@/db/xero";
import { openToken, realmKey, sealToken } from "./client";
import { runQuickBooksDaily } from "./daily";
import { quickBooksReport } from "./reports";
import { completeConnection, NotUkError, QuickBooksTakenError, XeroConnectedError } from "./setup";
import { pullPayments, runQuickBooksSync } from "./sync";

const TODAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/London",
}).format(new Date());
const BANK = "35";
const newRealm = () => String(Math.floor(Math.random() * 1e15) + 1e15);

type Rec = Record<string, unknown> & { Id: string; SyncToken: string };
type FakeInv = Rec & {
  DocNumber?: string;
  TotalAmt: number;
  Balance: number;
  PrivateNote: string;
  CustomerRef: { value: string };
  Line: {
    Amount: number;
    SalesItemLineDetail: { TaxCodeRef?: { value: string } };
  }[];
  TxnTaxDetail: { TotalTax: number; TaxLine: { Amount: number }[] };
  LinkedTxn: { TxnId: string; TxnType: string }[];
};

/** A small in-memory QuickBooks that behaves like the real one where it matters. */
function fakeQuickBooks() {
  let next = 100;
  const x = {
    vat: true,
    currency: "GBP",
    customNumbers: true,
    /** Added to the VAT QuickBooks works out, as if it had rounded differently. */
    rounding: 0,
    taxCodes: [
      ["2", "20.0% S", 20],
      ["3", "5.0% R", 5],
      ["4", "0.0% Z", 0],
      ["5", "20.0% RC", 0],
      ["6", "20.0% RC CIS", 0],
    ] as [string, string, number][],
    takenNames: [] as string[],
    customers: [] as (Rec & {
      DisplayName: string;
      Job?: boolean;
      ParentRef?: { value: string };
      PrimaryEmailAddr?: { Address: string };
      CurrencyRef?: { value: string };
      Active: boolean;
    })[],
    invoices: [] as FakeInv[],
    payments: [] as (Rec & {
      TotalAmt: number;
      TxnDate: string;
      DepositToAccountRef: { value: string };
      Line: { LinkedTxn: { TxnId: string }[] }[];
    })[],
    items: [] as Rec[],
    calls: [] as string[],
    tokenCalls: 0,
    tokenFails: false,
    revoked: [] as string[],
    dropReplyTo: null as string | null,
    failWith: null as { on: string; status: number; body: unknown } | null,
  };
  const seen = new Map<string, unknown>();
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const fault = (code: string, Message: string) =>
    json(400, {
      Fault: {
        Error: [{ Message, Detail: Message, code }],
        type: "ValidationFault",
      },
    });
  const total = (inv: FakeInv) => {
    const net = inv.Line.reduce((a, l) => a + Math.round(l.Amount * 100), 0);
    const rate = x.taxCodes.find(([id]) => id === inv.Line[0].SalesItemLineDetail.TaxCodeRef?.value)?.[2] ?? 0;
    const tax = x.vat && rate ? Math.round((net * rate) / 100) + x.rounding : 0;
    inv.TxnTaxDetail = {
      TotalTax: tax / 100,
      TaxLine: tax ? [{ Amount: tax / 100 }] : [],
    };
    inv.TotalAmt = inv.Balance = (net + tax) / 100;
  };
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    const method = init?.method ?? "GET";
    if (url.href === QBO_REVOKE_URL) {
      x.revoked.push(JSON.parse(String(init?.body)).token);
      return json(200, {});
    }
    if (url.href === QBO_TOKEN_URL) {
      x.tokenCalls++;
      return x.tokenFails
        ? json(400, { error: "invalid_grant" })
        : json(200, {
            access_token: `access-${x.tokenCalls}`,
            refresh_token: `refresh-${x.tokenCalls}`,
            expires_in: 3600,
          });
    }
    expect(url.searchParams.get("minorversion")).toBe("75");
    const path = url.pathname.replace(/^\/v3\/company\/\d+/, "");
    const op = url.searchParams.get("operation");
    const call = `${method} ${path}${op ? `?${op}` : ""}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    x.calls.push(call);
    const asked = /from (\w+)/.exec(url.searchParams.get("query") ?? "")?.[1];
    if (x.failWith && [call, `query ${asked}`].includes(x.failWith.on)) {
      const f = x.failWith;
      x.failWith = null;
      return json(f.status, f.body);
    }
    const reply = (b: unknown) => {
      if (x.dropReplyTo === call) {
        x.dropReplyTo = null;
        throw new TypeError("fetch failed");
      }
      return json(200, b);
    };
    if (path === "/preferences")
      return reply({
        Preferences: {
          TaxPrefs: { UsingSalesTax: x.vat },
          CurrencyPrefs: { HomeCurrency: { value: x.currency } },
          SalesFormsPrefs: { CustomTxnNumbers: x.customNumbers },
        },
      });
    if (path.startsWith("/companyinfo/")) return reply({ CompanyInfo: { CompanyName: "Sparks Electrical Ltd" } });
    if (path === "/reports/ProfitAndLoss") {
      const days = (Date.parse(url.searchParams.get("end_date")!) - Date.parse(url.searchParams.get("start_date")!)) / 86_400_000;
      expect(days).toBeLessThan(184);
      const byJob = url.searchParams.get("summarize_column_by") === "Customers";
      return reply({
        Columns: {
          Column: (byJob ? ["", "Q-0001 Rewire", "TOTAL"] : ["", "Total"]).map((ColTitle) => ({ ColTitle })),
        },
        Rows: {
          Row: [
            {
              group: "Income",
              Summary: {
                ColData: ["Total Income", "1000.00", "1000.00"].map((value) => ({ value })),
              },
            },
            {
              group: "NetIncome",
              Summary: {
                ColData: ["Profit", "400.00", "400.00"].map((value) => ({
                  value,
                })),
              },
            },
          ],
        },
      });
    }
    if (path === "/query") {
      const q = url.searchParams.get("query")!;
      const entity = /from (\w+)/.exec(q)![1];
      const eqv = (f: string) => new RegExp(`${f} = '((?:[^'\\\\]|\\\\.)*)'`).exec(q)?.[1].replace(/\\(.)/g, "$1");
      const ids = /Id in \(([^)]*)\)/.exec(q)?.[1].match(/\d+/g);
      const all: Record<string, Record<string, unknown>[]> = {
        Customer: x.customers.filter(
          (c) =>
            c.Active &&
            (eqv("DisplayName") === undefined || c.DisplayName === eqv("DisplayName")) &&
            (eqv("PrimaryEmailAddr") === undefined || c.PrimaryEmailAddr?.Address === eqv("PrimaryEmailAddr")),
        ),
        Invoice: x.invoices.filter(
          (i) => (eqv("DocNumber") === undefined || i.DocNumber === eqv("DocNumber")) && (!ids || ids.includes(i.Id)) && (!/Balance > '0'/.test(q) || i.Balance > 0),
        ),
        Payment: x.payments.filter((p) => !ids || ids.includes(p.Id)),
        TaxCode: x.taxCodes.map(([Id, Name]) => ({ Id, Name, Active: true })),
        Item: x.items,
        Account: [
          { Id: "1", Name: "Sales", AccountType: "Income" },
          {
            Id: BANK,
            Name: "Current account",
            AccountType: "Bank",
            CurrentBalance: 5200.5,
          },
          { Id: "36", Name: "Stripe", AccountType: "Bank", CurrentBalance: 10 },
        ].filter((a) => !/AccountType = 'Bank'/.test(q) || a.AccountType === "Bank"),
      };
      return reply({
        QueryResponse: all[entity].length ? { [entity]: all[entity] } : {},
      });
    }
    // A repeated requestid gets the first answer back.
    const rid = url.searchParams.get("requestid");
    if (rid) expect(rid.length).toBeLessThanOrEqual(50);
    if (rid && seen.has(rid)) return reply(seen.get(rid));
    const done = (b: unknown) => {
      if (rid) seen.set(rid, b);
      return reply(b);
    };
    const rec = () => ({ Id: String(next++), SyncToken: "0" });
    if (call === "POST /item") {
      const i = { ...body, ...rec() };
      x.items.push(i);
      return done({ Item: i });
    }
    if (call === "POST /customer") {
      if (/[:\t\n]/.test(body.DisplayName)) return fault("2040", "Invalid name");
      if (x.takenNames.includes(body.DisplayName) || x.customers.some((c) => c.DisplayName === body.DisplayName)) return fault("6240", "Duplicate Name Exists Error");
      const c = { ...body, ...rec(), Active: true };
      x.customers.push(c);
      return done({ Customer: c });
    }
    const current = (list: Rec[]) => list.find((r) => r.Id === body.Id);
    if (path === "/invoice" && method === "POST") {
      if (!body.Id) {
        const inv = { ...body, ...rec(), LinkedTxn: [] } as FakeInv;
        if (!x.customNumbers) inv.DocNumber = "1042";
        total(inv);
        x.invoices.push(inv);
        return done({ Invoice: { ...inv } });
      }
      const inv = current(x.invoices) as FakeInv;
      if (inv.SyncToken !== body.SyncToken) return fault("5010", "Stale Object Error");
      inv.SyncToken = String(Number(inv.SyncToken) + 1);
      if (op === "void")
        Object.assign(inv, {
          TotalAmt: 0,
          Balance: 0,
          PrivateNote: `Voided - ${inv.PrivateNote}`,
        });
      else {
        inv.TxnTaxDetail = body.TxnTaxDetail;
        inv.TotalAmt = inv.Balance = Math.round(inv.Line.reduce((a, l) => a + l.Amount * 100, 0) + body.TxnTaxDetail.TotalTax * 100) / 100;
      }
      return done({ Invoice: { ...inv } });
    }
    if (path === "/payment" && method === "POST") {
      if (op === "delete") {
        const p = current(x.payments) as (typeof x.payments)[number];
        x.payments.splice(x.payments.indexOf(p), 1);
        const inv = x.invoices.find((i) => i.Id === p.Line[0].LinkedTxn[0].TxnId)!;
        inv.Balance = Math.round((inv.Balance + p.TotalAmt) * 100) / 100;
        inv.LinkedTxn = inv.LinkedTxn.filter((t) => t.TxnId !== p.Id);
        inv.SyncToken = String(Number(inv.SyncToken) + 1);
        return done({ Payment: { Id: p.Id, status: "Deleted" } });
      }
      const p = { ...body, ...rec() };
      const inv = x.invoices.find((i) => i.Id === p.Line[0].LinkedTxn[0].TxnId)!;
      if (inv.CustomerRef.value !== p.CustomerRef.value) return fault("6000", "The customer doesn't match");
      inv.Balance = Math.round((inv.Balance - p.TotalAmt) * 100) / 100;
      inv.LinkedTxn = [...inv.LinkedTxn, { TxnId: p.Id, TxnType: "Payment" }];
      inv.SyncToken = String(Number(inv.SyncToken) + 1);
      x.payments.push(p);
      return done({ Payment: p });
    }
    const one = /^\/(invoice|payment)\/(\d+)$/.exec(path);
    if (one) {
      const r = (one[1] === "invoice" ? x.invoices : x.payments).find((i) => i.Id === one[2]);
      return r ? reply(one[1] === "invoice" ? { Invoice: { ...r } } : { Payment: { ...r } }) : fault("610", "Object Not Found");
    }
    return json(404, { error: `fake QuickBooks has no ${call}` });
  };
  return { x, fetch };
}

const line = (name: string, qty: number, ratePence: number): QuoteLineInput => ({
  name,
  qty,
  unit: "day",
  ratePence,
  markupBps: 0,
  noteVisible: false,
  kind: "normal",
});

async function newOrg() {
  const orgId = randomUUID();
  await withTenant(orgId, (tx) =>
    tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${`org_${orgId.replaceAll("-", "")}`}, 'Sparks Electrical')`),
  );
  const memberId = await withTenant(orgId, async (tx) => {
    const rows = await tx.execute<{ id: string }>(
      sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + orgId.slice(0, 8)}, 'admin', 'Jo') returning id`,
    );
    await savePaymentSettings(tx, orgId, {
      bankAccountName: "Sparks Ltd",
      bankSortCode: "123456",
      bankAccountNumber: "12345678",
      paymentTermsDays: 30,
      remindersEnabled: false,
    });
    await tx.update(organizations).set({ vatNumber: "GB123456789" }).where(eq(organizations.id, orgId));
    return rows[0].id;
  });
  return { orgId, memberId };
}

const realm = (id: string) => ({ realmId: realmKey(id), realmSealed: sealToken(id) });
const tokens = () => ({
  accessToken: sealToken("access-0"),
  refreshToken: sealToken("refresh-0"),
  accessExpiresAt: new Date(Date.now() + 50 * 60_000),
});
const SETTINGS = {
  itemId: "19",
  bankAccountId: BANK,
  trackJobs: true,
  syncFrom: TODAY,
  pullPayments: true,
  numberPrefix: "",
};

async function connectedOrg() {
  const { orgId, memberId } = await newOrg();
  await withTenant(orgId, async (tx) => {
    await saveQboConnection(tx, orgId, {
      ...realm(newRealm()),
      companyName: "Sparks Electrical Ltd",
      memberId,
      ...tokens(),
    });
    await saveQboSettings(tx, orgId, SETTINGS, true);
  });
  return { orgId, memberId };
}

/** An accepted quote with one stage (the whole amount) and its invoice. */
async function invoiced(orgId: string, memberId: string, opts: { reverseCharge?: boolean; title?: string } = {}) {
  return withTenant(orgId, async (tx) => {
    const clientId = await createClient(tx, orgId, {
      name: `Client ${randomUUID().slice(0, 6)}`,
      email: `${randomUUID().slice(0, 6)}@example.com`,
      vatTreatment: opts.reverseCharge ? "reverse_charge" : "standard",
    });
    const quoteId = await createQuote(tx, orgId, {
      clientId,
      title: opts.title ?? "Rewire",
    });
    const q = (await getQuote(tx, orgId, quoteId))!;
    const stageId = randomUUID();
    await saveQuote(tx, orgId, {
      quoteId,
      baseVersion: 0,
      ops: [
        {
          op: "addLine",
          sectionId: q.sections[0].id,
          lineId: randomUUID(),
          position: 0,
          line: line("Electrician", 4, 25_000),
        },
      ],
      paymentPlan: [
        {
          id: stageId,
          label: "Payment",
          amountKind: "balance",
          dueKind: "milestone",
        },
      ],
    });
    await sendQuote(tx, orgId, {
      quoteId,
      baseVersion: (await getQuote(tx, orgId, quoteId))!.quote.version,
      memberId,
    });
    await decide(tx, orgId, clientId, q.quote.number, { decision: "accepted", fullName: "Pat", signature: "Pat", agree: true }, { ip: null, userAgent: null });
    const inv = await createInvoice(tx, orgId, { quoteId, stageId, memberId }, TODAY);
    await queueQboInvoice(tx, orgId, inv.id);
    return { invoiceId: inv.id, quoteNumber: q.quote.number };
  });
}

const again = async (orgId: string, invoiceId: string) => {
  await withTenant(orgId, (tx) => queueQboInvoice(tx, orgId, invoiceId));
  return runQuickBooksSync(orgId);
};
const log = (orgId: string) => withTenant(orgId, (tx) => qboActivity(tx, orgId));

let fake: ReturnType<typeof fakeQuickBooks>;
beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
  process.env.QUICKBOOKS_CLIENT_ID = "test-client";
  process.env.QUICKBOOKS_CLIENT_SECRET = "test-secret";
  process.env.APP_SECRET = "test-app-secret";
});
beforeEach(() => {
  fake = fakeQuickBooks();
  vi.stubGlobal("fetch", fake.fetch);
});
afterAll(async () => {
  vi.unstubAllGlobals();
  delete process.env.QUICKBOOKS_CLIENT_ID;
  delete process.env.QUICKBOOKS_CLIENT_SECRET;
  await closeDb();
});

describe("QuickBooks sync", () => {
  it("sends an invoice under its client and job, then follows payments and a void", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId, {
      title: "Garage: phase 2",
    });
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    const xi = fake.x.invoices[0];
    expect(xi).toMatchObject({
      DocNumber: "INV-0001",
      TotalAmt: 1200,
      Balance: 1200,
    });
    expect(xi.Line[0]).toMatchObject({
      Amount: 1000,
      SalesItemLineDetail: {
        ItemRef: { value: "19" },
        TaxCodeRef: { value: "2" },
      },
    });
    const [client, job] = fake.x.customers;
    expect(job).toMatchObject({
      DisplayName: "Q-0001 Garage - phase 2",
      Job: true,
      ParentRef: { value: client.Id },
    });
    expect(xi.CustomerRef.value).toBe(job.Id);

    // Paid here: recorded once, however often the job runs.
    await withTenant(orgId, (tx) => markPaid(tx, orgId, invoiceId, TODAY, "BACS"));
    await again(orgId, invoiceId);
    await again(orgId, invoiceId);
    expect(fake.x.payments).toEqual([
      expect.objectContaining({
        TotalAmt: 1200,
        DepositToAccountRef: { value: BANK },
        TxnDate: TODAY,
      }),
    ]);
    expect(xi.Balance).toBe(0);

    // Unpaid by mistake, then paid again the same day: the old payment goes, and a new one is made.
    await withTenant(orgId, (tx) => markUnpaid(tx, orgId, invoiceId));
    await again(orgId, invoiceId);
    expect(fake.x.payments).toHaveLength(0);
    await withTenant(orgId, (tx) => markPaid(tx, orgId, invoiceId, TODAY, "BACS"));
    await again(orgId, invoiceId);
    expect(fake.x.payments).toHaveLength(1);
    expect(xi.Balance).toBe(0);

    await withTenant(orgId, (tx) => markUnpaid(tx, orgId, invoiceId));
    await again(orgId, invoiceId);
    await withTenant(orgId, (tx) => voidInvoice(tx, orgId, invoiceId));
    await again(orgId, invoiceId);
    expect(xi.PrivateNote).toMatch(/^Voided/);
    expect(await log(orgId)).toMatchObject({ pending: 0, failed: 0 });
  });

  it("uses the construction reverse charge code, and waits if QuickBooks hasn't got it", async () => {
    const { orgId, memberId } = await connectedOrg();
    const codes = fake.x.taxCodes;
    fake.x.taxCodes = codes.filter(([, name]) => name !== "20.0% RC CIS");
    await invoiced(orgId, memberId, { reverseCharge: true });
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    expect((await log(orgId)).recent[0].lastError).toMatch(/RC CIS/);
    expect(fake.x.invoices).toHaveLength(0);
    fake.x.taxCodes = codes;
    await withTenant(orgId, (tx) => retryFailedQboJobs(tx, orgId));
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.invoices[0]).toMatchObject({
      TotalAmt: 1000,
      CustomerMemo: { value: expect.stringMatching(/reverse charge/i) },
    });
    expect(fake.x.invoices[0].Line[0].SalesItemLineDetail.TaxCodeRef?.value).toBe("6");
  });

  it("matches the client's total to the penny, but flags anything bigger", async () => {
    const a = await connectedOrg();
    fake.x.rounding = 1;
    await invoiced(a.orgId, a.memberId);
    expect(await runQuickBooksSync(a.orgId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.invoices[0].TotalAmt).toBe(1200);
    const b = await connectedOrg();
    fake = fakeQuickBooks();
    vi.stubGlobal("fetch", fake.fetch);
    fake.x.rounding = -5_000;
    await invoiced(b.orgId, b.memberId);
    expect(await runQuickBooksSync(b.orgId)).toEqual({ done: 0, failed: 1 });
    expect((await log(b.orgId)).recent[0].lastError).toMatch(/£1,150\.00.*£1,200\.00/);
  });

  it("won't send VAT to a QuickBooks without VAT", async () => {
    const { orgId, memberId } = await connectedOrg();
    fake.x.vat = false;
    await invoiced(orgId, memberId);
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    expect((await log(orgId)).recent[0].lastError).toMatch(/VAT isn't switched on/);
    expect(fake.x.invoices).toHaveLength(0);
  });

  it("marks invoices paid here when they're paid in QuickBooks, never a voided or part-paid one", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId);
    await runQuickBooksSync(orgId);
    const xi = fake.x.invoices[0];
    xi.Balance = 200;
    expect(await pullPayments(orgId)).toBe(0);
    Object.assign(xi, { TotalAmt: 0, Balance: 0, PrivateNote: "Voided" });
    expect(await pullPayments(orgId)).toBe(0);
    Object.assign(xi, {
      TotalAmt: 1200,
      Balance: 0,
      PrivateNote: "",
      LinkedTxn: [{ TxnId: "900", TxnType: "Payment" }],
    });
    fake.x.payments.push({
      Id: "900",
      SyncToken: "0",
      TotalAmt: 1200,
      TxnDate: TODAY,
      DepositToAccountRef: { value: BANK },
      Line: [],
    });
    expect(await pullPayments(orgId, ["not-this-one"])).toBe(0);
    expect(await pullPayments(orgId, [xi.Id])).toBe(1);
    expect(await withTenant(orgId, (tx) => getInvoice(tx, orgId, invoiceId))).toMatchObject({
      status: "paid",
      paidOn: TODAY,
      paidReference: "Paid (recorded in QuickBooks)",
    });
    await again(orgId, invoiceId);
    expect(fake.x.payments).toHaveLength(1);
  });

  it("recovers from a lost reply without making a second invoice", async () => {
    const { orgId, memberId } = await connectedOrg();
    await invoiced(orgId, memberId);
    fake.x.dropReplyTo = "POST /invoice";
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    const due = () =>
      withTenant(orgId, (tx) =>
        tx
          .update(qboJobs)
          .set({ runAfter: new Date(Date.now() - 1000) })
          .where(eq(qboJobs.orgId, orgId)),
      );
    await due();
    expect(await findOrgsWithDueQboJobs(new Date())).toContain(orgId);
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.invoices).toHaveLength(1);
  });

  it("recovers even when QuickBooks numbers invoices itself, and says how to keep ours", async () => {
    const { orgId, memberId } = await connectedOrg();
    fake.x.customNumbers = false;
    const { invoiceId } = await invoiced(orgId, memberId);
    fake.x.dropReplyTo = "POST /invoice";
    await runQuickBooksSync(orgId);
    expect(await again(orgId, invoiceId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.invoices).toHaveLength(1);
    expect((await log(orgId)).recent[0].lastError).toMatch(/1042.*Custom transaction numbers/);
  });

  it("asks for a number prefix when QuickBooks already has a different invoice with our number", async () => {
    const { orgId, memberId } = await connectedOrg();
    fake.x.invoices.push({
      Id: "7",
      SyncToken: "0",
      DocNumber: "INV-0001",
      TotalAmt: 55,
      Balance: 55,
      PrivateNote: "",
      CustomerRef: { value: "1" },
      Line: [],
      TxnTaxDetail: { TotalTax: 0, TaxLine: [] },
      LinkedTxn: [],
    });
    await invoiced(orgId, memberId);
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    expect((await log(orgId)).recent[0].lastError).toMatch(/number prefix/);
    await withTenant(orgId, (tx) => saveQboSettings(tx, orgId, { ...SETTINGS, numberPrefix: "BOS-" }));
    await withTenant(orgId, (tx) => retryFailedQboJobs(tx, orgId));
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.invoices.map((i) => i.DocNumber)).toEqual(["INV-0001", "BOS-INV-0001"]);
  });

  it("reuses a customer who's already there, and copes when a supplier has the name", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId);
    const client = await withTenant(
      orgId,
      async (tx) =>
        (await tx.execute<{ name: string; email: string }>(sql`select c.name, c.email from clients c join invoices i on i.client_id = c.id where i.id = ${invoiceId}`))[0],
    );
    fake.x.customers.push(
      {
        Id: "11",
        SyncToken: "0",
        DisplayName: "Their job",
        Active: true,
        Job: true,
        ParentRef: { value: "12" },
        PrimaryEmailAddr: { Address: client.email },
      },
      {
        Id: "12",
        SyncToken: "0",
        DisplayName: "Known by another name",
        Active: true,
        PrimaryEmailAddr: { Address: client.email },
      },
    );
    await runQuickBooksSync(orgId);
    expect(fake.x.customers.at(-1)).toMatchObject({
      Job: true,
      ParentRef: { value: "12" },
    });

    const other = await invoiced(orgId, memberId);
    const name = await withTenant(
      orgId,
      async (tx) => (await tx.execute<{ name: string }>(sql`select c.name from clients c join invoices i on i.client_id = c.id where i.id = ${other.invoiceId}`))[0].name,
    );
    fake.x.takenNames.push(name);
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    expect(fake.x.customers.some((c) => c.DisplayName === `${name} (client)`)).toBe(true);
  });

  it("never takes a failed search for an empty one, or bills a customer set up in euros", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId);
    const name = (
      await withTenant(orgId, (tx) => tx.execute<{ name: string }>(sql`select c.name from clients c join invoices i on i.client_id = c.id where i.id = ${invoiceId}`))
    )[0].name;
    fake.x.customers.push({ Id: "12", SyncToken: "0", DisplayName: name, Active: true, CurrencyRef: { value: "EUR" } });
    fake.x.failWith = { on: "query Customer", status: 200, body: { QueryResponse: { Fault: { Error: [{ code: "100", Message: "Query failed" }] } } } };
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    expect(fake.x.calls).not.toContain("POST /customer");
    await withTenant(orgId, (tx) => retryFailedQboJobs(tx, orgId));
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    const ours = fake.x.customers.find((c) => c.DisplayName === `${name} (client)`)!;
    const billed = fake.x.customers.find((c) => c.Id === fake.x.invoices[0].CustomerRef.value)!;
    expect([billed.Id, billed.ParentRef?.value]).toContain(ours.Id);
  });

  it("looks for the customer afresh when the one it knew has gone", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId);
    fake.x.failWith = {
      on: "POST /invoice",
      status: 400,
      body: {
        Fault: { Error: [{ code: "2500", Message: "Invalid Reference Id" }] },
      },
    };
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 0, failed: 1 });
    const clientId = (await withTenant(orgId, (tx) => getInvoice(tx, orgId, invoiceId)))!.clientId;
    expect(await withTenant(orgId, (tx) => qboLink(tx, orgId, "customer", clientId))).toBeNull();
    await withTenant(orgId, (tx) => retryFailedQboJobs(tx, orgId));
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
  });

  it("keeps the new refresh token, revives a quiet connection, and asks to reconnect a dead one", async () => {
    const { orgId, memberId } = await connectedOrg();
    const expire = (days: number) =>
      withTenant(orgId, (tx) =>
        tx
          .update(qboConnections)
          .set({
            accessExpiresAt: new Date(Date.now() - days * 86_400_000 - 1000),
          })
          .where(eq(qboConnections.orgId, orgId)),
      );
    const conn = async () => (await withTenant(orgId, (tx) => getQboConnection(tx, orgId)))!;
    await expire(0);
    await invoiced(orgId, memberId);
    expect(await runQuickBooksSync(orgId)).toEqual({ done: 1, failed: 0 });
    expect(openToken((await conn()).refreshToken)).toBe("refresh-1");
    await expire(30);
    expect((await runQuickBooksDaily()).companies).toBeGreaterThan(0);
    expect((await conn()).accessExpiresAt.getTime()).toBeGreaterThan(Date.now());
    await expire(0);
    fake.x.tokenFails = true;
    await invoiced(orgId, memberId, { title: "Garage" });
    await runQuickBooksSync(orgId);
    expect(await conn()).toMatchObject({
      status: "reconnect",
      lastError: expect.stringMatching(/connect again/),
    });
  });

  it("reads the business's figures and profit per job, adding up two half years", async () => {
    const { orgId, memberId } = await connectedOrg();
    await invoiced(orgId, memberId);
    await runQuickBooksSync(orgId);
    expect(await quickBooksReport(orgId)).toMatchObject({
      organisation: "Sparks Electrical Ltd",
      bank: [
        { account: "Current account", balance: 520_050 },
        { account: "Stripe", balance: 1_000 },
      ],
      pnl: { income: 200_000, netProfit: 80_000 },
      owed: { total: 120_000, overdue: 0, count: 1 },
      jobs: [{ option: "Q-0001 Rewire", income: 200_000, profit: 80_000 }],
    });
  });
});

describe("Connecting QuickBooks", () => {
  it("sets a company up, finds it for webhooks, and keeps it to one owner and one set of books", async () => {
    const { orgId, memberId } = await newOrg();
    const realmId = newRealm();
    expect(await completeConnection(orgId, memberId, "code", realmId, "https://x.test/cb")).toBe("Sparks Electrical Ltd");
    const conn = (await withTenant(orgId, (tx) => getQboConnection(tx, orgId)))!;
    expect(conn.settings).toMatchObject({
      itemId: fake.x.items[0].Id,
      bankAccountId: BANK,
      stripeAccountId: "36",
      trackJobs: true,
      numberPrefix: "",
      syncFrom: TODAY,
    });
    expect(fake.x.items[0]).toMatchObject({
      Name: "Building work",
      Type: "Service",
      IncomeAccountRef: { value: "1" },
    });
    expect(conn.accessToken).not.toContain("access");
    expect(await findOrgByQboRealm(realmKey(realmId))).toBe(orgId);
    // The company's id is never stored readably.
    const saved = (await withTenant(orgId, (tx) => getQboConnection(tx, orgId)))!;
    expect(JSON.stringify(saved)).not.toContain(realmId);
    expect(openToken(saved.realmSealed)).toBe(realmId);
    expect(await findOrgByQboRealm("x' or 1=1")).toBeNull();
    expect(await findOrgsWithQbo()).toContain(orgId);

    const other = await newOrg();
    await expect(completeConnection(other.orgId, other.memberId, "code", realmId, "https://x.test/cb")).rejects.toBeInstanceOf(QuickBooksTakenError);
    fake.x.currency = "USD";
    await expect(completeConnection(other.orgId, other.memberId, "code", newRealm(), "https://x.test/cb")).rejects.toBeInstanceOf(NotUkError);
    expect(fake.x.revoked).toHaveLength(1);
    fake.x.currency = "GBP";
    await withTenant(other.orgId, (tx) =>
      saveXeroConnection(tx, other.orgId, {
        tenantId: randomUUID(),
        tenantName: "X",
        connectionId: randomUUID(),
        memberId: other.memberId,
        ...tokens(),
      }),
    );
    await expect(completeConnection(other.orgId, other.memberId, "code", newRealm(), "https://x.test/cb")).rejects.toBeInstanceOf(XeroConnectedError);
  });

  it("forgets its links when a different QuickBooks company is connected, even after disconnecting", async () => {
    const { orgId, memberId } = await connectedOrg();
    const { invoiceId } = await invoiced(orgId, memberId);
    await runQuickBooksSync(orgId);
    const link = () => withTenant(orgId, (tx) => qboLink(tx, orgId, "invoice", invoiceId));
    const { realmId } = (await withTenant(orgId, (tx) => getQboConnection(tx, orgId)))!;
    const reconnect = (r: string) =>
      withTenant(orgId, (tx) =>
        saveQboConnection(tx, orgId, {
          realmId: r,
          realmSealed: sealToken("1"),
          companyName: "S",
          memberId,
          ...tokens(),
        }),
      );
    await withTenant(orgId, (tx) => deleteQboConnection(tx, orgId));
    await reconnect(realmId);
    expect(await link()).toBe(fake.x.invoices[0].Id);
    await withTenant(orgId, (tx) => deleteQboConnection(tx, orgId));
    await reconnect(newRealm());
    expect(await link()).toBeNull();
  });
});

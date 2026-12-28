/**
 * Keeping QuickBooks up to date, on the same rules as Xero (server/xero/sync.ts). Builder OS sends its
 * invoices (with the client as a customer and the job as a sub-customer), the payments marked here, and
 * voids. QuickBooks sends back only payments. Every step reads QuickBooks' copy first, so retries never
 * create duplicates and a payment is never recorded twice.
 */
import "server-only";
import { after } from "next/server";
import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { planHas } from "@/core/plans";
import { formatGBP } from "@/core/money";
import { ukToday } from "@/core/payment-plan";
import { quoteRef } from "@/core/quote";
import {
  explainQboError,
  isPaid,
  isVoided,
  jobName,
  missingTaxCode,
  pennyFix,
  qboCustomer,
  qboFaults,
  qboInvoice,
  qboJob,
  qboName,
  qboPayment,
  qboTaxCode,
  QBO_MAX_NUMBER,
  queryString,
  requestId,
  toPence,
  type QboCustomerSource,
  type QboInvoice,
  type QboProblem,
  type QboTaxCode,
  type QuickBooksSettings,
} from "@/core/quickbooks";
import { isReverseCharge, REVERSE_CHARGE_WORDING, type VatTreatment } from "@/core/vat";
import { nextAttemptAt } from "@/core/xero";
import { withTenant } from "@/db";
import { getInvoice, InvoiceError, markPaid } from "@/db/invoices";
import { claimQboJobs, failQboJob, finishQboJob, getQboConnection, noteQboSynced, qboLink, queueQboInvoice, removeQboLink, setQboLink } from "@/db/quickbooks";
import { clients, invoices, quotes } from "@/db/schema";
import { entitlementFor } from "../plan";
import { QboApiError, QboClient, quickBooksConfigured } from "./client";
import { readPreferences } from "./setup";

type QCustomer = {
  Id: string;
  Active?: boolean;
  Job?: boolean;
  ParentRef?: { value: string };
  CurrencyRef?: { value?: string };
};
type QPayment = { Id: string; SyncToken: string; TxnDate?: string };
/** What one run looks up once and reuses for every invoice in it. */
type Run = { vat?: { on: boolean; codes: QboTaxCode[] } };

const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 12);

/** A problem someone has to fix in QuickBooks or in Settings; retrying won't help until they do. */
class NeedsAction extends Error {}

const hasFault = (error: unknown, ...codes: string[]) => error instanceof QboApiError && qboFaults(error.body).some((f) => codes.includes(f.code));
/** QuickBooks answered and said no, as opposed to being slow, busy or down. */
const refused = (error: unknown) => error instanceof QboApiError && error.status === 400;

/** Whether a company can use QuickBooks now: the server is set up, it's connected and set up, and its plan has invoicing. */
async function ready(orgId: string): Promise<{ settings: QuickBooksSettings } | null> {
  if (!quickBooksConfigured()) return null;
  return withTenant(orgId, async (tx) => {
    const conn = await getQboConnection(tx, orgId);
    if (!conn?.settings || conn.status !== "active") return null;
    if (!planHas((await entitlementFor(tx, orgId)).plan, "invoicing")) return null;
    return { settings: conn.settings };
  });
}

// ── Customers and jobs ───────────────────────────────────────────────────────

/** The client's QuickBooks customer: the one we used before, one already there with their email or name, or a new one. */
async function ensureCustomer(q: QboClient, orgId: string, client: QboCustomerSource & { id: string }): Promise<string> {
  const linked = await withTenant(orgId, (tx) => qboLink(tx, orgId, "customer", client.id));
  if (linked) return linked;
  // A sub-customer is somebody's job, never the client themselves. One set up in another currency can't take a bill in pounds.
  const usable = (c: QCustomer) => !c.Job && !c.ParentRef && (c.CurrencyRef?.value ?? "GBP") === "GBP";
  const find = async (where: string) => (await q.query<QCustomer>("Customer", `where ${where} and Active = true maxresults 50`)).find(usable)?.Id;
  const name = qboName(client.name);
  let id = (client.email ? await find(`PrimaryEmailAddr = ${queryString(client.email)}`) : undefined) ?? (await find(`DisplayName = ${queryString(name)}`));
  if (!id) {
    const create = async (displayName: string) => {
      const body = qboCustomer(client, displayName);
      return (
        await q.request<{ Customer?: QCustomer }>("POST", "/customer", {
          body,
          query: { requestid: requestId("c", client.id, hash(body)) },
        })
      ).Customer?.Id;
    };
    try {
      id = await create(name);
    } catch (error) {
      // Names are shared with suppliers, employees and archived customers, so theirs may be taken.
      if (!hasFault(error, "6240")) throw error;
      id = (await find(`DisplayName = ${queryString(`${name} (client)`)}`)) ?? (await create(`${name} (client)`));
    }
  }
  if (!id) throw new QboApiError(502, null);
  await withTenant(orgId, (tx) => setQboLink(tx, orgId, "customer", client.id, id));
  return id;
}

/** The job's sub-customer, made if it's new. If QuickBooks won't have it, the invoice goes on the client instead. */
async function ensureJob(q: QboClient, orgId: string, customerId: string, quote: { id: string; number: number; title: string }): Promise<string> {
  const linked = await withTenant(orgId, (tx) => qboLink(tx, orgId, "job", quote.id));
  if (linked) return linked;
  try {
    const name = jobName(quoteRef(quote.number), quote.title);
    const there = await q.query<QCustomer>("Customer", `where DisplayName = ${queryString(name)} and Active = true maxresults 5`);
    let id = there.find((c) => c.ParentRef?.value === customerId)?.Id;
    if (!id) {
      const body = qboJob(name, customerId);
      id = (
        await q.request<{ Customer?: QCustomer }>("POST", "/customer", {
          body,
          query: { requestid: requestId("j", quote.id, hash(body)) },
        })
      ).Customer?.Id;
    }
    if (!id) return customerId;
    await withTenant(orgId, (tx) => setQboLink(tx, orgId, "job", quote.id, id));
    return id;
  } catch (error) {
    if (refused(error)) return customerId;
    throw error;
  }
}

// ── VAT ──────────────────────────────────────────────────────────────────────

/** The VAT code for an invoice's lines, or null when this QuickBooks company doesn't use VAT. */
async function taxCodeFor(
  q: QboClient,
  run: Run,
  inv: {
    rateBps: number;
    treatment?: VatTreatment;
    vatPence: number;
    number: string;
  },
): Promise<string | null> {
  if (!run.vat) {
    const on = (await readPreferences(q)).TaxPrefs?.UsingSalesTax !== false;
    run.vat = {
      on,
      codes: on ? await q.query<QboTaxCode>("TaxCode", "maxresults 1000") : [],
    };
  }
  if (!run.vat.on) {
    if (inv.vatPence === 0 && !isReverseCharge(inv.treatment)) return null;
    throw new NeedsAction(`${inv.number} has VAT on it, but VAT isn't switched on in your QuickBooks. Set it up there (Taxes, VAT), then press Retry.`);
  }
  const code = qboTaxCode(run.vat.codes, inv.rateBps, inv.treatment);
  if (!code) throw new NeedsAction(missingTaxCode(inv.rateBps, inv.treatment));
  return code;
}

// ── Pushing one invoice ──────────────────────────────────────────────────────

/** Read an invoice, or null if it's been deleted there. */
async function readInvoice(q: QboClient, id: string): Promise<QboInvoice | null> {
  try {
    return (await q.request<{ Invoice?: QboInvoice }>("GET", `/invoice/${encodeURIComponent(id)}`)).Invoice ?? null;
  } catch (error) {
    if (hasFault(error, "610")) return null;
    throw error;
  }
}

/** Rounding: move QuickBooks' VAT by the odd penny so its total is the one on the client's invoice. */
async function matchPennies(q: QboClient, xi: QboInvoice, totalPence: number, lines: number): Promise<QboInvoice> {
  const fix = toPence(xi.Balance) === toPence(xi.TotalAmt) ? pennyFix(xi.TxnTaxDetail, totalPence - toPence(xi.TotalAmt), lines) : null;
  if (!fix) return xi;
  try {
    return (
      (
        await q.request<{ Invoice?: QboInvoice }>("POST", "/invoice", {
          body: { ...xi, TxnTaxDetail: fix },
        })
      ).Invoice ?? xi
    );
  } catch (error) {
    if (refused(error)) return xi; // Left as it is, with a note in the log.
    throw error;
  }
}

/**
 * Make QuickBooks match one of our invoices as it is now: create it if it isn't there, record a payment
 * marked here, remove a payment we recorded if it's been marked unpaid, and void it if it's been voided.
 * Returns a note for the log when something's worth knowing but needs no action.
 */
export async function pushInvoice(orgId: string, invoiceId: string, run: Run = {}): Promise<string | null> {
  const setup = await ready(orgId);
  if (!setup) return "QuickBooks isn't connected.";
  const { settings } = setup;
  const data = await withTenant(orgId, async (tx) => {
    const inv = await getInvoice(tx, orgId, invoiceId);
    if (!inv) return null;
    const [client] = await tx
      .select({
        id: clients.id,
        name: clients.name,
        email: clients.email,
        phone: clients.phone,
        address: clients.address,
      })
      .from(clients)
      .where(and(eq(clients.orgId, orgId), eq(clients.id, inv.clientId)));
    const [quote] = inv.quoteId
      ? await tx
          .select({ id: quotes.id, number: quotes.number, title: quotes.title })
          .from(quotes)
          .where(and(eq(quotes.orgId, orgId), eq(quotes.id, inv.quoteId)))
      : [];
    return {
      inv,
      client,
      quote: quote ?? null,
      qboId: await qboLink(tx, orgId, "invoice", invoiceId),
      paymentId: await qboLink(tx, orgId, "payment", invoiceId),
    };
  });
  if (!data) return "The invoice no longer exists.";
  const { inv, client, quote } = data;
  const s = inv.snapshot;
  if (inv.issueDate < settings.syncFrom) return `Issued before ${settings.syncFrom}, when you started sending invoices to QuickBooks.`;
  const q = new QboClient(orgId);
  const number = `${settings.numberPrefix}${s.ref}`.slice(0, QBO_MAX_NUMBER);
  const lines = s.lines ?? [{ description: s.description, net: inv.netPence, vat: inv.vatPence }];

  let qboId = data.qboId;
  let created = false;
  if (!qboId) {
    if (inv.status === "void") return "Voided before it reached QuickBooks, so there's nothing to send.";
    // It may be there already: a reply that never arrived, or someone typed it in.
    const same = (await q.query<QboInvoice>("Invoice", `where DocNumber = ${queryString(number)} maxresults 10`)).filter((i) => !isVoided(i));
    const ours = same.find((i) => Math.abs(toPence(i.TotalAmt) - inv.totalPence) <= lines.length);
    if (ours) qboId = ours.Id;
    else if (same.length)
      throw new NeedsAction(
        `QuickBooks already has an invoice numbered ${number} for a different amount. In Settings, QuickBooks, set a number prefix (like BOS-) so ours don't clash, then press Retry.`,
      );
    else {
      const taxCode = await taxCodeFor(q, run, {
        rateBps: s.vatRateBps,
        treatment: s.vatTreatment,
        vatPence: inv.vatPence,
        number,
      });
      const customerId = await ensureCustomer(q, orgId, client);
      const billTo = settings.trackJobs && quote ? await ensureJob(q, orgId, customerId, quote) : customerId;
      const body = qboInvoice(
        {
          ref: s.ref,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          description: s.description,
          quote: s.quote,
          lines,
        },
        {
          customerId: billTo,
          itemId: settings.itemId,
          taxCode,
          numberPrefix: settings.numberPrefix,
          reverseChargeNote: isReverseCharge(s.vatTreatment) ? REVERSE_CHARGE_WORDING : undefined,
        },
      );
      try {
        const r = await q.request<{ Invoice?: QboInvoice }>("POST", "/invoice", { body, query: { requestid: requestId("i", inv.id, hash(body)) } });
        if (!r.Invoice?.Id) throw new QboApiError(502, null);
        qboId = r.Invoice.Id;
        created = true;
      } catch (error) {
        // The customer or job we knew has gone (merged or made inactive): look for them afresh next time.
        if (hasFault(error, "2500", "610", "6250"))
          await withTenant(orgId, async (tx) => {
            await removeQboLink(tx, orgId, "customer", client.id);
            if (quote) await removeQboLink(tx, orgId, "job", quote.id);
          });
        throw error;
      }
    }
    await withTenant(orgId, (tx) => setQboLink(tx, orgId, "invoice", invoiceId, qboId!));
  }

  let xi = await readInvoice(q, qboId);
  if (inv.status === "void") {
    if (!xi || isVoided(xi)) return null;
    if (data.paymentId) {
      await deletePayment(q, orgId, invoiceId, data.paymentId);
      xi = (await readInvoice(q, qboId)) ?? xi;
    }
    if (toPence(xi.Balance) < toPence(xi.TotalAmt)) throw new NeedsAction(`${number} has a payment in QuickBooks. Remove the payment there first, then press Retry to void it.`);
    await q.request("POST", "/invoice", {
      query: { operation: "void" },
      body: { Id: xi.Id, SyncToken: xi.SyncToken },
    });
    return null;
  }
  if (!xi || isVoided(xi)) throw new NeedsAction(`${number} was voided or deleted in QuickBooks but is still open here. Void it here too, or raise it again.`);

  const notes: string[] = [];
  xi = await matchPennies(q, xi, inv.totalPence, lines.length);
  const gap = Math.abs(toPence(xi.TotalAmt) - inv.totalPence);
  if (gap > lines.length) {
    const text = `QuickBooks makes ${number} ${formatGBP(toPence(xi.TotalAmt))}, and ours is ${formatGBP(inv.totalPence)}. Check the VAT code on it in QuickBooks.`;
    // Straight after we made it, that's a VAT setting to put right. Later, it's something somebody changed there.
    if (created) throw new NeedsAction(text);
    notes.push(text);
  } else if (gap > 0) notes.push(`QuickBooks rounds the VAT differently, so its total is ${gap}p out.`);
  if (xi.DocNumber !== number)
    notes.push(
      `QuickBooks numbered it ${xi.DocNumber || "with no number"}. To keep our numbers, switch on Custom transaction numbers in QuickBooks (Account and settings, Sales).`,
    );

  if (inv.status === "paid") {
    if (toPence(xi.Balance) > 0) {
      const online = Boolean(inv.stripePaymentId);
      const accountId = online && settings.stripeAccountId ? settings.stripeAccountId : settings.bankAccountId;
      if (!accountId) return "Paid here, but no bank account is chosen in Settings, QuickBooks, so record the payment in QuickBooks.";
      const body = qboPayment({
        invoiceId: qboId,
        customerId: xi.CustomerRef.value,
        accountId,
        date: inv.paidOn ?? ukToday(),
        amountPence: toPence(xi.Balance),
        reference: inv.paidReference ?? (online ? "Paid online (Stripe)" : s.ref),
      });
      // The invoice's own version is in the id: paid, unpaid, then paid again is a new payment, not a repeat.
      const r = await q.request<{ Payment?: QPayment }>("POST", "/payment", {
        body,
        query: {
          requestid: requestId("p", inv.id, hash([body, xi.SyncToken])),
        },
      });
      const paymentId = r.Payment?.Id;
      if (!paymentId) throw new QboApiError(502, null);
      await withTenant(orgId, (tx) => setQboLink(tx, orgId, "payment", invoiceId, paymentId));
      if (online && !settings.stripeAccountId)
        notes.push("Paid online: recorded in your bank account. Choose a Stripe account in Settings, QuickBooks, so the Stripe payout isn't counted twice.");
    }
  } else if (data.paymentId) {
    // Marked unpaid here: take off the payment we recorded. Payments made in QuickBooks are left alone.
    await deletePayment(q, orgId, invoiceId, data.paymentId);
  } else if (isPaid(xi)) {
    notes.push("It's paid in QuickBooks but open here. If it really is paid, mark it paid here.");
  }
  return notes.join(" ") || null;
}

async function deletePayment(q: QboClient, orgId: string, invoiceId: string, paymentId: string) {
  try {
    const p = (await q.request<{ Payment?: QPayment }>("GET", `/payment/${encodeURIComponent(paymentId)}`)).Payment;
    if (p)
      await q.request("POST", "/payment", {
        query: { operation: "delete" },
        body: { Id: p.Id, SyncToken: p.SyncToken },
      });
  } catch (error) {
    // Already deleted in QuickBooks is fine.
    if (!hasFault(error, "610")) throw error;
  }
  await withTenant(orgId, (tx) => removeQboLink(tx, orgId, "payment", invoiceId));
}

// ── Pulling payments ─────────────────────────────────────────────────────────

/** The day an invoice was paid: its latest payment's date, never in the future. */
async function paidDate(q: QboClient, xi: QboInvoice): Promise<string> {
  const today = ukToday();
  const ids = (xi.LinkedTxn ?? []).filter((t) => t.TxnType === "Payment" && /^\d+$/.test(t.TxnId)).slice(0, 30);
  if (!ids.length) return today;
  const payments = await q.query<QPayment>("Payment", `where Id in (${ids.map((t) => queryString(t.TxnId)).join(", ")})`).catch(() => []);
  const latest = payments
    .map((p) => p.TxnDate?.slice(0, 10) ?? "")
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .at(-1);
  return latest && latest < today ? latest : today;
}

/** Invoices paid in QuickBooks are marked paid here (from a webhook, or the daily check). */
export async function pullPayments(orgId: string, qboInvoiceIds?: string[]): Promise<number> {
  const setup = await ready(orgId);
  if (!setup?.settings.pullPayments) return 0;
  const open = await withTenant(orgId, async (tx) => {
    const rows = await tx
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.orgId, orgId), inArray(invoices.status, ["issued"])))
      .limit(500);
    const linked: { id: string; qboId: string }[] = [];
    for (const r of rows) {
      const qboId = await qboLink(tx, orgId, "invoice", r.id);
      if (qboId && (!qboInvoiceIds || qboInvoiceIds.includes(qboId))) linked.push({ id: r.id, qboId });
    }
    return linked;
  });
  const q = new QboClient(orgId);
  let marked = 0;
  for (let i = 0; i < open.length; i += 50) {
    const batch = open.slice(i, i + 50);
    const found = await q.query<QboInvoice>("Invoice", `where Id in (${batch.map((b) => queryString(b.qboId)).join(", ")}) maxresults 100`);
    for (const xi of found) {
      const local = batch.find((b) => b.qboId === xi.Id);
      if (!local || !isPaid(xi)) continue;
      const paidOn = await paidDate(q, xi);
      const done = await withTenant(orgId, (tx) =>
        markPaid(tx, orgId, local.id, paidOn, "Paid (recorded in QuickBooks)").then(
          () => true,
          (e) => (e instanceof InvoiceError ? false : Promise.reject(e)),
        ),
      );
      if (done) marked++;
    }
  }
  return marked;
}

// ── Running the queue ────────────────────────────────────────────────────────

function problemOf(error: unknown): QboProblem & { retryAfter?: number } {
  if (error instanceof NeedsAction) return { message: error.message, needsAction: true };
  if (error instanceof QboApiError)
    return {
      ...explainQboError(error.status, error.body),
      retryAfter: error.retryAfterSeconds,
    };
  return {
    message: "Something went wrong reaching QuickBooks. We'll try again shortly.",
    needsAction: false,
  };
}

/** Work through a company's due QuickBooks jobs, a few at a time. */
export async function runQuickBooksSync(orgId: string, limit = 20): Promise<{ done: number; failed: number }> {
  if (!(await ready(orgId))) return { done: 0, failed: 0 };
  const jobs = await withTenant(orgId, (tx) => claimQboJobs(tx, orgId, new Date(), limit));
  const run: Run = {};
  let done = 0;
  let failed = 0;
  let lastError: string | null = null;
  for (const job of jobs) {
    try {
      const note = await pushInvoice(orgId, job.invoiceId, run);
      await withTenant(orgId, (tx) => finishQboJob(tx, orgId, job.id, note));
      done++;
    } catch (error) {
      const p = problemOf(error);
      if (!(error instanceof QboApiError || error instanceof NeedsAction)) console.error("QuickBooks sync failed", error);
      const attempts = job.attempts + 1;
      const retryAt = p.needsAction ? null : nextAttemptAt(attempts, new Date(), p.retryAfter);
      await withTenant(orgId, (tx) => failQboJob(tx, orgId, job.id, attempts, p.message, retryAt));
      failed++;
      lastError = p.message;
      // No point carrying on: every job would fail the same way.
      if (p.reconnect || (error instanceof QboApiError && error.status === 429)) break;
    }
  }
  if (jobs.length) await withTenant(orgId, (tx) => noteQboSynced(tx, orgId, lastError));
  return { done, failed };
}

/** Queue an invoice and, if the company uses QuickBooks, push it straight away. */
export async function queueForQuickBooks(orgId: string, invoiceId: string) {
  if (!quickBooksConfigured()) return;
  const queued = await withTenant(orgId, (tx) => queueQboInvoice(tx, orgId, invoiceId));
  if (queued) await runQuickBooksSync(orgId, 5);
}

/** Queue and push an invoice once the response has gone, so the person never waits on QuickBooks. Errors are logged, never thrown. */
export function quickBooksLater(orgId: string, invoiceId: string) {
  if (!quickBooksConfigured()) return;
  const run = () => queueForQuickBooks(orgId, invoiceId).catch((error) => console.error("QuickBooks sync failed", error instanceof Error ? error.message : error));
  try {
    after(run);
  } catch {
    void run();
  }
}

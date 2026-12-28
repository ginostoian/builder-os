/**
 * QuickBooks Online: the rules for turning Builder OS records into QuickBooks ones, and QuickBooks' answers
 * into plain English. Pure, so every payload and message is unit tested. The HTTP side is in
 * src/server/quickbooks. The split is the same as Xero's (core/xero.ts): invoices, clients and payments go
 * one way, and come back only as "this invoice has been paid".
 *
 * How QuickBooks differs from Xero:
 * - every invoice line needs a product or service, which decides the income account;
 * - VAT codes are records with their own ids in each company, found by name ("20.0% S", "20.0% RC CIS");
 * - a job is a sub-customer of the client, QuickBooks' own way of doing jobs, on every plan;
 * - there are no draft invoices, and an update needs the record's latest SyncToken.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { VatTreatment } from "./vat";

export const QBO_AUTHORIZE_URL = "https://appcenter.intuit.com/connect/oauth2";
export const QBO_TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
export const QBO_REVOKE_URL = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
export const QBO_API = "https://quickbooks.api.intuit.com";
export const QBO_SANDBOX_API = "https://sandbox-quickbooks.api.intuit.com";
export const QBO_SCOPE = "com.intuit.quickbooks.accounting";
export const QBO_MINOR_VERSION = "75";

/** Longest invoice number QuickBooks takes. */
export const QBO_MAX_NUMBER = 21;
/** The service our invoice lines use, made when a company connects. */
export const QBO_ITEM_NAME = "Building work";

// ── Settings ─────────────────────────────────────────────────────────────────

const id = z.string().regex(/^\d{1,20}$/);

export const quickBooksSettings = z.strictObject({
  /** The product or service on each invoice line. It decides which income account sales go to. */
  itemId: id,
  /** The bank account payments marked here go into. None: payments aren't sent. */
  bankAccountId: id.optional(),
  /** A Stripe clearing account for online payments, so the Stripe payout isn't counted twice. */
  stripeAccountId: id.optional(),
  /** Put each job under its client as a sub-customer, for profit per job. */
  trackJobs: z.boolean().default(true),
  /** Send invoices issued on or after this date (YYYY-MM-DD). */
  syncFrom: z.iso.date(),
  /** Mark invoices paid here when they're paid in QuickBooks. */
  pullPayments: z.boolean().default(true),
  /** Put before our invoice numbers ("BOS-" makes INV-0001 into BOS-INV-0001), when QuickBooks has its own. */
  numberPrefix: z
    .string()
    .trim()
    .max(10)
    .regex(/^[A-Za-z0-9-]*$/)
    .default(""),
});
export type QuickBooksSettings = z.infer<typeof quickBooksSettings>;

// ── VAT ──────────────────────────────────────────────────────────────────────

export type QboTaxCode = { Id: string; Name: string; Active?: boolean };

const CODE_NAMES: Record<string, RegExp> = {
  "2000": /^20(\.0+)?% ?S$/i,
  "500": /^5(\.0+)?% ?R$/i,
  "0": /^0(\.0+)?% ?Z$/i,
  // The construction reverse charge. QuickBooks' other "RC" codes are for goods from abroad, so they never match.
  "2000rc": /^20(\.0+)?% ?RC ?CIS$/i,
  "500rc": /^5(\.0+)?% ?RC ?CIS$/i,
};

/** The company's QuickBooks VAT code for a rate, or null if it hasn't got one. */
export function qboTaxCode(codes: QboTaxCode[], rateBps: number, treatment: VatTreatment | undefined): string | null {
  const name = CODE_NAMES[`${rateBps}${treatment === "reverse_charge" ? "rc" : ""}`];
  return (name && codes.find((c) => c.Active !== false && name.test(c.Name.trim()))?.Id) ?? null;
}

/** What to tell someone whose QuickBooks has no code for the rate. */
export const missingTaxCode = (rateBps: number, treatment: VatTreatment | undefined) =>
  treatment === "reverse_charge"
    ? `Your QuickBooks doesn't have the ${rateBps / 100}% RC CIS code, for the construction reverse charge. In QuickBooks, go to Taxes, VAT, and check it's switched on, then press Retry.`
    : `Your QuickBooks doesn't have a VAT code for ${rateBps / 100}%. In QuickBooks, go to Taxes, VAT, and check your VAT is set up, then press Retry.`;

// ── Payloads ─────────────────────────────────────────────────────────────────

/** Pence → pounds with two decimals. */
export const pounds = (pence: number) => Math.round(pence) / 100;
export const toPence = (value: number | undefined) => Math.round((value ?? 0) * 100);

/** A name QuickBooks accepts: no colons (they mean "sub-customer of"), tabs or new lines, up to 100 characters. */
export const qboName = (s: string) =>
  s
    .replace(/\s*:\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .trim();
/** A job's sub-customer: its quote reference and title. */
export const jobName = (quoteRef: string, title: string) => qboName(`${quoteRef} ${title}`);

/** A text value inside a QuickBooks query, quoted and escaped. */
export const queryString = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

/** QuickBooks answers a repeated requestid with the first result, so a retry can't create a second record. 50 characters at most. */
export const requestId = (kind: string, localId: string, hash = "") => `${kind}${localId.replace(/-/g, "")}${hash}`.slice(0, 50);

export type QboCustomerSource = {
  name: string;
  email: string | null;
  phone: string | null;
  address: {
    line1: string;
    line2?: string;
    town: string;
    postcode: string;
  } | null;
};

export function qboCustomer(c: QboCustomerSource, displayName = qboName(c.name)) {
  return {
    DisplayName: displayName,
    PrintOnCheckName: qboName(c.name),
    ...(c.email ? { PrimaryEmailAddr: { Address: c.email.slice(0, 100) } } : {}),
    ...(c.phone ? { PrimaryPhone: { FreeFormNumber: c.phone.slice(0, 30) } } : {}),
    ...(c.address
      ? {
          BillAddr: {
            Line1: c.address.line1,
            ...(c.address.line2 ? { Line2: c.address.line2 } : {}),
            City: c.address.town,
            PostalCode: c.address.postcode,
            Country: "United Kingdom",
          },
        }
      : {}),
  };
}

/** A job under its client. Billed on its own, so its invoices and payments stay with the job. */
export const qboJob = (name: string, customerId: string) => ({
  DisplayName: name,
  Job: true,
  ParentRef: { value: customerId },
  BillWithParent: false,
});

export type QboInvoiceSource = {
  ref: string;
  issueDate: string;
  dueDate: string;
  description: string;
  quote: { ref: string; title: string } | null;
  lines: { description: string; net: number }[];
};

/**
 * A Builder OS invoice as a QuickBooks one: net lines, each with the VAT code. The number is ours, so the
 * client's reference matches in both. `taxCode` is null when the QuickBooks company doesn't use VAT.
 */
export function qboInvoice(
  src: QboInvoiceSource,
  ctx: {
    customerId: string;
    itemId: string;
    taxCode: string | null;
    numberPrefix?: string;
    reverseChargeNote?: string;
  },
) {
  return {
    CustomerRef: { value: ctx.customerId },
    DocNumber: `${ctx.numberPrefix ?? ""}${src.ref}`.slice(0, QBO_MAX_NUMBER),
    TxnDate: src.issueDate,
    DueDate: src.dueDate,
    ...(ctx.taxCode ? { GlobalTaxCalculation: "TaxExcluded" } : {}),
    PrivateNote: `Builder OS ${src.ref}${src.quote ? `, ${src.quote.ref} ${src.quote.title}` : ""}`.slice(0, 4000),
    ...(ctx.reverseChargeNote ? { CustomerMemo: { value: ctx.reverseChargeNote } } : {}),
    Line: src.lines.map((l) => ({
      DetailType: "SalesItemLineDetail",
      Amount: pounds(l.net),
      Description: l.description.slice(0, 4000),
      SalesItemLineDetail: {
        ItemRef: { value: ctx.itemId },
        ...(ctx.taxCode ? { TaxCodeRef: { value: ctx.taxCode } } : {}),
      },
    })),
  };
}

type TaxLine = { Amount?: number; [k: string]: unknown };
export type QboTax = {
  TotalTax?: number;
  TaxLine?: TaxLine[];
  [k: string]: unknown;
};

/**
 * QuickBooks rounds VAT on the whole invoice and we round it line by line, so they can be a few pence
 * apart. This is QuickBooks' own tax detail with the difference put on its one VAT line, or null when the
 * gap is too big to be rounding (up to a penny a line) or the VAT isn't a single plain line.
 */
export function pennyFix(tax: QboTax | undefined, differencePence: number, lines: number): QboTax | null {
  if (!tax || differencePence === 0 || Math.abs(differencePence) > Math.max(1, lines)) return null;
  const [line, ...others] = tax.TaxLine ?? [];
  if (!line || others.length || !toPence(line.Amount)) return null;
  return {
    ...tax,
    TotalTax: pounds(toPence(tax.TotalTax) + differencePence),
    TaxLine: [{ ...line, Amount: pounds(toPence(line.Amount) + differencePence) }],
  };
}

export function qboPayment(p: { invoiceId: string; customerId: string; accountId: string; date: string; amountPence: number; reference: string }) {
  return {
    CustomerRef: { value: p.customerId },
    TotalAmt: pounds(p.amountPence),
    TxnDate: p.date,
    DepositToAccountRef: { value: p.accountId },
    PaymentRefNum: p.reference.slice(0, 21),
    PrivateNote: `Builder OS: ${p.reference}`.slice(0, 4000),
    Line: [
      {
        Amount: pounds(p.amountPence),
        LinkedTxn: [{ TxnId: p.invoiceId, TxnType: "Invoice" }],
      },
    ],
  };
}

export type QboInvoice = {
  Id: string;
  SyncToken: string;
  DocNumber?: string;
  TotalAmt: number;
  Balance: number;
  PrivateNote?: string;
  CustomerRef: { value: string };
  TxnTaxDetail?: QboTax;
  LinkedTxn?: { TxnId: string; TxnType: string }[];
};

/** QuickBooks has no void status: a voided invoice is worth nothing and says so in its note. */
export const isVoided = (i: QboInvoice) => toPence(i.TotalAmt) === 0 && /\bvoided\b/i.test(i.PrivateNote ?? "");
/** Paid in full. A voided invoice also owes nothing, so it has to have been worth something. */
export const isPaid = (i: QboInvoice) => toPence(i.TotalAmt) > 0 && toPence(i.Balance) <= 0;

// ── Webhooks ─────────────────────────────────────────────────────────────────

/** Intuit signs the raw body: base64(HMAC-SHA256(body, verifier token)). Compared in constant time. */
export function validQuickBooksSignature(rawBody: string, signature: string | null, token: string): boolean {
  if (!signature || !token) return false;
  const expected = Buffer.from(createHmac("sha256", token).update(rawBody, "utf8").digest("base64"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export type QboChange = {
  realmId: string;
  entity: "invoice" | "payment";
  id: string;
};

const cloudEvent = z.object({
  type: z.string(),
  intuitentityid: z.coerce.string(),
  intuitaccountid: z.coerce.string(),
});
const olderEvent = z.object({
  eventNotifications: z.array(
    z.object({
      realmId: z.coerce.string(),
      dataChangeEvent: z
        .object({
          entities: z.array(z.object({ name: z.string(), id: z.coerce.string() })),
        })
        .optional(),
    }),
  ),
});

/** The invoices and payments a delivery says have changed. Reads today's format (CloudEvents) and the one before it. */
export function webhookChanges(body: unknown): QboChange[] {
  const out: QboChange[] = [];
  const add = (realmId: string, name: string, entityId: string) => {
    const entity = name.toLowerCase();
    if (out.length < 1000 && (entity === "invoice" || entity === "payment")) out.push({ realmId, entity, id: entityId });
  };
  const older = olderEvent.safeParse(body);
  if (older.success) {
    for (const n of older.data.eventNotifications) for (const e of n.dataChangeEvent?.entities ?? []) add(n.realmId, e.name, e.id);
    return out;
  }
  for (const item of Array.isArray(body) ? body : [body]) {
    const e = cloudEvent.safeParse(item);
    // "qbo.invoice.updated.v1"
    if (e.success) add(e.data.intuitaccountid, e.data.type.split(".")[1] ?? "", e.data.intuitentityid);
  }
  return out;
}

// ── Plain-English errors ─────────────────────────────────────────────────────

export type QboProblem = {
  message: string;
  /** Retrying won't help until someone changes something. */ needsAction: boolean;
  reconnect?: boolean;
};

/** QuickBooks' own error codes and messages, wherever they are in the reply. */
export function qboFaults(body: unknown): { code: string; text: string }[] {
  const b = (body ?? {}) as Record<string, unknown>;
  // A query can hide its fault inside the results.
  const fault = (b.Fault ?? b.fault ?? (b.QueryResponse as Record<string, unknown> | undefined)?.Fault) as { Error?: unknown; error?: unknown } | undefined;
  const list = fault?.Error ?? fault?.error;
  if (Array.isArray(list))
    return list.map((e: Record<string, unknown>) => ({
      code: String(e.code ?? ""),
      text: [e.Message ?? e.message, e.Detail ?? e.detail].filter(Boolean).join(" "),
    }));
  return typeof b.error === "string" ? [{ code: b.error, text: String(b.error_description ?? b.error) }] : [];
}

/** Turn what QuickBooks said into something a builder can act on. */
export function explainQboError(status: number, body: unknown): QboProblem {
  const faults = qboFaults(body);
  const text = faults.map((f) => f.text).join(" ") || (typeof body === "string" ? body : "");
  const code = (...codes: string[]) => faults.some((f) => codes.includes(f.code));
  if (status === 401 || code("invalid_grant", "3200", "003200"))
    return {
      message: "QuickBooks needs you to connect again. Open Settings, QuickBooks and press Connect again.",
      needsAction: true,
      reconnect: true,
    };
  if (status === 429 || code("3001", "003001"))
    return {
      message: "QuickBooks asked us to slow down. We'll try again shortly.",
      needsAction: false,
    };
  if (code("6190") || /subscription.*(ended|expired|cancel)/i.test(text))
    return {
      message: "Your QuickBooks subscription has ended, so it won't take new invoices. Renew it in QuickBooks, then press Retry.",
      needsAction: true,
    };
  if (status === 403)
    return {
      message: "QuickBooks refused access. Connect again as someone who's an admin in QuickBooks.",
      needsAction: true,
      reconnect: true,
    };
  if (status >= 500)
    return {
      message: "QuickBooks isn't answering right now. We'll try again shortly.",
      needsAction: false,
    };
  // Someone changed the record between our reading it and changing it.
  if (code("5010"))
    return {
      message: "That record changed in QuickBooks at the same moment. We'll try again shortly.",
      needsAction: false,
    };
  if (code("6210", "6200") || /account(ing)? period.*closed|books.*closed|closing date/i.test(text))
    return {
      message: "That date is in a period your accountant has closed in QuickBooks. Ask them to move the closing date, or record it in QuickBooks by hand.",
      needsAction: true,
    };
  if (code("6140"))
    return {
      message: "QuickBooks already has an invoice with that number. In Settings, QuickBooks, set a number prefix (like BOS-) so ours don't clash, then press Retry.",
      needsAction: true,
    };
  if (code("6540", "6480", "6450"))
    return {
      message: "That payment is already matched to your bank or part of a deposit in QuickBooks, so we can't change it. Undo the match there first, then press Retry.",
      needsAction: true,
    };
  if (code("6240"))
    return {
      message: "QuickBooks already has someone with that name. Rename them in QuickBooks, or the client here, then press Retry.",
      needsAction: true,
    };
  if (/\b(VAT|tax)\b/i.test(text))
    return {
      message: `QuickBooks didn't accept the VAT. Check your VAT settings in QuickBooks, then press Retry. (QuickBooks said: ${short(text)})`,
      needsAction: true,
    };
  if (code("2500", "610", "6250"))
    return {
      message: "Something we use has been removed or made inactive in QuickBooks. Check the choices in Settings, QuickBooks, save them, then press Retry.",
      needsAction: true,
    };
  return {
    message: `QuickBooks didn't accept it: ${short(text) || `error ${status}`}`,
    needsAction: true,
  };
}

const short = (s: string) => (s.length > 220 ? `${s.slice(0, 217)}…` : s);

// ── Reports ──────────────────────────────────────────────────────────────────

type ColData = { value?: string };
type Row = {
  group?: string;
  Header?: { ColData?: ColData[] };
  Summary?: { ColData?: ColData[] };
  ColData?: ColData[];
  Rows?: { Row?: Row[] };
};
type Report = {
  Columns?: { Column?: { ColTitle?: string }[] };
  Rows?: { Row?: Row[] };
};

/** Each section's totals (by QuickBooks' own section name, "Income", "COGS"…), one figure per column, in pence. */
function sections(report: unknown): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const walk = (rows: Row[]) => {
    for (const r of rows) {
      const cells = r.Summary?.ColData ?? r.ColData;
      if (r.group && cells)
        out.set(
          r.group,
          cells.map((c) => Math.round(Number(String(c.value || "0").replace(/,/g, "")) * 100) || 0),
        );
      if (r.Rows?.Row) walk(r.Rows.Row);
    }
  };
  walk((report as Report)?.Rows?.Row ?? []);
  return out;
}

function figures(s: Map<string, number[]>, i: number) {
  const at = (group: string) => s.get(group)?.[i] ?? 0;
  const income = at("Income");
  const costOfSales = at("COGS");
  const overheads = at("Expenses");
  const net = s.has("NetIncome") ? at("NetIncome") : income - costOfSales - overheads + at("OtherIncome") - at("OtherExpenses");
  return { income, costOfSales, overheads, netProfit: net };
}

/** Income, direct costs, overheads and profit from a Profit and Loss report. */
export const qboProfitAndLoss = (report: unknown) => figures(sections(report), 1);

/**
 * Profit and Loss with a column for each customer: income, costs and profit for our jobs, which are the
 * columns named after a quote ("Q-0012 Elm Road kitchen"). Clients and totals are left out.
 */
export function qboProfitByJob(report: unknown): { option: string; income: number; costs: number; profit: number }[] {
  const s = sections(report);
  return ((report as Report)?.Columns?.Column ?? []).flatMap((c, i) => {
    const name = (c.ColTitle ?? "").split(":").at(-1)!.trim();
    if (i === 0 || /^total\b/i.test(c.ColTitle ?? "") || !/^Q-\d+\b/.test(name)) return [];
    const f = figures(s, i);
    return [
      {
        option: name,
        income: f.income,
        costs: f.costOfSales + f.overheads,
        profit: f.netProfit,
      },
    ];
  });
}

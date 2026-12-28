import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  explainQboError,
  isPaid,
  isVoided,
  jobName,
  pennyFix,
  qboCustomer,
  qboInvoice,
  qboName,
  qboPayment,
  qboProfitAndLoss,
  qboProfitByJob,
  qboTaxCode,
  queryString,
  quickBooksSettings,
  requestId,
  validQuickBooksSignature,
  webhookChanges,
  type QboInvoice,
} from "./quickbooks";

const codes = [
  { Id: "2", Name: "20.0% S" },
  { Id: "3", Name: "5.0% R" },
  { Id: "4", Name: "0.0% Z" },
  { Id: "5", Name: "20.0% RC" },
  { Id: "6", Name: "20.0% RC CIS" },
  { Id: "7", Name: "5.0% RC CIS" },
  { Id: "8", Name: "20.0% ECG" },
];

describe("QuickBooks VAT codes", () => {
  it("finds the UK codes by name, and only the construction reverse charge", () => {
    expect(qboTaxCode(codes, 2000, "standard")).toBe("2");
    expect(qboTaxCode(codes, 500, undefined)).toBe("3");
    expect(qboTaxCode(codes, 0, "standard")).toBe("4");
    expect(qboTaxCode(codes, 2000, "reverse_charge")).toBe("6");
    expect(qboTaxCode(codes, 500, "reverse_charge")).toBe("7");
    expect(qboTaxCode(codes, 1750, "standard")).toBeNull();
    // The other reverse charge (services from abroad) is never used instead.
    expect(
      qboTaxCode(
        codes.filter((c) => c.Id !== "6"),
        2000,
        "reverse_charge",
      ),
    ).toBeNull();
    expect(qboTaxCode([{ Id: "2", Name: "20.0% S", Active: false }], 2000, "standard")).toBeNull();
  });
});

describe("QuickBooks records", () => {
  const src = {
    ref: "INV-0007",
    issueDate: "2026-10-17",
    dueDate: "2026-10-31",
    description: "Deposit",
    quote: { ref: "Q-0012", title: "Kitchen" },
    lines: [
      { description: "Deposit", net: 150_000 },
      { description: "Less 5% retention", net: -7_500 },
    ],
  };

  it("sends net lines with the service and VAT code, under our number", () => {
    const inv = qboInvoice(src, {
      customerId: "58",
      itemId: "19",
      taxCode: "2",
      numberPrefix: "BOS-",
    });
    expect(inv).toMatchObject({
      CustomerRef: { value: "58" },
      DocNumber: "BOS-INV-0007",
      TxnDate: "2026-10-17",
      DueDate: "2026-10-31",
      GlobalTaxCalculation: "TaxExcluded",
    });
    expect(inv.Line).toEqual([
      {
        DetailType: "SalesItemLineDetail",
        Amount: 1500,
        Description: "Deposit",
        SalesItemLineDetail: {
          ItemRef: { value: "19" },
          TaxCodeRef: { value: "2" },
        },
      },
      {
        DetailType: "SalesItemLineDetail",
        Amount: -75,
        Description: "Less 5% retention",
        SalesItemLineDetail: {
          ItemRef: { value: "19" },
          TaxCodeRef: { value: "2" },
        },
      },
    ]);
    const noVat = qboInvoice(src, {
      customerId: "58",
      itemId: "19",
      taxCode: null,
    });
    expect(noVat).not.toHaveProperty("GlobalTaxCalculation");
    expect(noVat.Line[0].SalesItemLineDetail).toEqual({
      ItemRef: { value: "19" },
    });
  });

  it("makes names, queries and ids QuickBooks accepts", () => {
    expect(qboName("Hale: Kitchen\n extension ")).toBe("Hale - Kitchen extension");
    expect(jobName("Q-0012", "Elm Road: phase 2")).toBe("Q-0012 Elm Road - phase 2");
    expect(queryString("O'Brien \\ Sons")).toBe("'O\\'Brien \\\\ Sons'");
    const id = "0b8f3c1e-6a53-4d0e-9d1b-3f0a2c4e5d6f";
    expect(requestId("i", id, "abcdef123456")).toHaveLength(45);
    expect(
      qboCustomer({
        name: "Sarah Hale",
        email: null,
        phone: null,
        address: null,
      }),
    ).toEqual({ DisplayName: "Sarah Hale", PrintOnCheckName: "Sarah Hale" });
    expect(
      qboPayment({
        invoiceId: "145",
        customerId: "58",
        accountId: "35",
        date: "2026-11-01",
        amountPence: 118_50,
        reference: "A very long payment reference",
      }),
    ).toMatchObject({
      TotalAmt: 118.5,
      PaymentRefNum: "A very long payment r",
      DepositToAccountRef: { value: "35" },
      Line: [{ Amount: 118.5, LinkedTxn: [{ TxnId: "145", TxnType: "Invoice" }] }],
    });
  });

  it("evens out rounding by pennies, and nothing bigger", () => {
    const tax = {
      TotalTax: 20.01,
      TaxLine: [
        {
          Amount: 20.01,
          DetailType: "TaxLineDetail",
          TaxLineDetail: { TaxRateRef: { value: "3" } },
        },
      ],
    };
    expect(pennyFix(tax, -1, 3)).toEqual({
      TotalTax: 20,
      TaxLine: [{ ...tax.TaxLine[0], Amount: 20 }],
    });
    expect(pennyFix(tax, 0, 3)).toBeNull();
    expect(pennyFix(tax, 4, 3)).toBeNull();
    expect(pennyFix(undefined, 1, 1)).toBeNull();
    // Reverse charge codes carry two opposite lines: never touched.
    expect(pennyFix({ TotalTax: 0, TaxLine: [{ Amount: 20 }, { Amount: -20 }] }, 1, 2)).toBeNull();
  });

  it("never takes a voided invoice for a paid one", () => {
    const inv = (o: Partial<QboInvoice>) => ({
      Id: "1",
      SyncToken: "0",
      TotalAmt: 100,
      Balance: 0,
      CustomerRef: { value: "1" },
      ...o,
    });
    expect(isPaid(inv({}))).toBe(true);
    expect(isPaid(inv({ Balance: 40 }))).toBe(false);
    expect(isPaid(inv({ TotalAmt: 0, PrivateNote: "Voided" }))).toBe(false);
    expect(isVoided(inv({ TotalAmt: 0, PrivateNote: "Voided - Builder OS INV-0001" }))).toBe(true);
  });

  it("checks settings", () => {
    expect(quickBooksSettings.safeParse({ itemId: "19", syncFrom: "2026-10-01" }).success).toBe(true);
    expect(quickBooksSettings.safeParse({ itemId: "19'", syncFrom: "2026-10-01" }).success).toBe(false);
    expect(
      quickBooksSettings.safeParse({
        itemId: "19",
        syncFrom: "2026-10-01",
        numberPrefix: "B/",
      }).success,
    ).toBe(false);
  });
});

describe("QuickBooks webhooks", () => {
  it("accepts only bodies signed with the verifier token", () => {
    const body = "[]";
    const good = createHmac("sha256", "tok").update(body).digest("base64");
    expect(validQuickBooksSignature(body, good, "tok")).toBe(true);
    expect(validQuickBooksSignature(body + " ", good, "tok")).toBe(false);
    expect(validQuickBooksSignature(body, null, "tok")).toBe(false);
    expect(validQuickBooksSignature(body, good, "")).toBe(false);
  });

  it("reads today's events and the older format, and ignores the rest", () => {
    const event = (type: string, id: string) => ({
      specversion: "1.0",
      id: "x",
      type,
      time: "2026-12-28T09:00:00Z",
      intuitentityid: id,
      intuitaccountid: "9130",
      data: {},
    });
    expect(webhookChanges([event("qbo.invoice.updated.v1", "145"), event("qbo.payment.created.v1", "146"), event("qbo.customer.created.v1", "58")])).toEqual([
      { realmId: "9130", entity: "invoice", id: "145" },
      { realmId: "9130", entity: "payment", id: "146" },
    ]);
    expect(
      webhookChanges({
        eventNotifications: [
          {
            realmId: "9130",
            dataChangeEvent: {
              entities: [{ name: "Payment", id: "146", operation: "Create" }],
            },
          },
        ],
      }),
    ).toEqual([{ realmId: "9130", entity: "payment", id: "146" }]);
    expect(webhookChanges("nonsense")).toEqual([]);
    expect(webhookChanges([null, 3, {}])).toEqual([]);
  });
});

describe("QuickBooks errors", () => {
  const fault = (code: string, Message: string, Detail = "") => ({
    Fault: { Error: [{ Message, Detail, code }], type: "ValidationFault" },
  });
  it("says what to do, and whether trying again helps", () => {
    expect(explainQboError(400, { error: "invalid_grant" })).toMatchObject({
      needsAction: true,
      reconnect: true,
    });
    expect(explainQboError(401, null)).toMatchObject({ reconnect: true });
    const said = (code: string) => ({ Fault: { Error: [{ Message: "Bad", code }] } });
    expect(explainQboError(400, { QueryResponse: said("100") }).message).toMatch(/Bad/);
    expect(explainQboError(400, said("6540")).message).toMatch(/deposit/);
    expect(explainQboError(429, {})).toMatchObject({ needsAction: false });
    expect(explainQboError(503, "<html>")).toMatchObject({
      needsAction: false,
    });
    expect(explainQboError(400, fault("5010", "Stale Object Error"))).toMatchObject({ needsAction: false });
    expect(explainQboError(400, fault("6210", "Account Period Closed")).message).toMatch(/closing date/);
    expect(explainQboError(400, fault("6140", "Duplicate Document Number Error")).message).toMatch(/number prefix/);
    expect(explainQboError(400, fault("6000", "A business validation error", "Something odd"))).toMatchObject({
      needsAction: true,
      message: expect.stringContaining("Something odd"),
    });
  });
});

describe("QuickBooks reports", () => {
  const cells = (...v: string[]) => ({
    ColData: v.map((value) => ({ value })),
  });
  const pnl = (cols: string[], rows: [string, string[]][]) => ({
    Columns: { Column: ["", ...cols].map((ColTitle) => ({ ColTitle })) },
    Rows: {
      Row: rows.map(([group, v]) => ({
        group,
        Summary: cells(`Total ${group}`, ...v),
        Rows: { Row: [cells("Sales", ...v)] },
      })),
    },
  });

  it("adds up the business", () => {
    const r = pnl(
      ["Total"],
      [
        ["Income", ["12000.50"]],
        ["COGS", ["4000"]],
        ["GrossProfit", ["8000.50"]],
        ["Expenses", ["1000"]],
        ["NetIncome", ["7000.50"]],
      ],
    );
    expect(qboProfitAndLoss(r)).toEqual({
      income: 1_200_050,
      costOfSales: 400_000,
      overheads: 100_000,
      netProfit: 700_050,
    });
    expect(qboProfitAndLoss({})).toEqual({
      income: 0,
      costOfSales: 0,
      overheads: 0,
      netProfit: 0,
    });
  });

  it("splits out our jobs, leaving clients and totals out", () => {
    const r = pnl(
      ["Sarah Hale", "Q-0012 Elm Road kitchen", "Total Sarah Hale", "Ben Ito:Q-0013 Loft", "TOTAL"],
      [
        ["Income", ["10", "8400", "8410", "500", "8910"]],
        ["COGS", ["", "3000", "3000", "700", "3700"]],
        ["NetIncome", ["10", "5400", "5410", "-200", "5210"]],
      ],
    );
    expect(qboProfitByJob(r)).toEqual([
      {
        option: "Q-0012 Elm Road kitchen",
        income: 840_000,
        costs: 300_000,
        profit: 540_000,
      },
      { option: "Q-0013 Loft", income: 50_000, costs: 70_000, profit: -20_000 },
    ]);
  });
});

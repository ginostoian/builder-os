/**
 * Connecting to QuickBooks and setting it up with sensible UK defaults, so most builders press Connect and
 * are done: a "Building work" service on their sales account, their bank account, a Stripe account if they
 * have one, jobs under their clients, and a number prefix if QuickBooks already uses our invoice numbers.
 */
import "server-only";
import { QBO_ITEM_NAME, qboTaxCode, queryString, quickBooksSettings, requestId, type QboTaxCode, type QuickBooksSettings } from "@/core/quickbooks";
import { ukToday } from "@/core/payment-plan";
import { withTenant } from "@/db";
import { getQboConnection, saveQboConnection, saveQboSettings } from "@/db/quickbooks";
import { getXeroConnection } from "@/db/xero";
import { callQuickBooks, exchangeCode, QboClient, realmKey, revokeToken, sealToken, sealTokens } from "./client";

/** That QuickBooks company is already connected to a different Builder OS company. */
export class QuickBooksTakenError extends Error {}
/** The company uses Xero. One set of books at a time, or a payment would bounce between them. */
export class XeroConnectedError extends Error {}
/** The QuickBooks company doesn't work in pounds. */
export class NotUkError extends Error {}

type QAccount = {
  Id: string;
  Name: string;
  AccountType: string;
  AccountSubType?: string;
  Active?: boolean;
};
type QItem = {
  Id: string;
  Name: string;
  Type?: string;
  Active?: boolean;
  IncomeAccountRef?: { value: string; name?: string };
};
export type QPreferences = {
  TaxPrefs?: { UsingSalesTax?: boolean };
  CurrencyPrefs?: { HomeCurrency?: { value?: string } };
  SalesFormsPrefs?: { CustomTxnNumbers?: boolean };
};

export const readPreferences = async (q: QboClient) => (await q.request<{ Preferences?: QPreferences }>("GET", "/preferences")).Preferences ?? {};

/** Finish connecting after QuickBooks sends the person back. Returns the QuickBooks company's name. */
export async function completeConnection(orgId: string, memberId: string, code: string, realmId: string, redirectUri: string): Promise<string> {
  if (await withTenant(orgId, (tx) => getXeroConnection(tx, orgId))) throw new XeroConnectedError();
  const tokens = await exchangeCode(code, redirectUri);
  const [info, prefs] = await Promise.all([
    callQuickBooks<{ CompanyInfo?: { CompanyName?: string } }>(tokens.access_token, realmId, "GET", `/companyinfo/${encodeURIComponent(realmId)}`),
    callQuickBooks<{ Preferences?: QPreferences }>(tokens.access_token, realmId, "GET", "/preferences"),
  ]);
  const currency = prefs.Preferences?.CurrencyPrefs?.HomeCurrency?.value;
  if (currency && currency !== "GBP") {
    await revokeToken(tokens.refresh_token);
    throw new NotUkError();
  }
  const companyName = info.CompanyInfo?.CompanyName ?? "QuickBooks";
  try {
    await withTenant(orgId, (tx) =>
      saveQboConnection(tx, orgId, {
        realmId: realmKey(realmId),
        realmSealed: sealToken(realmId),
        companyName,
        memberId,
        ...sealTokens(tokens),
      }),
    );
  } catch (error) {
    const pg = (error as { code?: string; cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code;
    // Not revoked: that could end the other company's connection.
    if (pg === "23505") throw new QuickBooksTakenError();
    throw error;
  }
  await setUpDefaults(orgId, prefs.Preferences?.TaxPrefs?.UsingSalesTax !== false);
  return companyName;
}

const INCOME = (a: QAccount) => a.AccountType === "Income";
const BANK = (a: QAccount) => a.AccountType === "Bank";
/** Where a payment can go: a bank account, or a clearing account like Stripe or Undeposited Funds. */
const DEPOSIT = (a: QAccount) => BANK(a) || (a.AccountType === "Other Current Asset" && (a.AccountSubType === "UndepositedFunds" || /stripe|clearing|undeposited/i.test(a.Name)));

/** Choose the settings a UK builder would, unless the company already set them for this QuickBooks company. */
export async function setUpDefaults(orgId: string, vatRegistered: boolean) {
  const conn = await withTenant(orgId, (tx) => getQboConnection(tx, orgId));
  if (!conn) return;
  if (conn.settings) {
    await withTenant(orgId, (tx) => saveQboSettings(tx, orgId, conn.settings!, vatRegistered));
    return;
  }
  const q = new QboClient(orgId);
  const accounts = await q.query<QAccount>("Account", "where Active = true maxresults 1000");
  const banks = accounts.filter(BANK);
  const stripe = accounts.filter(DEPOSIT).find((a) => /stripe/i.test(a.Name));
  const bank = banks.find((a) => !/stripe|paypal|card|cash|savings/i.test(a.Name)) ?? banks.find((a) => a !== stripe);
  const itemId = await ensureItem(q, orgId, accounts);
  const clash = await q
    .query("Invoice", "where DocNumber = 'INV-0001' maxresults 1")
    .then((r) => r.length > 0)
    .catch(() => true);
  const settings: QuickBooksSettings = quickBooksSettings.parse({
    itemId,
    bankAccountId: bank?.Id,
    stripeAccountId: stripe?.Id,
    trackJobs: true,
    syncFrom: ukToday(),
    pullPayments: true,
    numberPrefix: clash ? "BOS-" : "",
  });
  await withTenant(orgId, (tx) => saveQboSettings(tx, orgId, settings, vatRegistered));
}

/** The "Building work" service our lines use: found, or made on the company's usual sales account. */
async function ensureItem(q: QboClient, orgId: string, accounts: QAccount[]): Promise<string> {
  const [found] = await q.query<QItem>("Item", `where Name = ${queryString(QBO_ITEM_NAME)} and Active = true maxresults 1`);
  if (found) return found.Id;
  const income = accounts.filter(INCOME);
  const sales =
    income.find((a) => /^sales$/i.test(a.Name)) ??
    income.find((a) => a.AccountSubType === "ServiceFeeIncome") ??
    income.find((a) => a.AccountSubType === "SalesOfProductIncome" || /sales|services|income/i.test(a.Name)) ??
    income[0];
  if (!sales) throw new Error("No income account in QuickBooks.");
  const made = await q.request<{ Item?: QItem }>("POST", "/item", {
    body: {
      Name: QBO_ITEM_NAME,
      Type: "Service",
      IncomeAccountRef: { value: sales.Id },
    },
    query: { requestid: requestId("item", orgId) },
  });
  if (!made.Item?.Id) throw new Error("QuickBooks didn't return the new service.");
  return made.Item.Id;
}

export type QuickBooksChoices = {
  items: { id: string; name: string; account: string | null }[];
  bankAccounts: { id: string; name: string }[];
  vatOn: boolean;
  /** QuickBooks has the construction reverse charge code. */
  reverseChargeReady: boolean;
  /** QuickBooks keeps our invoice numbers, rather than giving invoices its own. */
  keepsOurNumbers: boolean;
};

/** What the settings form can choose from, read live from QuickBooks. */
export async function quickBooksChoices(orgId: string): Promise<QuickBooksChoices> {
  const q = new QboClient(orgId);
  const [items, accounts, codes, prefs] = await Promise.all([
    q.query<QItem>("Item", "where Active = true maxresults 1000"),
    q.query<QAccount>("Account", "where Active = true maxresults 1000"),
    q.query<QboTaxCode>("TaxCode", "maxresults 1000"),
    readPreferences(q),
  ]);
  return {
    items: items
      .filter((i) => i.IncomeAccountRef && i.Type !== "Category")
      .map((i) => ({
        id: i.Id,
        name: i.Name,
        account: i.IncomeAccountRef?.name ?? null,
      })),
    bankAccounts: accounts.filter(DEPOSIT).map((a) => ({ id: a.Id, name: a.Name })),
    vatOn: prefs.TaxPrefs?.UsingSalesTax !== false,
    reverseChargeReady: Boolean(qboTaxCode(codes, 2000, "reverse_charge")),
    keepsOurNumbers: prefs.SalesFormsPrefs?.CustomTxnNumbers === true,
  };
}

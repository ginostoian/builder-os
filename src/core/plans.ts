/**
 * Plans and what each one unlocks (the Pricing page). Plans are per company, not per seat:
 *
 * - Free: quoting only. 3 sent quotes a month, 25 library items, 10 products in the catalogue.
 * - Essentials (£49 + VAT): getting paid. Unlimited quotes, variations, payment plans, invoicing,
 *   reminders, bundles, your branding. Everything for running a job too (projects, contracts, team, site
 *   app, costs), for up to 2 ongoing projects at once.
 * - Pro (£89 + VAT for the first 100 companies, then £119): running the business. Unlimited
 *   projects, pipeline and automations, online survey booking, calendar, full reports.
 *
 * Paid plans can be paid yearly, for the price of 10 months.
 *
 * New companies get Pro free for 14 days, no card. Companies can be "complimentary" (Pro for free, set by
 * the platform team). Check features with `planHas`, never by comparing plan names.
 */

export const PLANS = ["free", "essentials", "pro"] as const;
export type Plan = (typeof PLANS)[number];
export type PaidPlan = Exclude<Plan, "free">;
export const PAID_PLANS = ["essentials", "pro"] as const satisfies readonly PaidPlan[];
export const BILLING_INTERVALS = ["month", "year"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const PLAN_LABEL: Record<Plan, string> = { free: "Free", essentials: "Essentials", pro: "Pro" };
/** Monthly price in pence, excluding VAT. */
export const PLAN_PRICE_PENCE: Record<PaidPlan, number> = { essentials: 4_900, pro: 8_900 };
/** A year costs this many months: two are free. */
export const YEARLY_MONTHS_PAID = 10;
/** What a plan costs each time it's billed, in pence, excluding VAT. */
export const planPricePence = (plan: PaidPlan, interval: BillingInterval): number => PLAN_PRICE_PENCE[plan] * (interval === "year" ? YEARLY_MONTHS_PAID : 1);
/**
 * Pro's launch price is for the first 100 paying companies. After that, set PLAN_PRICE_PENCE.pro to this and
 * run `pnpm stripe:setup` again: new subscriptions pay it, existing ones stay on the price they signed up at.
 */
export const PRO_STANDARD_PENCE = 11_900;
export const LAUNCH_COMPANIES = 100;

/**
 * Whether companies can take card and bank payments from their clients through Builder OS (Stripe Connect).
 * Off: clients pay by bank transfer to the details on the invoice. The code stays, so it can come back.
 */
export const CLIENT_ONLINE_PAYMENTS = false;
/** Stripe price lookup keys (created by `pnpm stripe:setup`). */
export const PLAN_LOOKUP_KEY: Record<PaidPlan, Record<BillingInterval, string>> = {
  essentials: { month: "builderos_essentials_monthly", year: "builderos_essentials_yearly" },
  pro: { month: "builderos_pro_monthly", year: "builderos_pro_yearly" },
};

export const TRIAL_DAYS = 14;
export const FREE_QUOTES_PER_MONTH = 3;
export const FREE_LIBRARY_ITEMS = 25;
export const FREE_CATALOGUE_PRODUCTS = 10;
/** Projects Essentials can have on the go at once (anything not complete). Free has none, Pro has no limit. */
export const ESSENTIALS_ONGOING_PROJECTS = 2;
export const ongoingProjectLimit = (plan: Plan): number | null => (plan === "pro" ? null : plan === "essentials" ? ESSENTIALS_ONGOING_PROJECTS : 0);
/** Logins on Free: the company's first Admin (then the earliest member) keeps theirs; others wait for an upgrade. */
export const FREE_USERS = 1;

/** Feature → the cheapest plan that has it. */
export const FEATURES = {
  /** Quotes beyond the Free monthly allowance, a library beyond 25 items and a catalogue beyond 10 products. */
  unlimited_quotes: "essentials",
  bundles: "essentials",
  branding: "essentials",
  variations: "essentials",
  /** Payment plans, invoices and payment reminders. */
  invoicing: "essentials",
  floor_plans: "essentials",
  takeoffs: "pro",
  /** Essentials: up to `ESSENTIALS_ONGOING_PROJECTS` at once. */
  projects: "essentials",
  contracts: "essentials",
  team: "essentials",
  site_app: "essentials",
  costs: "essentials",
  pipeline: "pro",
  automations: "pro",
  calendar: "pro",
  reports: "pro",
} as const satisfies Record<string, Plan>;
export type Feature = keyof typeof FEATURES;

export const FEATURE_LABEL: Record<Feature, string> = {
  unlimited_quotes: "Unlimited quotes",
  bundles: "Bundles",
  branding: "Your branding on quotes and invoices",
  variations: "Variations",
  invoicing: "Payment plans, invoices and reminders",
  floor_plans: "Floor plans",
  takeoffs: "Takeoffs from drawings",
  projects: "Projects",
  contracts: "Contracts",
  team: "Team, timesheets and certificates",
  site_app: "The site app",
  costs: "Job costing and purchases",
  pipeline: "The sales pipeline",
  automations: "Email automations",
  calendar: "The calendar",
  reports: "Reports",
};

/** Whether the label reads as more than one thing ("Reports are", "The calendar is"). */
export const featureIsPlural = (feature: Feature) => !/^(The|Your) /.test(FEATURE_LABEL[feature]);

const RANK: Record<Plan, number> = { free: 0, essentials: 1, pro: 2 };

export const planHas = (plan: Plan, feature: Feature) => RANK[plan] >= RANK[FEATURES[feature]];

/** Stripe subscription statuses that still give the paid plan. Past due: a grace period while Stripe retries. */
const LIVE = new Set(["active", "trialing", "past_due"]);

export type BillingFacts = {
  plan: Plan;
  comped: boolean;
  trialEndsAt: Date | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export type Entitlement = {
  plan: Plan;
  why: "comped" | "subscription" | "trial" | "free";
  /** Whole days of trial left (trial only). */
  trialDaysLeft: number | null;
  /** Paying, but the last payment failed. */
  pastDue: boolean;
};

/** What a company can use right now. */
export function entitlement(b: BillingFacts, now: Date): Entitlement {
  if (b.comped) return { plan: "pro", why: "comped", trialDaysLeft: null, pastDue: false };
  if (b.plan !== "free" && b.subscriptionStatus && LIVE.has(b.subscriptionStatus)) {
    return { plan: b.plan, why: "subscription", trialDaysLeft: null, pastDue: b.subscriptionStatus === "past_due" };
  }
  if (b.trialEndsAt && b.trialEndsAt.getTime() > now.getTime()) {
    return { plan: "pro", why: "trial", trialDaysLeft: Math.ceil((b.trialEndsAt.getTime() - now.getTime()) / 86_400_000), pastDue: false };
  }
  return { plan: "free", why: "free", trialDaysLeft: null, pastDue: false };
}

/** The plan and billing period a Stripe price stands for, from its lookup key. */
export function planForLookupKey(key: string | null | undefined): { plan: PaidPlan; interval: BillingInterval } | null {
  for (const plan of PAID_PLANS) for (const interval of BILLING_INTERVALS) if (PLAN_LOOKUP_KEY[plan][interval] === key) return { plan, interval };
  return null;
}

/** The plan that unlocks a feature, for upgrade prompts ("Upgrade to Pro"). */
export const planFor = (feature: Feature): Plan => FEATURES[feature];

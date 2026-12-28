import { planPricePence, type BillingInterval, type PaidPlan } from "@/core/plans";

const pounds = (pence: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: pence % 100 ? 2 : 0 }).format(pence / 100);

/** A plan's price as shown for a billing period: "£490", "/ year", and what that is a month. */
export function priceFor(plan: PaidPlan | "free", interval: BillingInterval): { price: string; per: string; note: string | null } {
  if (plan === "free") return { price: "£0", per: "/ month", note: null };
  const pence = planPricePence(plan, interval);
  return interval === "year" ? { price: pounds(pence), per: "/ year", note: `Works out at ${pounds(Math.round(pence / 12))} a month` } : { price: pounds(pence), per: "/ month", note: null };
}

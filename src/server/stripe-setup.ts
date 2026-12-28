/**
 * Our plans in Stripe: the Essentials and Pro products, their monthly and yearly GBP prices (found by lookup
 * key, so the app needs no price ids), and the billing portal, where a company switches between them, updates
 * its card, sees invoices and cancels.
 *
 * Safe to run again: a price is kept unless its amount has changed. A changed amount (say, the end of the
 * launch price) needs a new price; the lookup key moves to it, and companies already subscribed stay on the
 * price they signed up at.
 *
 * Run from the owner admin ("Plans in Stripe") or with `pnpm stripe:setup`.
 */
import type Stripe from "stripe";
import { BILLING_INTERVALS, PAID_PLANS, PLAN_LABEL, PLAN_LOOKUP_KEY, planPricePence } from "@/core/plans";

const HEADLINE = "Builder OS: manage your plan";
const PERIOD = { month: "monthly", year: "yearly" } as const;
const idOf = (x: string | { id: string }) => (typeof x === "string" ? x : x.id);

export async function setUpPlans(stripe: Stripe, portalId?: string): Promise<{ log: string[]; portalId: string }> {
  const log: string[] = [];
  const products: { product: string; prices: string[] }[] = [];
  for (const plan of PAID_PLANS) {
    const keys = BILLING_INTERVALS.map((i) => PLAN_LOOKUP_KEY[plan][i]);
    const existing = (await stripe.prices.list({ lookup_keys: keys, active: true, limit: 10 })).data;
    const product = existing[0]
      ? idOf(existing[0].product)
      : (await stripe.products.create({ name: `Builder OS ${PLAN_LABEL[plan]}`, tax_code: "txcd_10103001", metadata: { plan } }, { idempotencyKey: `product-${plan}` })).id;
    // So a subscription on an older price can still be matched to its plan.
    if (existing[0]) await stripe.products.update(product, { metadata: { plan } });
    const prices: string[] = [];
    for (const interval of BILLING_INTERVALS) {
      const lookup = PLAN_LOOKUP_KEY[plan][interval];
      const amount = planPricePence(plan, interval);
      const label = `${PLAN_LABEL[plan]} ${PERIOD[interval]}, £${amount / 100}`;
      const current = existing.find((p) => p.lookup_key === lookup);
      if (current && current.unit_amount === amount) {
        log.push(`${label}: already there.`);
        prices.push(current.id);
        continue;
      }
      const price = await stripe.prices.create({
        product,
        currency: "gbp",
        unit_amount: amount,
        recurring: { interval },
        tax_behavior: "exclusive",
        lookup_key: lookup,
        transfer_lookup_key: true,
        nickname: `${PLAN_LABEL[plan]} ${PERIOD[interval]}`,
      });
      log.push(`${label}: created.`);
      prices.push(price.id);
    }
    products.push({ product, prices });
  }

  const settings = {
    business_profile: { headline: HEADLINE },
    features: {
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address", "tax_id"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "other"] } },
      subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products },
    },
  } satisfies Stripe.BillingPortal.ConfigurationCreateParams;
  // Update the portal in use, so its id in Vercel stays right. Otherwise the one an earlier run made.
  const portal = portalId || (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data.find((c) => c.business_profile.headline === HEADLINE)?.id;
  const saved = portal ? await stripe.billingPortal.configurations.update(portal, settings) : await stripe.billingPortal.configurations.create(settings);
  log.push(`Billing page: ${portal ? "updated" : "created"}.`);
  return { log, portalId: saved.id };
}

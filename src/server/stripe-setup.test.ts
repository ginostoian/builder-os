/** Setting up the plans in Stripe, against a small stand-in for Stripe. */
import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { setUpPlans } from "./stripe-setup";

type Price = { id: string; product: string; unit_amount: number; lookup_key: string; recurring: { interval: string } };

function fakeStripe(prices: Price[]) {
  const calls: string[] = [];
  const portals: { id: string; business_profile: { headline: string }; features: { subscription_update: { products: { product: string; prices: string[] }[] } } }[] = [];
  let n = 0;
  const api = {
    prices: {
      list: async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: prices.filter((p) => lookup_keys.includes(p.lookup_key)) }),
      create: async (p: Omit<Price, "id">) => {
        for (const old of prices) if (old.lookup_key === p.lookup_key) old.lookup_key = "";
        const made = { ...p, id: `price_${++n}` };
        prices.push(made);
        calls.push(p.lookup_key);
        return made;
      },
    },
    products: { create: async ({ metadata }: { metadata: { plan: string } }) => ({ id: `prod_${metadata.plan}` }), update: async () => ({}) },
    billingPortal: {
      configurations: {
        list: async () => ({ data: portals }),
        create: async (c: Omit<(typeof portals)[number], "id">) => (portals.push({ ...c, id: "bpc_1" }), { id: "bpc_1" }),
        update: async (id: string, c: Omit<(typeof portals)[number], "id">) => (Object.assign(portals.find((p) => p.id === id) ?? {}, c), { id }),
      },
    },
  };
  return { stripe: api as unknown as Stripe, calls, portals };
}

describe("setUpPlans", () => {
  it("adds yearly prices next to the monthly ones, and nothing twice", async () => {
    const monthly = (plan: string, amount: number): Price => ({ id: `old_${plan}`, product: `prod_${plan}`, unit_amount: amount, lookup_key: `builderos_${plan}_monthly`, recurring: { interval: "month" } });
    const prices = [monthly("essentials", 4_900), monthly("pro", 8_900)];
    const { stripe, calls, portals } = fakeStripe(prices);
    await setUpPlans(stripe);
    expect(calls).toEqual(["builderos_essentials_yearly", "builderos_pro_yearly"]);
    expect(prices.slice(2)).toMatchObject([
      { product: "prod_essentials", unit_amount: 49_000, recurring: { interval: "year" } },
      { product: "prod_pro", unit_amount: 89_000, recurring: { interval: "year" } },
    ]);
    // The billing page offers both periods of both plans.
    expect(portals[0].features.subscription_update.products).toEqual([
      { product: "prod_essentials", prices: ["old_essentials", "price_1"] },
      { product: "prod_pro", prices: ["old_pro", "price_2"] },
    ]);
    await setUpPlans(stripe);
    expect(calls).toHaveLength(2);
    expect(portals).toHaveLength(1);
  });

  it("starts from nothing, and replaces a price whose amount changed", async () => {
    const { stripe, calls } = fakeStripe([]);
    await setUpPlans(stripe);
    expect(calls).toHaveLength(4);
    const old = fakeStripe([{ id: "old", product: "prod_pro", unit_amount: 7_900, lookup_key: "builderos_pro_monthly", recurring: { interval: "month" } }]);
    await setUpPlans(old.stripe, "bpc_live");
    expect(old.calls).toContain("builderos_pro_monthly");
  });
});

/** Kitchens: their prices, the client's link and replies, and the company's own ranges. The design itself is in the floor plan. */
import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { migratePlan } from "@/core/floorplan/plan";
import { clientChoices, clientPlan, describeChange, isEmptyChange, resolvePicks, type KitchenRange, type Picks, type RangeInput, type ShareSettings } from "@/core/kitchen/share";
import { NO_PRICES, partsOf, priceParts, quoteSections, totals, type Pricing, type QuoteDetail } from "@/core/kitchen/parts";
import type { PlanToQuoteInput } from "@/core/schemas";
import { getFloorPlan, sendPlanToQuote } from "./floorplans";
import type { Tx } from "./index";
import { membersWithRoles, notify } from "./notifications";
import { floorPlanKitchens as kitchens, kitchenFeedback, kitchenRanges, organizations } from "./schema";

const MAX_RANGES = 50;
const MAX_FEEDBACK = 200;
export type KitchenErrorReason = "not_found" | "too_many" | "empty" | "no_prices" | "not_offered";
export class KitchenError extends Error {
  constructor(readonly reason: KitchenErrorReason) {
    super(reason);
  }
}
const one = (orgId: string, planId: string) => and(eq(kitchens.orgId, orgId), eq(kitchens.floorPlanId, planId));

/** Everything the planner needs besides the plan. */
export async function kitchenExtras(tx: Tx, orgId: string, planId: string) {
  const [k] = await tx
    .select({ prices: kitchens.prices, markupBps: kitchens.markupBps, token: kitchens.shareToken, share: kitchens.share, sharedAt: kitchens.sharedAt })
    .from(kitchens)
    .where(one(orgId, planId));
  const feedback = await tx
    .select({ id: kitchenFeedback.id, name: kitchenFeedback.name, message: kitchenFeedback.message, style: kitchenFeedback.style, createdAt: kitchenFeedback.createdAt })
    .from(kitchenFeedback)
    .where(and(eq(kitchenFeedback.orgId, orgId), eq(kitchenFeedback.floorPlanId, planId)))
    .orderBy(desc(kitchenFeedback.createdAt))
    .limit(MAX_FEEDBACK);
  return { pricing: k ? { prices: k.prices, markupBps: k.markupBps } : NO_PRICES, token: k?.token ?? null, share: k?.share ?? null, sharedAt: k?.sharedAt ?? null, feedback };
}

/** Notes that this plan has a kitchen, which is what the usage page counts. */
export const markKitchen = (tx: Tx, orgId: string, planId: string) => tx.insert(kitchens).values({ orgId, floorPlanId: planId }).onConflictDoNothing();

async function planHere(tx: Tx, orgId: string, planId: string) {
  const plan = await getFloorPlan(tx, orgId, planId);
  if (!plan) throw new KitchenError("not_found");
  return plan;
}

export async function saveKitchenPricing(tx: Tx, orgId: string, planId: string, p: Pricing): Promise<void> {
  await planHere(tx, orgId, planId);
  await tx.insert(kitchens).values({ orgId, floorPlanId: planId, ...p }).onConflictDoUpdate({ target: [kitchens.orgId, kitchens.floorPlanId], set: { ...p, updatedAt: new Date() } });
}

/** The saved plan's parts with their prices: this kitchen's own first, then its range's. */
export async function pricedKitchen(tx: Tx, orgId: string, planId: string) {
  const plan = await planHere(tx, orgId, planId);
  const k = plan.content.kitchen;
  if (!k?.units.length) throw new KitchenError("empty");
  const { pricing } = await kitchenExtras(tx, orgId, planId);
  const range = k.rangeId ? await getRange(tx, orgId, k.rangeId) : null;
  const parts = priceParts(partsOf(plan.content, k), pricing.prices, range?.prices);
  return { plan, kitchen: k, range, pricing, parts, totals: totals(parts, pricing.markupBps) };
}

/** Add the kitchen to a quote with the prices saved here, at cost with the markup on top like any other line. */
export async function kitchenToQuote(tx: Tx, orgId: string, input: { planId: string; target: PlanToQuoteInput["target"]; detail: QuoteDetail; attach: boolean }): Promise<string> {
  const { plan, parts, pricing } = await pricedKitchen(tx, orgId, input.planId);
  const anyPrice = parts.some((p) => p.pence !== null);
  if (!anyPrice && input.detail !== "items") throw new KitchenError("no_prices");
  const sections = quoteSections(parts, input.detail, plan.name, anyPrice).map((s) => ({ name: s.name, lines: s.lines.map((l) => ({ ...l, markupBps: pricing.markupBps })) }));
  return sendPlanToQuote(tx, orgId, { planId: input.planId, target: input.target, attach: input.attach, sections });
}

// ── The client's link ────────────────────────────────────────────────────────

/** Share it, or update the copy the client sees. The link stays the same. */
export async function shareKitchen(tx: Tx, orgId: string, planId: string, share: ShareSettings): Promise<string> {
  const { plan, totals: sum } = await pricedKitchen(tx, orgId, planId);
  const values = { share, sharedName: plan.name, sharedPlan: clientPlan(plan.content), sharedPricePence: share.showPrice && sum.cost > 0 ? sum.sell : null, sharedAt: new Date() };
  const [row] = await tx
    .insert(kitchens)
    .values({ orgId, floorPlanId: planId, shareToken: randomBytes(24).toString("base64url"), ...values })
    .onConflictDoUpdate({ target: [kitchens.orgId, kitchens.floorPlanId], set: { ...values, updatedAt: new Date(), shareToken: sql`coalesce(${kitchens.shareToken}, excluded.share_token)` } })
    .returning({ token: kitchens.shareToken });
  return row.token!;
}

/** Switch the link off. Sharing again makes a new one. */
export async function stopSharingKitchen(tx: Tx, orgId: string, planId: string): Promise<void> {
  await tx.update(kitchens).set({ shareToken: null, sharedPlan: null, sharedPricePence: null, sharedAt: null }).where(one(orgId, planId));
}

/** What someone with the link sees. */
export async function sharedKitchen(tx: Tx, orgId: string, planId: string) {
  const [k] = await tx.select({ name: kitchens.sharedName, plan: kitchens.sharedPlan, share: kitchens.share, pricePence: kitchens.sharedPricePence, sharedAt: kitchens.sharedAt }).from(kitchens).where(one(orgId, planId));
  if (!k?.plan || !k.share || !k.sharedAt) return null;
  return { name: k.name ?? "Kitchen", plan: migratePlan(k.plan), choices: clientChoices(k.share.choices), message: k.share.message, pricePence: k.pricePence, sharedAt: k.sharedAt };
}

/** Whose kitchen it is: what goes at the top of the client's page and the printed pack. */
export async function kitchenCompany(tx: Tx, orgId: string) {
  const [org] = await tx
    .select({ name: organizations.name, tradingName: organizations.tradingName, logoUrl: organizations.logoUrl, brandColour: organizations.brandColour, phone: organizations.contactPhone, email: organizations.contactEmail })
    .from(organizations)
    .where(eq(organizations.id, orgId));
  return org;
}

export async function addKitchenFeedback(tx: Tx, orgId: string, planId: string, input: { name: string; message: string; picks?: Picks }) {
  const [k] = await tx.select({ share: kitchens.share, name: kitchens.sharedName }).from(kitchens).where(one(orgId, planId));
  if (!k?.share) throw new KitchenError("not_found");
  const change = input.picks ? resolvePicks(k.share.choices, input.picks) : undefined;
  if (change === null) throw new KitchenError("not_offered");
  const style = change && !isEmptyChange(change) ? change : null;
  if (!style && !input.message) throw new KitchenError("empty");
  const [{ n }] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(kitchenFeedback).where(and(eq(kitchenFeedback.orgId, orgId), eq(kitchenFeedback.floorPlanId, planId)));
  if (n >= MAX_FEEDBACK) throw new KitchenError("too_many");
  await tx.insert(kitchenFeedback).values({ orgId, floorPlanId: planId, name: input.name, message: input.message, style });
  const picked = style ? describeChange(style).map(([a, b]) => `${a}: ${b}`).join(". ") : "";
  const title = `${input.name} ${style ? "chose finishes for" : "commented on"} ${k.name ?? "a kitchen"}`;
  const body = [input.message, picked].filter(Boolean).join("\n");
  const href = `/app/floor-plans/${planId}/kitchen?show=replies`;
  await notify(tx, orgId, await membersWithRoles(tx, orgId, ["admin", "office", "estimator"]), { kind: "kitchen_feedback", title, body, href });
  return { title, body, href, kitchen: k.name ?? "Kitchen" };
}


// ── Ranges ───────────────────────────────────────────────────────────────────

const rangeColumns = { id: kitchenRanges.id, name: kitchenRanges.name, supplier: kitchenRanges.supplier, finishes: kitchenRanges.finishes, prices: kitchenRanges.prices };
export const listRanges = (tx: Tx, orgId: string): Promise<KitchenRange[]> => tx.select(rangeColumns).from(kitchenRanges).where(eq(kitchenRanges.orgId, orgId)).orderBy(asc(kitchenRanges.name)).limit(MAX_RANGES);
export async function getRange(tx: Tx, orgId: string, id: string): Promise<KitchenRange | null> {
  const [row] = await tx.select(rangeColumns).from(kitchenRanges).where(and(eq(kitchenRanges.orgId, orgId), eq(kitchenRanges.id, id)));
  return row ?? null;
}
export async function saveRange(tx: Tx, orgId: string, id: string | null, input: RangeInput): Promise<string> {
  if (id) {
    const rows = await tx.update(kitchenRanges).set(input).where(and(eq(kitchenRanges.orgId, orgId), eq(kitchenRanges.id, id))).returning({ id: kitchenRanges.id });
    if (!rows.length) throw new KitchenError("not_found");
    return id;
  }
  const [{ n }] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(kitchenRanges).where(eq(kitchenRanges.orgId, orgId));
  if (n >= MAX_RANGES) throw new KitchenError("too_many");
  const [row] = await tx.insert(kitchenRanges).values({ orgId, ...input }).returning({ id: kitchenRanges.id });
  return row.id;
}
export async function deleteRange(tx: Tx, orgId: string, id: string): Promise<void> {
  const rows = await tx.delete(kitchenRanges).where(and(eq(kitchenRanges.orgId, orgId), eq(kitchenRanges.id, id))).returning({ id: kitchenRanges.id });
  if (!rows.length) throw new KitchenError("not_found");
}

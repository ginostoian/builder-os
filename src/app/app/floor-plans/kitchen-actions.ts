"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { addRoom } from "@/core/floorplan/edit";
import { emptyPlan, planDetailsInput, planSaveInput } from "@/core/floorplan/plan";
import { LOOKS } from "@/core/kitchen/finishes";
import { autoKitchen, KITCHEN_LAYOUTS, type KitchenLayout } from "@/core/kitchen/layouts";
import { pricingInput, QUOTE_DETAIL, type QuoteDetail } from "@/core/kitchen/parts";
import { emptyKitchen } from "@/core/kitchen/place";
import { rangeInput, shareInput } from "@/core/kitchen/share";
import { can, type Permission } from "@/core/roles";
import { id, planToQuoteInput } from "@/core/schemas";
import { createFloorPlan, FloorPlanError, saveFloorPlan } from "@/db/floorplans";
import { deleteRange, KitchenError, kitchenToQuote, markKitchen, saveKitchenPricing, saveRange, shareKitchen, stopSharingKitchen, type KitchenErrorReason } from "@/db/kitchens";
import { QuoteError } from "@/db/quotes";
import { appOrigin } from "@/server/origin";
import { planBlock } from "@/server/plan";
import { QUOTE_MESSAGES } from "@/server/quote-messages";

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string; conflict?: boolean };

const MESSAGES: Record<KitchenErrorReason, string> = {
  not_found: "That was deleted somewhere else.",
  too_many: "You've reached the most ranges a company can have. Delete some you don't need.",
  empty: "Add some units to the kitchen first.",
  no_prices: "Nothing in the list has a price yet. Add some prices, or choose every item on its own line.",
  not_offered: "That isn't one of the choices.",
};
const PLAN_MESSAGES: Record<FloorPlanError["reason"], string> = {
  not_found: "This plan was deleted somewhere else.",
  conflict: "Someone else has saved this plan since you opened it.",
  too_many: "You've reached the most floor plans a company can have. Delete some you don't need.",
  bad_link: "That project or client isn't there any more. Choose another.",
};

async function change<T extends object>(fn: (s: Session) => Promise<T>, { needs = "projects.edit", refresh = true, support }: { needs?: Permission; refresh?: boolean; support?: string } = {}): Promise<Result<T>> {
  const session = await getActionSession(support);
  if (!can(session.role, "projects.edit") || !can(session.role, needs)) return { ok: false, message: needs === "quotes.edit" ? "Your role can't change prices or quotes." : "Your role can't change floor plans." };
  const blocked = await planBlock("floor_plans");
  if (blocked) return { ok: false, message: blocked };
  try {
    const result = await fn(session);
    if (refresh) revalidatePath("/app/floor-plans", "layout");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof FloorPlanError) return { ok: false, message: PLAN_MESSAGES[error.reason], conflict: error.reason === "conflict" };
    if (error instanceof KitchenError) return { ok: false, message: MESSAGES[error.reason] };
    if (error instanceof QuoteError) return { ok: false, message: QUOTE_MESSAGES[error.reason] };
    throw error;
  }
}
const SUPPORT = "Planned or changed a kitchen";
const invalid = (message = "Something in the kitchen isn't valid. Undo the last change and try again.") => ({ ok: false as const, message });

/** Autosave. Doesn't refresh the page: the planner already shows the latest. */
export async function saveKitchenAction(input: unknown): Promise<Result<{ revision: number }>> {
  const p = planSaveInput.safeParse(input);
  if (!p.success) return invalid();
  return change(
    (s) =>
      withSession(s, async (tx) => {
        const revision = await saveFloorPlan(tx, s.orgId, p.data);
        if (p.data.doc.kitchen?.units.length) await markKitchen(tx, s.orgId, p.data.planId);
        return { revision };
      }),
    { refresh: false, support: SUPPORT },
  );
}

const startInput = planDetailsInput.extend({
  width: z.number().int().min(1_500).max(15_000),
  depth: z.number().int().min(1_500).max(15_000),
  layout: z.enum(KITCHEN_LAYOUTS.map((l) => l.id) as [KitchenLayout, ...KitchenLayout[]]).or(z.literal("empty")),
  look: z.string().max(40),
});
/** A new plan: one room of this size, with a kitchen already laid out in it. */
export async function startKitchenAction(input: unknown): Promise<Result<{ id: string }>> {
  const p = startInput.safeParse(input);
  if (!p.success) return invalid(p.error.issues[0]?.path[0] === "name" ? "Give the kitchen a name." : "Check the room size: each side should be between 1.5 m and 15 m.");
  const { width, depth, layout, look, ...details } = p.data;
  return change(
    (s) =>
      withSession(s, async (tx) => {
        const room = addRoom(emptyPlan(), { x: -50, y: -50 }, { x: width + 50, y: depth + 50 }, 100);
        const blank = emptyKitchen(LOOKS.find((l) => l.id === look));
        const planId = await createFloorPlan(tx, s.orgId, { ...details, from: "blank" }, s.memberId);
        await saveFloorPlan(tx, s.orgId, { planId, revision: 1, doc: { ...room, kitchen: layout === "empty" ? blank : autoKitchen(room, blank, layout) } });
        await markKitchen(tx, s.orgId, planId);
        return { id: planId };
      }),
    { support: SUPPORT },
  );
}

const pricesInput = z.object({ planId: id, pricing: pricingInput });
export async function saveKitchenPricesAction(input: unknown): Promise<Result> {
  const p = pricesInput.safeParse(input);
  if (!p.success) return invalid("One of the prices isn't valid.");
  return change(async (s) => (await withSession(s, (tx) => saveKitchenPricing(tx, s.orgId, p.data.planId, p.data.pricing)), {}), { needs: "quotes.edit", refresh: false, support: SUPPORT });
}

const quoteInput = z.object({ planId: id, target: planToQuoteInput.shape.target, detail: z.enum(Object.keys(QUOTE_DETAIL) as [QuoteDetail, ...QuoteDetail[]]), attach: z.boolean() });
export async function kitchenToQuoteAction(input: unknown): Promise<Result<{ quoteId: string }>> {
  const p = quoteInput.safeParse(input);
  if (!p.success) return invalid("Check who the quote is for and its title, then try again.");
  const r = await change(async (s) => ({ quoteId: await withSession(s, (tx) => kitchenToQuote(tx, s.orgId, p.data)) }), { needs: "quotes.edit", support: "Put a kitchen on a draft quote" });
  if (r.ok) revalidatePath("/app/quotes", "layout");
  return r;
}

/** Makes the client's link, or updates what it shows. It reaches the customer's client, so support can't. */
export async function shareKitchenAction(planId: string, input: unknown): Promise<Result<{ url: string }>> {
  const p = shareInput.safeParse(input);
  if (!id.safeParse(planId).success || !p.success) return invalid("Something in the choices isn't valid. Reload the page and try again.");
  return change(async (s) => {
    if (p.data.showPrice && !can(s.role, "quotes.edit")) throw new KitchenError("no_prices");
    const token = await withSession(s, (tx) => shareKitchen(tx, s.orgId, planId, p.data));
    return { url: `${await appOrigin()}/kitchen/${token}` };
  });
}
export async function stopSharingKitchenAction(planId: string): Promise<Result> {
  if (!id.safeParse(planId).success) return invalid(MESSAGES.not_found);
  return change(async (s) => (await withSession(s, (tx) => stopSharingKitchen(tx, s.orgId, planId)), {}));
}

export async function saveRangeAction(rangeId: string | null, input: unknown): Promise<Result<{ id: string }>> {
  const p = rangeInput.safeParse(input);
  if ((rangeId !== null && !id.safeParse(rangeId).success) || !p.success) return invalid(!p.success && p.error.issues[0]?.path[0] === "name" ? "Give the range a name." : "Something in the range isn't valid. Check the names and prices.");
  return change(async (s) => ({ id: await withSession(s, (tx) => saveRange(tx, s.orgId, rangeId, p.data)) }), { needs: "quotes.edit", support: "Changed a kitchen range" });
}
export async function deleteRangeAction(rangeId: string): Promise<Result> {
  if (!id.safeParse(rangeId).success) return invalid(MESSAGES.not_found);
  return change(async (s) => (await withSession(s, (tx) => deleteRange(tx, s.orgId, rangeId)), {}), { needs: "quotes.edit" });
}

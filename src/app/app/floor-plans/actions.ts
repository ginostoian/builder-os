"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { planCreateInput, planDetailsInput, planDoc, planSaveInput } from "@/core/floorplan/plan";
import { can } from "@/core/roles";
import { id, planToQuoteInput } from "@/core/schemas";
import { clientOptions } from "@/db/clients";
import { FloorPlanError, copyFloorPlan, createFloorPlan, deleteFloorPlan, draftQuotesFor, getFloorPlan, saveFloorPlan, sendPlanToQuote, updateFloorPlanDetails, type FloorPlanErrorReason } from "@/db/floorplans";
import { QuoteError, libraryForQuotes } from "@/db/quotes";
import { planBlock } from "@/server/plan";
import { QUOTE_MESSAGES } from "@/server/quote-messages";

export type FloorPlanResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; conflict?: boolean };

const MESSAGES: Record<FloorPlanErrorReason, string> = {
  not_found: "This plan was deleted somewhere else.",
  conflict: "Someone else has saved this plan since you opened it.",
  too_many: "You've reached the most floor plans a company can have. Delete some you don't need.",
  bad_link: "That project or client isn't there any more. Choose another.",
};

async function change<T extends object>(fn: (s: Session) => Promise<T>, refresh = true, support?: string): Promise<FloorPlanResult<T>> {
  const session = await getActionSession(support);
  if (!can(session.role, "projects.edit")) return { ok: false, message: "Your role can't change floor plans." };
  const blocked = await planBlock("floor_plans");
  if (blocked) return { ok: false, message: blocked };
  try {
    const result = await fn(session);
    if (refresh) revalidatePath("/app/floor-plans", "layout");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof FloorPlanError) return { ok: false, message: MESSAGES[error.reason], conflict: error.reason === "conflict" };
    throw error;
  }
}
const invalid = (error: z.ZodError) => ({ ok: false as const, message: error.issues[0]?.path[0] === "name" ? "Give the plan a name." : "Something on the plan isn't valid. Undo the last change and try again." });

export async function createFloorPlanAction(input: unknown): Promise<FloorPlanResult<{ id: string }>> {
  const p = planCreateInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => createFloorPlan(tx, s.orgId, p.data, s.memberId)) }), true, "Drew or changed a floor plan");
}

/** Autosave. Doesn't refresh the page: the editor already shows the latest. */
export async function saveFloorPlanAction(input: unknown): Promise<FloorPlanResult<{ revision: number }>> {
  const p = planSaveInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ revision: await withSession(s, (tx) => saveFloorPlan(tx, s.orgId, p.data)) }), false, "Drew or changed a floor plan");
}

const copyInput = z.object({ planId: id, name: planDetailsInput.shape.name, doc: planDoc, isTemplate: z.boolean() });
export async function copyFloorPlanAction(input: unknown): Promise<FloorPlanResult<{ id: string }>> {
  const p = copyInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => copyFloorPlan(tx, s.orgId, p.data, s.memberId)) }), false, "Drew or changed a floor plan");
}

export async function updateFloorPlanAction(planId: string, input: unknown): Promise<FloorPlanResult> {
  const p = planDetailsInput.safeParse(input);
  if (!id.safeParse(planId).success) return { ok: false, message: MESSAGES.not_found };
  if (!p.success) return invalid(p.error);
  return change(async (s) => (await withSession(s, (tx) => updateFloorPlanDetails(tx, s.orgId, planId, p.data)), {}), true, "Drew or changed a floor plan");
}

export async function deleteFloorPlanAction(planId: string): Promise<FloorPlanResult> {
  if (!id.safeParse(planId).success) return { ok: false, message: MESSAGES.not_found };
  return change(async (s) => (await withSession(s, (tx) => deleteFloorPlan(tx, s.orgId, planId)), {}));
}

// ── Quotes ───────────────────────────────────────────────────────────────────

const optionsFor = (s: Session, planId: string) =>
  withSession(s, async (tx) => {
    const plan = await getFloorPlan(tx, s.orgId, planId);
    if (!plan) throw new FloorPlanError("not_found");
    return {
      drafts: await draftQuotesFor(tx, s.orgId, plan.clientId),
      clients: (await clientOptions(tx, s.orgId, plan.clientId ?? undefined)).map(({ id, name }) => ({ id, name })),
      library: await libraryForQuotes(tx, s.orgId),
    };
  });
export type PlanQuoteOptions = Awaited<ReturnType<typeof optionsFor>>;

const NO_QUOTES = "Your role can't change quotes.";

/** The quotes, clients and library to choose from when adding a plan to a quote. */
export async function planQuoteOptionsAction(planId: string): Promise<FloorPlanResult<{ options: PlanQuoteOptions }>> {
  if (!id.safeParse(planId).success) return { ok: false, message: MESSAGES.not_found };
  if (!can((await getActionSession("read")).role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  return change(async (s) => ({ options: await optionsFor(s, planId) }), false, "read");
}

/** Put a plan on a new or draft quote, with its rooms as lines. */
export async function planToQuoteAction(input: unknown): Promise<FloorPlanResult<{ quoteId: string }>> {
  if (!can((await getActionSession("read")).role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  const p = planToQuoteInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Check the title and the names of the work, then try again." };
  try {
    const result = await change(async (s) => ({ quoteId: await withSession(s, (tx) => sendPlanToQuote(tx, s.orgId, p.data)) }), true, "Put a floor plan on a draft quote");
    if (result.ok) revalidatePath("/app/quotes", "layout");
    return result;
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: QUOTE_MESSAGES[error.reason] };
    throw error;
  }
}

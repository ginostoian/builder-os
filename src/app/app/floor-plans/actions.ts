"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, withSession, type Session } from "@/auth/session";
import { planCreateInput, planDetailsInput, planDoc, planSaveInput } from "@/core/floorplan/plan";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { FloorPlanError, copyFloorPlan, createFloorPlan, deleteFloorPlan, saveFloorPlan, updateFloorPlanDetails, type FloorPlanErrorReason } from "@/db/floorplans";
import { planBlock } from "@/server/plan";

export type FloorPlanResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; conflict?: boolean };

const MESSAGES: Record<FloorPlanErrorReason, string> = {
  not_found: "This plan was deleted somewhere else.",
  conflict: "Someone else has saved this plan since you opened it.",
  too_many: "You've reached the most floor plans a company can have. Delete some you don't need.",
  bad_link: "That project or client isn't there any more. Choose another.",
};

async function change<T extends object>(fn: (s: Session) => Promise<T>, refresh = true): Promise<FloorPlanResult<T>> {
  const session = await getSession();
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
  return change(async (s) => ({ id: await withSession(s, (tx) => createFloorPlan(tx, s.orgId, p.data, s.memberId)) }));
}

/** Autosave. Doesn't refresh the page: the editor already shows the latest. */
export async function saveFloorPlanAction(input: unknown): Promise<FloorPlanResult<{ revision: number }>> {
  const p = planSaveInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ revision: await withSession(s, (tx) => saveFloorPlan(tx, s.orgId, p.data)) }), false);
}

const copyInput = z.object({ planId: id, name: planDetailsInput.shape.name, doc: planDoc, isTemplate: z.boolean() });
export async function copyFloorPlanAction(input: unknown): Promise<FloorPlanResult<{ id: string }>> {
  const p = copyInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => copyFloorPlan(tx, s.orgId, p.data, s.memberId)) }), false);
}

export async function updateFloorPlanAction(planId: string, input: unknown): Promise<FloorPlanResult> {
  const p = planDetailsInput.safeParse(input);
  if (!id.safeParse(planId).success) return { ok: false, message: MESSAGES.not_found };
  if (!p.success) return invalid(p.error);
  return change(async (s) => (await withSession(s, (tx) => updateFloorPlanDetails(tx, s.orgId, planId, p.data)), {}));
}

export async function deleteFloorPlanAction(planId: string): Promise<FloorPlanResult> {
  if (!id.safeParse(planId).success) return { ok: false, message: MESSAGES.not_found };
  return change(async (s) => (await withSession(s, (tx) => deleteFloorPlan(tx, s.orgId, planId)), {}));
}

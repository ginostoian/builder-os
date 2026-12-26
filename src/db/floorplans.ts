/** Floor plans: the company's drawings and its own templates. */
import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { emptyPlan, migratePlan, type PlanDetails, type PlanDoc } from "@/core/floorplan/plan";
import { starter } from "@/core/floorplan/templates";
import type { Tx } from "./index";
import { clients, floorPlans, projects } from "./schema";

export type FloorPlanErrorReason = "not_found" | "conflict" | "too_many" | "bad_link";
export class FloorPlanError extends Error {
  constructor(readonly reason: FloorPlanErrorReason) {
    super(reason);
  }
}

const MAX_PLANS = 2_000;
export const PLANS_PER_PAGE = 24;

/** A plan's project and client. The project's client wins, so the two never disagree. */
async function links(tx: Tx, orgId: string, d: Pick<PlanDetails, "projectId" | "clientId">) {
  if (d.projectId) {
    const [p] = await tx.select({ clientId: projects.clientId }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.id, d.projectId)));
    if (!p) throw new FloorPlanError("bad_link");
    return { projectId: d.projectId, clientId: p.clientId };
  }
  if (d.clientId) {
    const [c] = await tx.select({ id: clients.id }).from(clients).where(and(eq(clients.orgId, orgId), eq(clients.id, d.clientId)));
    if (!c) throw new FloorPlanError("bad_link");
  }
  return { projectId: null, clientId: d.clientId };
}

async function insertPlan(tx: Tx, orgId: string, row: PlanDetails & { content: PlanDoc; isTemplate?: boolean }, memberId: string) {
  const [{ n }] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(floorPlans).where(eq(floorPlans.orgId, orgId));
  if (n >= MAX_PLANS) throw new FloorPlanError("too_many");
  const link = await links(tx, orgId, row);
  const [made] = await tx
    .insert(floorPlans)
    .values({ orgId, name: row.name, ...link, content: row.content, isTemplate: row.isTemplate ?? false, createdByMemberId: memberId })
    .returning({ id: floorPlans.id });
  return made.id;
}

/** `from`: blank, `starter:{id}` or `plan:{uuid}` (a template or any other plan, copied). */
export async function createFloorPlan(tx: Tx, orgId: string, input: PlanDetails & { from: string }, memberId: string): Promise<string> {
  const [kind, id] = input.from.split(":");
  let content = emptyPlan();
  if (kind === "starter") {
    const s = starter(id);
    if (!s) throw new FloorPlanError("not_found");
    content = s.build();
  } else if (kind === "plan") {
    const source = await getFloorPlan(tx, orgId, id);
    if (!source) throw new FloorPlanError("not_found");
    content = source.content;
  }
  return insertPlan(tx, orgId, { ...input, content }, memberId);
}

/** Keep what's on screen as a separate plan, or as one of the company's templates. */
export async function copyFloorPlan(tx: Tx, orgId: string, input: { planId: string; name: string; doc: PlanDoc; isTemplate: boolean }, memberId: string): Promise<string> {
  const source = await getFloorPlan(tx, orgId, input.planId);
  if (!source) throw new FloorPlanError("not_found");
  // A template isn't about one client's job.
  const link = input.isTemplate ? { projectId: null, clientId: null } : { projectId: source.projectId, clientId: source.clientId };
  return insertPlan(tx, orgId, { name: input.name, ...link, content: input.doc, isTemplate: input.isTemplate }, memberId);
}

/** Saves only if nobody has saved since `revision` was loaded. Returns the new revision. */
export async function saveFloorPlan(tx: Tx, orgId: string, input: { planId: string; revision: number; doc: PlanDoc }): Promise<number> {
  const [row] = await tx
    .update(floorPlans)
    .set({ content: input.doc, revision: sql`${floorPlans.revision} + 1` })
    .where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, input.planId), eq(floorPlans.revision, input.revision)))
    .returning({ revision: floorPlans.revision });
  if (row) return row.revision;
  const [there] = await tx.select({ id: floorPlans.id }).from(floorPlans).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, input.planId)));
  throw new FloorPlanError(there ? "conflict" : "not_found");
}

export async function updateFloorPlanDetails(tx: Tx, orgId: string, planId: string, details: PlanDetails): Promise<void> {
  const link = await links(tx, orgId, details);
  const rows = await tx.update(floorPlans).set({ name: details.name, ...link }).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, planId))).returning({ id: floorPlans.id });
  if (!rows.length) throw new FloorPlanError("not_found");
}

export async function deleteFloorPlan(tx: Tx, orgId: string, planId: string): Promise<void> {
  const rows = await tx.delete(floorPlans).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, planId))).returning({ id: floorPlans.id });
  if (!rows.length) throw new FloorPlanError("not_found");
}

const summary = {
  id: floorPlans.id,
  name: floorPlans.name,
  content: floorPlans.content,
  isTemplate: floorPlans.isTemplate,
  updatedAt: floorPlans.updatedAt,
  projectId: floorPlans.projectId,
  projectName: projects.name,
  clientId: floorPlans.clientId,
  clientName: clients.name,
};
const withLinks = (tx: Tx) =>
  tx
    .select({ ...summary, revision: floorPlans.revision })
    .from(floorPlans)
    .leftJoin(projects, and(eq(projects.orgId, floorPlans.orgId), eq(projects.id, floorPlans.projectId)))
    .leftJoin(clients, and(eq(clients.orgId, floorPlans.orgId), eq(clients.id, floorPlans.clientId)));

const open = <T extends { content: PlanDoc }>(row: T): T => ({ ...row, content: migratePlan(row.content) });

export async function getFloorPlan(tx: Tx, orgId: string, planId: string) {
  const [row] = await withLinks(tx).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, planId)));
  return row ? open(row) : null;
}

/** Newest first. Search looks at the plan, project and client names. */
export async function listFloorPlans(tx: Tx, orgId: string, o: { search?: string; projectId?: string; page?: number } = {}) {
  const like = o.search ? `%${o.search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const rows = await withLinks(tx)
    .where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.isTemplate, false), o.projectId ? eq(floorPlans.projectId, o.projectId) : undefined, like ? or(ilike(floorPlans.name, like), ilike(projects.name, like), ilike(clients.name, like)) : undefined))
    .orderBy(desc(floorPlans.updatedAt), desc(floorPlans.id))
    .limit(PLANS_PER_PAGE + 1)
    .offset(((o.page ?? 1) - 1) * PLANS_PER_PAGE);
  return { plans: rows.slice(0, PLANS_PER_PAGE).map(open), hasMore: rows.length > PLANS_PER_PAGE };
}

export async function floorPlanTemplates(tx: Tx, orgId: string) {
  const rows = await withLinks(tx).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.isTemplate, true))).orderBy(desc(floorPlans.updatedAt)).limit(60);
  return rows.map(open);
}

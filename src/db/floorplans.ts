/** Floor plans: the company's drawings and its own templates. */
import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { emptyPlan, migratePlan, type PlanDetails, type PlanDoc } from "@/core/floorplan/plan";
import { starter } from "@/core/floorplan/templates";
import { MAX_PLANS_PER_QUOTE } from "@/core/limits";
import type { PlanToQuoteInput, QuoteOp } from "@/core/schemas";
import type { Tx } from "./index";
import { QuoteError, attachedFloorPlans, createQuote, getQuote, saveQuote } from "./quotes";
import { clients, floorPlanKitchens, floorPlans, projects, quoteFloorPlans, quotes, services } from "./schema";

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
  const made = await insertPlan(tx, orgId, { ...input, content }, memberId);
  if (kind === "plan" && content.kitchen) await copyKitchenPrices(tx, orgId, id, made);
  return made;
}

/** A copied kitchen keeps its prices. Its client link stays with the original. */
async function copyKitchenPrices(tx: Tx, orgId: string, from: string, to: string) {
  const [k] = await tx.select({ prices: floorPlanKitchens.prices, markupBps: floorPlanKitchens.markupBps }).from(floorPlanKitchens).where(and(eq(floorPlanKitchens.orgId, orgId), eq(floorPlanKitchens.floorPlanId, from)));
  if (k) await tx.insert(floorPlanKitchens).values({ orgId, floorPlanId: to, ...k }).onConflictDoNothing();
}

/** Keep what's on screen as a separate plan, or as one of the company's templates. */
export async function copyFloorPlan(tx: Tx, orgId: string, input: { planId: string; name: string; doc: PlanDoc; isTemplate: boolean }, memberId: string): Promise<string> {
  const source = await getFloorPlan(tx, orgId, input.planId);
  if (!source) throw new FloorPlanError("not_found");
  // A template isn't about one client's job.
  const link = input.isTemplate ? { projectId: null, clientId: null } : { projectId: source.projectId, clientId: source.clientId };
  const made = await insertPlan(tx, orgId, { name: input.name, ...link, content: input.doc, isTemplate: input.isTemplate }, memberId);
  if (input.doc.kitchen) await copyKitchenPrices(tx, orgId, input.planId, made);
  return made;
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
export async function listFloorPlans(tx: Tx, orgId: string, o: { search?: string; projectId?: string; clientId?: string; page?: number } = {}) {
  const like = o.search ? `%${o.search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const rows = await withLinks(tx)
    .where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.isTemplate, false), o.projectId ? eq(floorPlans.projectId, o.projectId) : undefined, o.clientId ? eq(floorPlans.clientId, o.clientId) : undefined, like ? or(ilike(floorPlans.name, like), ilike(projects.name, like), ilike(clients.name, like)) : undefined))
    .orderBy(desc(floorPlans.updatedAt), desc(floorPlans.id))
    .limit(PLANS_PER_PAGE + 1)
    .offset(((o.page ?? 1) - 1) * PLANS_PER_PAGE);
  return { plans: rows.slice(0, PLANS_PER_PAGE).map(open), hasMore: rows.length > PLANS_PER_PAGE };
}

export async function floorPlanTemplates(tx: Tx, orgId: string) {
  const rows = await withLinks(tx).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.isTemplate, true))).orderBy(desc(floorPlans.updatedAt)).limit(60);
  return rows.map(open);
}

// ── Quotes ───────────────────────────────────────────────────────────────────

/** Plans that can go on a quote for this client: theirs first, then ones that aren't anybody's yet. */
export async function plansForClient(tx: Tx, orgId: string, clientId: string) {
  const rows = await withLinks(tx)
    .where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.isTemplate, false), or(eq(floorPlans.clientId, clientId), isNull(floorPlans.clientId))))
    .orderBy(sql`${floorPlans.clientId} is null`, desc(floorPlans.updatedAt))
    .limit(60);
  return rows.map(open);
}

/** Drafts a plan could be sent into: its client's, or anyone's if it doesn't have a client. */
export async function draftQuotesFor(tx: Tx, orgId: string, clientId: string | null) {
  return tx
    .select({ id: quotes.id, number: quotes.number, title: quotes.title, clientName: clients.name })
    .from(quotes)
    .innerJoin(clients, and(eq(clients.orgId, quotes.orgId), eq(clients.id, quotes.clientId)))
    .where(and(eq(quotes.orgId, orgId), eq(quotes.status, "draft"), clientId ? eq(quotes.clientId, clientId) : undefined))
    .orderBy(desc(quotes.updatedAt))
    .limit(100);
}

/** The quotes a plan is attached to, newest first. */
export async function quotesWithPlan(tx: Tx, orgId: string, planId: string) {
  return tx
    .select({ id: quotes.id, number: quotes.number, title: quotes.title, status: quotes.status })
    .from(quoteFloorPlans)
    .innerJoin(quotes, and(eq(quotes.orgId, quoteFloorPlans.orgId), eq(quotes.id, quoteFloorPlans.quoteId)))
    .where(and(eq(quoteFloorPlans.orgId, orgId), eq(quoteFloorPlans.floorPlanId, planId)))
    .orderBy(desc(quotes.number))
    .limit(20);
}

type PlanSection = PlanToQuoteInput["sections"][number];
type PricedLine = PlanSection["lines"][number] & { ratePence: number; markupBps: number };
/** Lines already priced on the server, such as a kitchen's. */
export type PricedPlanToQuote = Omit<PlanToQuoteInput, "sections"> & { sections: { name: string; lines: PricedLine[] }[] };

/**
 * Put a plan's rooms on a quote as sections and lines, attach the plan, or both. Lines matched to a library
 * service take its rate, markup and note; the rest go in at £0 for someone to price. Returns the quote's id.
 */
export async function sendPlanToQuote(tx: Tx, orgId: string, input: PlanToQuoteInput | PricedPlanToQuote): Promise<string> {
  const [plan] = await tx.select({ clientId: floorPlans.clientId }).from(floorPlans).where(and(eq(floorPlans.orgId, orgId), eq(floorPlans.id, input.planId)));
  if (!plan) throw new FloorPlanError("not_found");
  const isNew = !("quoteId" in input.target);
  const quoteId = "quoteId" in input.target ? input.target.quoteId : await createQuote(tx, orgId, input.target);
  const loaded = await getQuote(tx, orgId, quoteId);
  if (!loaded) throw new QuoteError("not_found");
  if (plan.clientId && plan.clientId !== loaded.quote.clientId) throw new QuoteError("floor_plan_client");

  const ids = [...new Set(input.sections.flatMap((s) => s.lines.flatMap((l) => l.serviceId ?? [])))];
  const library = ids.length
    ? await tx
        .select({ id: services.id, description: services.description, ratePence: services.ratePence, markupBps: services.defaultMarkupBps })
        .from(services)
        .where(and(eq(services.orgId, orgId), inArray(services.id, ids), ne(services.kind, "bundle"), isNull(services.archivedAt)))
    : [];
  if (library.length !== ids.length) throw new QuoteError("unknown_service");
  const byId = new Map(library.map((s) => [s.id, s]));

  const ops: QuoteOp[] = [];
  input.sections.forEach((s, i) => {
    const sectionId = randomUUID();
    ops.push({ op: "addSection", sectionId, name: s.name, position: loaded.sections.length + i });
    s.lines.forEach((l, position) => {
      const service = l.serviceId ? byId.get(l.serviceId) : undefined;
      const priced = "ratePence" in l ? (l as PricedLine) : undefined;
      ops.push({
        op: "addLine",
        sectionId,
        lineId: randomUUID(),
        position,
        line: { ...l, ratePence: priced?.ratePence ?? service?.ratePence ?? 0, markupBps: priced?.markupBps ?? service?.markupBps ?? loaded.quote.markupBps, note: service?.description ?? undefined, noteVisible: Boolean(service?.description), kind: "normal" },
      });
    });
  });
  // A new quote starts with an empty section, which isn't needed once the rooms are in.
  if (isNew && input.sections.length > 0) ops.push(...loaded.sections.map((s): QuoteOp => ({ op: "removeSection", sectionId: s.id })));

  const attached = (await attachedFloorPlans(tx, orgId, quoteId)).map((p) => p.id);
  const floorPlanIds = input.attach && !attached.includes(input.planId) ? [...attached, input.planId] : undefined;
  if (floorPlanIds && floorPlanIds.length > MAX_PLANS_PER_QUOTE) throw new QuoteError("too_many_floor_plans");
  await saveQuote(tx, orgId, { quoteId, baseVersion: loaded.quote.version, ops, floorPlanIds });
  return quoteId;
}

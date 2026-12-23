/** Snags (the list of small things to put right) and the client's sign-off of the finished job. */
import "server-only";
import { and, asc, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { MAX_CLIENT_SNAGS_PER_HOUR, MAX_SNAGS_PER_PROJECT, MAX_SNAG_PHOTOS, type HandoverSnapshot, type SnagInput, type SnagPhoto, type SnagStatus } from "@/core/handover";
import { canonicalJson } from "@/core/quote-snapshot";
import type { Tx } from "./index";
import { membersWithRoles } from "./notifications";
import { clients, members, organizations, projectHandovers, projectSnags, projects, workers } from "./schema";
import { sha256 } from "./sending";

export type HandoverErrorReason = "not_found" | "unknown_worker" | "too_many" | "too_many_photos" | "already_asked" | "signed" | "changed";

export class HandoverError extends Error {
  constructor(readonly reason: HandoverErrorReason) {
    super(reason);
  }
}

// ── Snags ────────────────────────────────────────────────────────────────────

export async function listSnags(tx: Tx, orgId: string, projectId: string) {
  return tx
    .select({
      id: projectSnags.id,
      title: projectSnags.title,
      location: projectSnags.location,
      status: projectSnags.status,
      photos: projectSnags.photos,
      raisedBy: projectSnags.raisedBy,
      workerId: projectSnags.workerId,
      workerName: workers.name,
      fixedAt: projectSnags.fixedAt,
      createdAt: projectSnags.createdAt,
    })
    .from(projectSnags)
    .leftJoin(workers, and(eq(workers.orgId, projectSnags.orgId), eq(workers.id, projectSnags.workerId)))
    .where(and(eq(projectSnags.orgId, orgId), eq(projectSnags.projectId, projectId)))
    .orderBy(asc(projectSnags.status), asc(projectSnags.createdAt), asc(projectSnags.id));
}

async function assertRoom(tx: Tx, orgId: string, projectId: string) {
  const [p] = await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  if (!p) throw new HandoverError("not_found");
  const [{ n }] = await tx.select({ n: count() }).from(projectSnags).where(and(eq(projectSnags.orgId, orgId), eq(projectSnags.projectId, projectId)));
  if (n >= MAX_SNAGS_PER_PROJECT) throw new HandoverError("too_many");
}

async function assertWorker(tx: Tx, orgId: string, workerId: string | null | undefined) {
  if (!workerId) return;
  const [w] = await tx.select({ id: workers.id }).from(workers).where(and(eq(workers.orgId, orgId), eq(workers.id, workerId), isNull(workers.archivedAt)));
  if (!w) throw new HandoverError("unknown_worker");
}

export async function addSnag(tx: Tx, orgId: string, input: SnagInput, memberId: string): Promise<string> {
  await assertRoom(tx, orgId, input.projectId);
  await assertWorker(tx, orgId, input.workerId);
  const [row] = await tx
    .insert(projectSnags)
    .values({ orgId, projectId: input.projectId, title: input.title, location: input.location ?? null, workerId: input.workerId ?? null, raisedByMemberId: memberId })
    .returning({ id: projectSnags.id });
  return row.id;
}

const one = (orgId: string, projectId: string, snagId: string) => and(eq(projectSnags.orgId, orgId), eq(projectSnags.projectId, projectId), eq(projectSnags.id, snagId));

export async function setSnagStatus(tx: Tx, orgId: string, projectId: string, snagId: string, status: SnagStatus, memberId: string) {
  const rows = await tx
    .update(projectSnags)
    .set(status === "fixed" ? { status, fixedAt: sql`coalesce(${projectSnags.fixedAt}, now())`, fixedByMemberId: memberId } : { status, fixedAt: null, fixedByMemberId: null })
    .where(one(orgId, projectId, snagId))
    .returning({ id: projectSnags.id });
  if (rows.length === 0) throw new HandoverError("not_found");
}

export async function assignSnag(tx: Tx, orgId: string, projectId: string, snagId: string, workerId: string | null) {
  await assertWorker(tx, orgId, workerId);
  const rows = await tx.update(projectSnags).set({ workerId }).where(one(orgId, projectId, snagId)).returning({ id: projectSnags.id });
  if (rows.length === 0) throw new HandoverError("not_found");
}

export async function addSnagPhoto(tx: Tx, orgId: string, projectId: string, snagId: string, photo: SnagPhoto) {
  const rows = await tx
    .update(projectSnags)
    .set({ photos: sql`${projectSnags.photos} || ${JSON.stringify([photo])}::jsonb` })
    .where(and(one(orgId, projectId, snagId), sql`jsonb_array_length(${projectSnags.photos}) < ${MAX_SNAG_PHOTOS}`))
    .returning({ id: projectSnags.id });
  if (rows.length) return;
  const [found] = await tx.select({ id: projectSnags.id }).from(projectSnags).where(one(orgId, projectId, snagId));
  throw new HandoverError(found ? "too_many_photos" : "not_found");
}

/** Delete a snag. Returns its photos' storage keys, to delete too. */
export async function deleteSnag(tx: Tx, orgId: string, projectId: string, snagId: string): Promise<string[]> {
  const rows = await tx.delete(projectSnags).where(one(orgId, projectId, snagId)).returning({ photos: projectSnags.photos });
  if (rows.length === 0) throw new HandoverError("not_found");
  return rows[0].photos.map((p) => p.key);
}

// ── Asking for sign-off ──────────────────────────────────────────────────────

const live = (orgId: string) => and(eq(projectHandovers.orgId, orgId), isNull(projectHandovers.withdrawnAt));

/** The project's live request or signature, if there is one. */
export async function projectHandover(tx: Tx, orgId: string, projectId: string) {
  const [h] = await tx
    .select({
      id: projectHandovers.id,
      note: projectHandovers.note,
      requestedAt: projectHandovers.createdAt,
      requestedByName: members.name,
      signedAt: projectHandovers.signedAt,
      fullName: projectHandovers.fullName,
      signature: projectHandovers.signature,
      snapshot: projectHandovers.snapshot,
      contentHash: projectHandovers.contentHash,
    })
    .from(projectHandovers)
    .leftJoin(members, and(eq(members.orgId, projectHandovers.orgId), eq(members.id, projectHandovers.requestedByMemberId)))
    .where(and(live(orgId), eq(projectHandovers.projectId, projectId)));
  return h ?? null;
}

export async function requestHandover(tx: Tx, orgId: string, projectId: string, note: string | undefined, memberId: string) {
  const [p] = await tx.select({ clientId: projects.clientId }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  if (!p) throw new HandoverError("not_found");
  const rows = await tx.insert(projectHandovers).values({ orgId, projectId, clientId: p.clientId, note: note ?? null, requestedByMemberId: memberId }).onConflictDoNothing().returning({ id: projectHandovers.id });
  if (rows.length === 0) throw new HandoverError("already_asked");
  return { id: rows[0].id, clientId: p.clientId };
}

/** Take back a request the client hasn't signed yet. */
export async function withdrawHandover(tx: Tx, orgId: string, projectId: string) {
  const rows = await tx
    .update(projectHandovers)
    .set({ withdrawnAt: new Date() })
    .where(and(live(orgId), eq(projectHandovers.projectId, projectId), isNull(projectHandovers.signedAt)))
    .returning({ id: projectHandovers.id });
  if (rows.length === 0) throw new HandoverError((await projectHandover(tx, orgId, projectId)) ? "signed" : "not_found");
}

// ── The client's side ────────────────────────────────────────────────────────

/** The client's sign-off requests and signatures, newest first. */
export async function portalHandovers(tx: Tx, orgId: string, clientId: string) {
  return tx
    .select({ id: projectHandovers.id, projectName: projects.name, signedAt: projectHandovers.signedAt })
    .from(projectHandovers)
    .innerJoin(projects, and(eq(projects.orgId, projectHandovers.orgId), eq(projects.id, projectHandovers.projectId)))
    .where(and(live(orgId), eq(projectHandovers.clientId, clientId)))
    .orderBy(desc(projectHandovers.createdAt));
}

/** One sign-off page: the job and its snags now, or exactly what was signed. */
export async function portalHandover(tx: Tx, orgId: string, clientId: string, handoverId: string) {
  const [h] = await tx
    .select({
      id: projectHandovers.id,
      projectId: projectHandovers.projectId,
      note: projectHandovers.note,
      signedAt: projectHandovers.signedAt,
      fullName: projectHandovers.fullName,
      signature: projectHandovers.signature,
      snapshot: projectHandovers.snapshot,
      contentHash: projectHandovers.contentHash,
      projectName: projects.name,
      siteAddress: projects.siteAddress,
      clientName: clients.name,
    })
    .from(projectHandovers)
    .innerJoin(projects, and(eq(projects.orgId, projectHandovers.orgId), eq(projects.id, projectHandovers.projectId)))
    .innerJoin(clients, and(eq(clients.orgId, projectHandovers.orgId), eq(clients.id, projectHandovers.clientId)))
    .where(and(live(orgId), eq(projectHandovers.clientId, clientId), eq(projectHandovers.id, handoverId)));
  if (!h) return undefined;
  const snags = await listSnags(tx, orgId, h.projectId);
  const [org] = await tx.select({ name: organizations.name, tradingName: organizations.tradingName }).from(organizations).where(eq(organizations.id, orgId));
  const now: HandoverSnapshot = {
    v: 1,
    company: org.tradingName ?? org.name,
    client: h.clientName,
    project: { name: h.projectName, siteAddress: h.siteAddress },
    outstanding: snags.filter((s) => s.status === "open").map((s) => ({ title: s.title, location: s.location })),
    note: h.note,
  };
  const snapshot = h.snapshot ?? now;
  return { ...h, snapshot, contentHash: h.contentHash ?? sha256(canonicalJson(now)), snags };
}

/** The client adds something that isn't right. Only while they're being asked to sign. */
export async function addClientSnag(tx: Tx, orgId: string, clientId: string, handoverId: string, input: { title: string; location?: string }) {
  const h = await portalHandover(tx, orgId, clientId, handoverId);
  if (!h) throw new HandoverError("not_found");
  if (h.signedAt) throw new HandoverError("signed");
  await assertRoom(tx, orgId, h.projectId);
  const [{ n }] = await tx
    .select({ n: count() })
    .from(projectSnags)
    .where(and(eq(projectSnags.orgId, orgId), eq(projectSnags.projectId, h.projectId), eq(projectSnags.raisedBy, "client"), gt(projectSnags.createdAt, new Date(Date.now() - 3_600_000))));
  if (n >= MAX_CLIENT_SNAGS_PER_HOUR) throw new HandoverError("too_many");
  await tx.insert(projectSnags).values({ orgId, projectId: h.projectId, title: input.title, location: input.location ?? null, raisedBy: "client" });
  return { projectId: h.projectId, projectName: h.projectName, clientName: h.clientName };
}

/**
 * The client signs off the job. Refused if the snag list changed since they opened the page, so nobody
 * signs something they haven't seen. With nothing outstanding the project is complete; otherwise it stays
 * in snagging until the list is done.
 */
export async function signHandover(
  tx: Tx,
  orgId: string,
  clientId: string,
  handoverId: string,
  input: { fullName: string; signature: string; contentHash: string },
  evidence: { ip: string | null; userAgent: string | null },
) {
  // Hold the row, so two signatures (or a withdrawal) can't cross.
  await tx.execute(sql`select 1 from project_handovers where org_id = ${orgId} and id = ${handoverId} for update`);
  const h = await portalHandover(tx, orgId, clientId, handoverId);
  if (!h) throw new HandoverError("not_found");
  if (h.signedAt) throw new HandoverError("signed");
  if (h.contentHash !== input.contentHash) throw new HandoverError("changed");
  await tx
    .update(projectHandovers)
    .set({ snapshot: h.snapshot, contentHash: h.contentHash, fullName: input.fullName, signature: input.signature, signedAt: new Date(), ip: evidence.ip?.slice(0, 64) ?? null, userAgent: evidence.userAgent?.slice(0, 500) ?? null })
    .where(and(live(orgId), eq(projectHandovers.id, handoverId), isNull(projectHandovers.signedAt)));
  const outstanding = h.snapshot.outstanding.length;
  await tx
    .update(projects)
    .set(outstanding === 0 ? { status: "complete", completedAt: sql`coalesce(${projects.completedAt}, now())` } : { status: "snagging", completedAt: null })
    .where(and(eq(projects.orgId, orgId), eq(projects.id, h.projectId)));
  return { projectId: h.projectId, projectName: h.projectName, clientName: h.clientName, outstanding };
}

/** Who hears about sign-offs and the client's snags: whoever runs the job, plus the admins and office. */
export async function handoverAudience(tx: Tx, orgId: string, projectId: string): Promise<string[]> {
  const [p] = await tx.select({ manager: projects.managerMemberId }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  const office = await membersWithRoles(tx, orgId, ["admin", "office"]);
  return [...new Set([...(p?.manager ? [p.manager] : []), ...office])];
}

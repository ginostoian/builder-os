/** Takeoffs: measuring from drawings, the drawings themselves, saved sets of work, and sending it all to quotes. */
import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { MAX_DRAWINGS, emptyTakeoff, migrateTakeoff, type TakeoffDetails, type TakeoffDoc, type WorkLine, type WorkSetInput } from "@/core/takeoff/doc";
import type { MarkupPage, SentLine, TakeoffToQuoteInput } from "@/core/takeoff/quote";
import type { QuoteOp } from "@/core/schemas";
import type { Tx } from "./index";
import { QuoteError, createQuote, getQuote, saveQuote } from "./quotes";
import { clients, projects, quoteTakeoffs, quoteVersions, quotes, services, takeoffFiles, takeoffSets, takeoffs } from "./schema";

export type TakeoffErrorReason = "not_found" | "conflict" | "too_many" | "bad_link" | "too_many_drawings" | "upload" | "too_many_sets" | "bad_page";
export class TakeoffError extends Error {
  constructor(readonly reason: TakeoffErrorReason) {
    super(reason);
  }
}

const MAX_TAKEOFFS = 2_000;
const MAX_SETS = 200;
export const TAKEOFFS_PER_PAGE = 30;

const mine = (orgId: string, id: string) => and(eq(takeoffs.orgId, orgId), eq(takeoffs.id, id));

/** The project's client wins, so the two never disagree. */
async function links(tx: Tx, orgId: string, d: Pick<TakeoffDetails, "projectId" | "clientId">) {
  if (d.projectId) {
    const [p] = await tx
      .select({ clientId: projects.clientId })
      .from(projects)
      .where(and(eq(projects.orgId, orgId), eq(projects.id, d.projectId)));
    if (!p) throw new TakeoffError("bad_link");
    return { projectId: d.projectId, clientId: p.clientId };
  }
  if (d.clientId) {
    const [c] = await tx
      .select({ id: clients.id })
      .from(clients)
      .where(and(eq(clients.orgId, orgId), eq(clients.id, d.clientId)));
    if (!c) throw new TakeoffError("bad_link");
  }
  return { projectId: null, clientId: d.clientId };
}

export async function createTakeoff(tx: Tx, orgId: string, input: TakeoffDetails, memberId: string, content: TakeoffDoc = emptyTakeoff()): Promise<string> {
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(takeoffs)
    .where(eq(takeoffs.orgId, orgId));
  if (n >= MAX_TAKEOFFS) throw new TakeoffError("too_many");
  const [made] = await tx
    .insert(takeoffs)
    .values({ orgId, name: input.name, ...(await links(tx, orgId, input)), content, createdByMemberId: memberId })
    .returning({ id: takeoffs.id });
  return made.id;
}

/** A separate takeoff from what's on screen. It shares the stored drawings, which stay until neither needs them. */
export async function copyTakeoff(tx: Tx, orgId: string, input: { takeoffId: string; name: string; doc: TakeoffDoc }, memberId: string): Promise<string> {
  const [source] = await tx.select({ projectId: takeoffs.projectId, clientId: takeoffs.clientId }).from(takeoffs).where(mine(orgId, input.takeoffId));
  if (!source) throw new TakeoffError("not_found");
  const files = await tx
    .select()
    .from(takeoffFiles)
    .where(and(eq(takeoffFiles.orgId, orgId), eq(takeoffFiles.takeoffId, input.takeoffId), eq(takeoffFiles.ready, true)));
  const ids = new Map(files.map((f) => [f.id, randomUUID() as string]));
  const moved = <T extends { fileId: string }>(p: T): T => ({ ...p, fileId: ids.get(p.fileId) ?? p.fileId });
  const doc = { ...input.doc, sheets: input.doc.sheets.map((s) => ({ ...moved(s), prev: s.prev && moved(s.prev) })) };
  const id = await createTakeoff(tx, orgId, { name: input.name, ...source }, memberId, doc);
  if (files.length) await tx.insert(takeoffFiles).values(files.map(({ createdAt: _, ...f }) => ({ ...f, id: ids.get(f.id)!, takeoffId: id })));
  return id;
}

/** Saves only if nobody has saved since `revision` was loaded. Returns the new revision. */
export async function saveTakeoff(tx: Tx, orgId: string, input: { takeoffId: string; revision: number; doc: TakeoffDoc }): Promise<number> {
  const [row] = await tx
    .update(takeoffs)
    .set({ content: input.doc, revision: sql`${takeoffs.revision} + 1` })
    .where(and(mine(orgId, input.takeoffId), eq(takeoffs.revision, input.revision)))
    .returning({ revision: takeoffs.revision });
  if (row) return row.revision;
  const [there] = await tx.select({ id: takeoffs.id }).from(takeoffs).where(mine(orgId, input.takeoffId));
  throw new TakeoffError(there ? "conflict" : "not_found");
}

export async function updateTakeoffDetails(tx: Tx, orgId: string, takeoffId: string, details: TakeoffDetails): Promise<void> {
  const link = await links(tx, orgId, details);
  const rows = await tx
    .update(takeoffs)
    .set({ name: details.name, ...link })
    .where(mine(orgId, takeoffId))
    .returning({ id: takeoffs.id });
  if (!rows.length) throw new TakeoffError("not_found");
}

/** Returns the stored files nothing needs any more, for the caller to delete once this has been saved. */
export async function deleteTakeoff(tx: Tx, orgId: string, takeoffId: string): Promise<string[]> {
  const files = await tx
    .select({ parts: takeoffFiles.parts })
    .from(takeoffFiles)
    .where(and(eq(takeoffFiles.orgId, orgId), eq(takeoffFiles.takeoffId, takeoffId)));
  const attached = await tx
    .select({ pages: quoteTakeoffs.pages })
    .from(quoteTakeoffs)
    .where(and(eq(quoteTakeoffs.orgId, orgId), eq(quoteTakeoffs.takeoffId, takeoffId)));
  const rows = await tx.delete(takeoffs).where(mine(orgId, takeoffId)).returning({ id: takeoffs.id });
  if (!rows.length) throw new TakeoffError("not_found");
  return [
    ...(await unusedParts(
      tx,
      orgId,
      files.flatMap((f) => f.parts),
    )),
    ...(await unusedPages(
      tx,
      orgId,
      attached.flatMap((a) => a.pages),
    )),
  ];
}

const open = <T extends { content: TakeoffDoc }>(row: T): T => ({ ...row, content: migrateTakeoff(row.content) });

export async function getTakeoff(tx: Tx, orgId: string, takeoffId: string) {
  const [row] = await tx
    .select({
      id: takeoffs.id,
      name: takeoffs.name,
      content: takeoffs.content,
      revision: takeoffs.revision,
      updatedAt: takeoffs.updatedAt,
      projectId: takeoffs.projectId,
      projectName: projects.name,
      clientId: takeoffs.clientId,
      clientName: clients.name,
    })
    .from(takeoffs)
    .leftJoin(projects, and(eq(projects.orgId, takeoffs.orgId), eq(projects.id, takeoffs.projectId)))
    .leftJoin(clients, and(eq(clients.orgId, takeoffs.orgId), eq(clients.id, takeoffs.clientId)))
    .where(mine(orgId, takeoffId));
  return row ? open(row) : null;
}

/** Newest first. Search looks at the takeoff, project and client names. The measurements themselves stay in the database. */
export async function listTakeoffs(tx: Tx, orgId: string, o: { search?: string; projectId?: string; clientId?: string; page?: number } = {}) {
  const like = o.search ? `%${o.search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const rows = await tx
    .select({
      id: takeoffs.id,
      name: takeoffs.name,
      updatedAt: takeoffs.updatedAt,
      projectName: projects.name,
      clientName: clients.name,
      drawings: sql<number>`jsonb_array_length(${takeoffs.content} -> 'sheets')`.mapWith(Number),
      items: sql<number>`jsonb_array_length(${takeoffs.content} -> 'items')`.mapWith(Number),
    })
    .from(takeoffs)
    .leftJoin(projects, and(eq(projects.orgId, takeoffs.orgId), eq(projects.id, takeoffs.projectId)))
    .leftJoin(clients, and(eq(clients.orgId, takeoffs.orgId), eq(clients.id, takeoffs.clientId)))
    .where(
      and(
        eq(takeoffs.orgId, orgId),
        o.projectId ? eq(takeoffs.projectId, o.projectId) : undefined,
        o.clientId ? eq(takeoffs.clientId, o.clientId) : undefined,
        like ? or(ilike(takeoffs.name, like), ilike(projects.name, like), ilike(clients.name, like)) : undefined,
      ),
    )
    .orderBy(desc(takeoffs.updatedAt), desc(takeoffs.id))
    .limit(TAKEOFFS_PER_PAGE + 1)
    .offset(((o.page ?? 1) - 1) * TAKEOFFS_PER_PAGE);
  return { takeoffs: rows.slice(0, TAKEOFFS_PER_PAGE), hasMore: rows.length > TAKEOFFS_PER_PAGE };
}
export type TakeoffSummary = Awaited<ReturnType<typeof listTakeoffs>>["takeoffs"][number];

// ── Drawings ─────────────────────────────────────────────────────────────────

/** Of these stored parts, the ones no drawing uses (a copied takeoff shares them). */
async function unusedParts(tx: Tx, orgId: string, keys: string[]): Promise<string[]> {
  if (!keys.length) return [];
  const used = await tx.execute<{ key: string }>(
    sql`select distinct p as key from takeoff_files f, unnest(f.parts) p where f.org_id = ${orgId}::uuid and p in (${sql.join(
      keys.map((k) => sql`${k}`),
      sql`, `,
    )})`,
  );
  const still = new Set(used.map((r) => r.key));
  return keys.filter((k) => !still.has(k));
}

/** Of these marked-up pages, the ones on no quote and in nothing already sent to a client. */
async function unusedPages(tx: Tx, orgId: string, pages: MarkupPage[]): Promise<string[]> {
  const out: string[] = [];
  for (const key of new Set(pages.map((p) => p.key))) {
    const like = `%${key.replace(/[\\%_]/g, "\\$&")}%`;
    const [on] = await tx
      .select({ id: quoteTakeoffs.quoteId })
      .from(quoteTakeoffs)
      .where(and(eq(quoteTakeoffs.orgId, orgId), sql`${quoteTakeoffs.pages}::text like ${like}`))
      .limit(1);
    const [sent] = on
      ? [on]
      : await tx
          .select({ id: quoteVersions.id })
          .from(quoteVersions)
          .where(and(eq(quoteVersions.orgId, orgId), sql`${quoteVersions.snapshot}::text like ${like}`))
          .limit(1);
    if (!on && !sent) out.push(key);
  }
  return out;
}

const DAY = 86_400_000;

/** Begin an upload. Also clears out drawings that never finished, or were taken off the takeoff over a day ago. */
export async function startDrawing(tx: Tx, orgId: string, input: { takeoffId: string; name: string; bytes: number }): Promise<{ fileId: string; stale: string[] }> {
  const [t] = await tx
    .select({ content: sql<string>`${takeoffs.content}::text` })
    .from(takeoffs)
    .where(mine(orgId, input.takeoffId));
  if (!t) throw new TakeoffError("not_found");
  const here = and(eq(takeoffFiles.orgId, orgId), eq(takeoffFiles.takeoffId, input.takeoffId));
  const old = (
    await tx
      .select({ id: takeoffFiles.id, parts: takeoffFiles.parts })
      .from(takeoffFiles)
      .where(and(here, lt(takeoffFiles.createdAt, new Date(Date.now() - DAY))))
  ).filter((f) => !t.content.includes(f.id));
  if (old.length)
    await tx.delete(takeoffFiles).where(
      and(
        here,
        inArray(
          takeoffFiles.id,
          old.map((f) => f.id),
        ),
      ),
    );
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(takeoffFiles)
    .where(here);
  if (n >= MAX_DRAWINGS) throw new TakeoffError("too_many_drawings");
  const [made] = await tx
    .insert(takeoffFiles)
    .values({ orgId, ...input })
    .returning({ id: takeoffFiles.id });
  return {
    fileId: made.id,
    stale: await unusedParts(
      tx,
      orgId,
      old.flatMap((f) => f.parts),
    ),
  };
}

const file = (orgId: string, id: string) => and(eq(takeoffFiles.orgId, orgId), eq(takeoffFiles.id, id));

export async function getDrawing(tx: Tx, orgId: string, fileId: string) {
  const [f] = await tx.select().from(takeoffFiles).where(file(orgId, fileId));
  return f ?? null;
}

/** Record part number `index` (from 0). Refused if it isn't the next one. */
export async function addDrawingPart(tx: Tx, orgId: string, fileId: string, index: number, key: string, mime: string | null, last: boolean): Promise<void> {
  const rows = await tx
    .update(takeoffFiles)
    .set({ parts: sql`array_append(${takeoffFiles.parts}, ${key})`, ...(mime ? { mime } : {}), ready: last })
    .where(and(file(orgId, fileId), eq(takeoffFiles.ready, false), sql`cardinality(${takeoffFiles.parts}) = ${index}`))
    .returning({ id: takeoffFiles.id });
  if (!rows.length) throw new TakeoffError("upload");
}

// ── Sets of work ─────────────────────────────────────────────────────────────

export async function listSets(tx: Tx, orgId: string) {
  return tx
    .select({ id: takeoffSets.id, name: takeoffSets.name, kind: takeoffSets.kind, lines: takeoffSets.lines })
    .from(takeoffSets)
    .where(eq(takeoffSets.orgId, orgId))
    .orderBy(asc(takeoffSets.name), asc(takeoffSets.id));
}
export type SavedSet = { id: string; name: string; kind: WorkSetInput["kind"]; lines: WorkLine[] };

/** Saving under a name that's already used for this kind of measurement replaces it. */
export async function saveSet(tx: Tx, orgId: string, input: WorkSetInput): Promise<string> {
  const [had] = await tx
    .select({ id: takeoffSets.id })
    .from(takeoffSets)
    .where(and(eq(takeoffSets.orgId, orgId), eq(takeoffSets.kind, input.kind), sql`lower(${takeoffSets.name}) = lower(${input.name})`))
    .limit(1);
  if (had) {
    await tx
      .update(takeoffSets)
      .set(input)
      .where(and(eq(takeoffSets.orgId, orgId), eq(takeoffSets.id, had.id)));
    return had.id;
  }
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(takeoffSets)
    .where(eq(takeoffSets.orgId, orgId));
  if (n >= MAX_SETS) throw new TakeoffError("too_many_sets");
  const [made] = await tx
    .insert(takeoffSets)
    .values({ orgId, ...input })
    .returning({ id: takeoffSets.id });
  return made.id;
}

export async function deleteSet(tx: Tx, orgId: string, setId: string): Promise<void> {
  await tx.delete(takeoffSets).where(and(eq(takeoffSets.orgId, orgId), eq(takeoffSets.id, setId)));
}

// ── Quotes ───────────────────────────────────────────────────────────────────

/** Quotes this takeoff has been put on, newest first. */
export async function quotesWithTakeoff(tx: Tx, orgId: string, takeoffId: string) {
  return tx
    .select({
      id: quotes.id,
      number: quotes.number,
      title: quotes.title,
      status: quotes.status,
      sent: sql<number>`jsonb_array_length(${quoteTakeoffs.sent})`.mapWith(Number),
      pages: sql<number>`jsonb_array_length(${quoteTakeoffs.pages})`.mapWith(Number),
    })
    .from(quoteTakeoffs)
    .innerJoin(quotes, and(eq(quotes.orgId, quoteTakeoffs.orgId), eq(quotes.id, quoteTakeoffs.quoteId)))
    .where(and(eq(quoteTakeoffs.orgId, orgId), eq(quoteTakeoffs.takeoffId, takeoffId)))
    .orderBy(desc(quotes.number))
    .limit(50);
}

/** Takeoffs on a quote, with the marked-up pages the client will see. */
export async function takeoffsOnQuote(tx: Tx, orgId: string, quoteId: string) {
  return tx
    .select({ id: takeoffs.id, name: takeoffs.name, clientId: takeoffs.clientId, pages: quoteTakeoffs.pages })
    .from(quoteTakeoffs)
    .innerJoin(takeoffs, and(eq(takeoffs.orgId, quoteTakeoffs.orgId), eq(takeoffs.id, quoteTakeoffs.takeoffId)))
    .where(and(eq(quoteTakeoffs.orgId, orgId), eq(quoteTakeoffs.quoteId, quoteId)))
    .orderBy(asc(quoteTakeoffs.createdAt), asc(takeoffs.id));
}

/** Stop showing a takeoff's drawings to the client. Returns stored pictures nothing needs any more. */
export async function detachPages(tx: Tx, orgId: string, quoteId: string, takeoffId: string): Promise<string[]> {
  const [q] = await tx
    .select({ status: quotes.status })
    .from(quotes)
    .where(and(eq(quotes.orgId, orgId), eq(quotes.id, quoteId)));
  if (!q) throw new QuoteError("not_found");
  if (q.status !== "draft") throw new QuoteError("not_editable");
  const link = and(eq(quoteTakeoffs.orgId, orgId), eq(quoteTakeoffs.quoteId, quoteId), eq(quoteTakeoffs.takeoffId, takeoffId));
  const [had] = await tx.select({ pages: quoteTakeoffs.pages }).from(quoteTakeoffs).where(link);
  if (!had) return [];
  await tx.update(quoteTakeoffs).set({ pages: [] }).where(link);
  return unusedPages(tx, orgId, had.pages);
}

/** A copy of a quote for the same client keeps the drawings. Its lines are new, so they aren't tied to the takeoff. */
export async function copyTakeoffPages(tx: Tx, orgId: string, fromQuoteId: string, toQuoteId: string, clientId: string): Promise<void> {
  const rows = (await takeoffsOnQuote(tx, orgId, fromQuoteId)).filter((r) => r.pages.length > 0 && (!r.clientId || r.clientId === clientId));
  if (rows.length) await tx.insert(quoteTakeoffs).values(rows.map((r) => ({ orgId, quoteId: toQuoteId, takeoffId: r.id, pages: r.pages })));
}

export type SendOutcome = { quoteId: string; added: number; updated: number; /** Lines on the quote that aren't in the takeoff now. */ gone: string[]; stale: string[] };

/**
 * Put a takeoff's measured work on a quote. Lines matched to a library service take its rate, markup and note;
 * the rest go in at £0 for someone to price. With `update`, lines sent before get their new quantities, and
 * nothing else about them changes: a price or name edited on the quote stays edited. A line someone deleted
 * from the quote isn't put back.
 */
export async function sendTakeoffToQuote(tx: Tx, orgId: string, input: TakeoffToQuoteInput): Promise<SendOutcome> {
  const [t] = await tx.select({ clientId: takeoffs.clientId }).from(takeoffs).where(mine(orgId, input.takeoffId)).for("update");
  if (!t) throw new TakeoffError("not_found");
  if (input.pages?.some((p) => !p.key.startsWith(`orgs/${orgId}/takeoffs/`) || !p.key.endsWith(".jpg"))) throw new TakeoffError("bad_page");
  const isNew = !("quoteId" in input.target);
  const quoteId = "quoteId" in input.target ? input.target.quoteId : await createQuote(tx, orgId, input.target);
  const loaded = await getQuote(tx, orgId, quoteId);
  if (!loaded) throw new QuoteError("not_found");
  if (loaded.quote.status !== "draft") throw new QuoteError("not_editable");
  if (t.clientId && t.clientId !== loaded.quote.clientId) throw new QuoteError("takeoff_client");
  // Not anyone's yet: now it's this client's, so it can't go to somebody else.
  if (!t.clientId) await tx.update(takeoffs).set({ clientId: loaded.quote.clientId }).where(mine(orgId, input.takeoffId));

  const link = and(eq(quoteTakeoffs.orgId, orgId), eq(quoteTakeoffs.quoteId, quoteId), eq(quoteTakeoffs.takeoffId, input.takeoffId));
  const [before] = await tx.select({ sent: quoteTakeoffs.sent, pages: quoteTakeoffs.pages }).from(quoteTakeoffs).where(link);
  const onQuote = new Map(loaded.sections.flatMap((s) => s.lines.map((l) => [l.id, { ...l, sectionId: s.id }] as const)));
  const known = new Map((input.update ? (before?.sent ?? []) : []).map((s) => [s.key, s.lineId]));

  const wanted = input.sections.flatMap((s) => s.lines);
  const fresh = wanted.filter((l) => !known.has(l.key));
  const ids = [...new Set(fresh.flatMap((l) => l.serviceId ?? []))];
  const library = ids.length
    ? await tx
        .select({ id: services.id, description: services.description, ratePence: services.ratePence, markupBps: services.defaultMarkupBps })
        .from(services)
        .where(and(eq(services.orgId, orgId), inArray(services.id, ids), ne(services.kind, "bundle"), isNull(services.archivedAt)))
    : [];
  if (library.length !== ids.length) throw new QuoteError("unknown_service");
  const byId = new Map(library.map((s) => [s.id, s]));

  const ops: QuoteOp[] = [];
  const sent: SentLine[] = [...known].map(([key, lineId]) => ({ key, lineId }));
  let [added, updated, sections] = [0, 0, loaded.sections.length];
  for (const s of input.sections) {
    const add = s.lines.filter((l) => !known.has(l.key));
    for (const l of s.lines) {
      const line = onQuote.get(known.get(l.key) ?? "");
      if (line && line.qty !== l.qty) {
        ops.push({ op: "updateLine", lineId: line.id, change: { field: "qty", value: l.qty } });
        updated++;
      }
    }
    if (!add.length) continue;
    // Next to this section's earlier lines if there are some, otherwise in a new section.
    const beside = s.lines.map((l) => onQuote.get(known.get(l.key) ?? "")?.sectionId).find(Boolean);
    const sectionId = beside ?? randomUUID();
    if (!beside) ops.push({ op: "addSection", sectionId, name: s.name, position: sections++ });
    let position = beside ? loaded.sections.find((x) => x.id === beside)!.lines.length : 0;
    for (const { key, ...l } of add) {
      const service = l.serviceId ? byId.get(l.serviceId) : undefined;
      const lineId = randomUUID();
      ops.push({
        op: "addLine",
        sectionId,
        lineId,
        position: position++,
        line: {
          ...l,
          ratePence: service?.ratePence ?? 0,
          markupBps: service?.markupBps ?? loaded.quote.markupBps,
          note: service?.description ?? undefined,
          noteVisible: Boolean(service?.description),
          kind: "normal",
        },
      });
      sent.push({ key, lineId });
      added++;
    }
  }
  if (isNew && added > 0) ops.push(...loaded.sections.map((s): QuoteOp => ({ op: "removeSection", sectionId: s.id })));
  if (ops.length) await saveQuote(tx, orgId, { quoteId, baseVersion: loaded.quote.version, ops });

  const keys = new Set(wanted.map((l) => l.key));
  const gone = input.update ? sent.filter((s) => !keys.has(s.key)).flatMap((s) => onQuote.get(s.lineId)?.name ?? []) : [];
  // Sent again as new lines: the newest ones are the ones a later update should change.
  const remembered = input.sections.length > 0 || input.update ? sent : (before?.sent ?? []);
  const pages = input.pages ?? before?.pages ?? [];
  await tx
    .insert(quoteTakeoffs)
    .values({ orgId, quoteId, takeoffId: input.takeoffId, sent: remembered, pages })
    .onConflictDoUpdate({ target: [quoteTakeoffs.orgId, quoteTakeoffs.quoteId, quoteTakeoffs.takeoffId], set: { sent: remembered, pages } });
  const stale = input.pages && before ? await unusedPages(tx, orgId, before.pages) : [];
  return { quoteId, added, updated, gone, stale };
}

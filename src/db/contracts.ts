/**
 * Contracts: writing them for a project, sending them, the client's signature, and the company's templates.
 * What's sent is frozen in `contract_versions`; the database refuses any change to it after that.
 */
import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { blockData, blocksAvailable, contractValues, MAX_CONTRACTS_PER_PROJECT, MAX_CONTRACT_TEMPLATES, type ContractFacts, type ContractSnapshot } from "@/core/contracts/contract";
import { cleanDoc, fieldsIn, hasBlock, isEmptyDoc, problemsWith, type ContractDoc, type ContractKind, type Problem } from "@/core/contracts/doc";
import { BLOCK_KEYS, FIELD_KEYS, type Values } from "@/core/contracts/fields";
import { READY_MADE } from "@/core/contracts/templates";
import { ukToday } from "@/core/payment-plan";
import { canonicalJson, type QuoteSnapshot } from "@/core/quote-snapshot";
import type { Tx } from "./index";
import { clients, contractTemplates, contractVersions, contracts, members, organizations, projects, quoteDecisions, quoteVersions, quotes } from "./schema";
import { memberEmail, sha256 } from "./sending";

export type ContractErrorReason = "not_found" | "conflict" | "locked" | "signed" | "too_many" | "too_many_templates" | "not_ready" | "bad_quote" | "changed" | "off";
export class ContractError extends Error {
  constructor(
    readonly reason: ContractErrorReason,
    readonly problems: Problem[] = [],
  ) {
    super(reason);
  }
}

/** Where a contract has got to, from its live version. */
export type ContractStatus = "draft" | "change_asked" | "sent" | "signed";
export const contractStatus = (v: { signedAt: Date | null; withdrawnAt: Date | null; changeNote: string | null } | null | undefined): ContractStatus =>
  !v || v.withdrawnAt ? "draft" : v.signedAt ? "signed" : v.changeNote ? "change_asked" : "sent";

// ── The job's details ────────────────────────────────────────────────────────

/** The client's accepted quotes, to choose which one a contract is for. */
export async function acceptedQuotes(tx: Tx, orgId: string, clientId: string) {
  return tx
    .select({ id: quotes.id, number: quotes.number, title: quotes.title, totalPence: quoteVersions.totalPence })
    .from(quotes)
    .innerJoin(quoteDecisions, and(eq(quoteDecisions.orgId, quotes.orgId), eq(quoteDecisions.quoteId, quotes.id), eq(quoteDecisions.decision, "accepted")))
    .innerJoin(quoteVersions, and(eq(quoteVersions.orgId, quotes.orgId), eq(quoteVersions.id, quoteDecisions.versionId)))
    .where(and(eq(quotes.orgId, orgId), eq(quotes.clientId, clientId), eq(quotes.status, "accepted")))
    .orderBy(desc(quotes.number))
    .limit(50);
}

async function acceptedQuote(tx: Tx, orgId: string, clientId: string, quoteId: string) {
  const [q] = await tx
    .select({ snapshot: quoteVersions.snapshot, versionId: quoteVersions.id, acceptedAt: quoteDecisions.createdAt })
    .from(quotes)
    .innerJoin(quoteDecisions, and(eq(quoteDecisions.orgId, quotes.orgId), eq(quoteDecisions.quoteId, quotes.id), eq(quoteDecisions.decision, "accepted")))
    .innerJoin(quoteVersions, and(eq(quoteVersions.orgId, quotes.orgId), eq(quoteVersions.id, quoteDecisions.versionId)))
    .where(and(eq(quotes.orgId, orgId), eq(quotes.id, quoteId), eq(quotes.clientId, clientId), eq(quotes.status, "accepted")));
  return q ? { ...q, snapshot: q.snapshot as QuoteSnapshot } : null;
}

async function factsFor(tx: Tx, orgId: string, projectId: string, quoteId: string | null, memberId: string): Promise<ContractFacts | null> {
  const [row] = await tx
    .select({
      project: { id: projects.id, name: projects.name, siteAddress: projects.siteAddress, startDate: projects.startDate, endDate: projects.endDate },
      client: { id: clients.id, name: clients.name, kind: clients.kind, email: clients.email, phone: clients.phone, address: clients.address },
    })
    .from(projects)
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  if (!row) return null;
  const [company] = await tx
    .select({ name: organizations.name, tradingName: organizations.tradingName, logoUrl: organizations.logoUrl, brandColour: organizations.brandColour, address: organizations.contactAddress, email: organizations.contactEmail, phone: organizations.contactPhone, vatNumber: organizations.vatNumber, termsDays: organizations.paymentTermsDays })
    .from(organizations)
    .where(eq(organizations.id, orgId));
  return { ...row, company: { ...company, email: company.email ?? (await memberEmail(tx, orgId, memberId)) }, quote: quoteId ? await acceptedQuote(tx, orgId, row.client.id, quoteId) : null };
}

// ── Writing ──────────────────────────────────────────────────────────────────

/** `from`: `ready:homeowner`, `ready:business`, `template:{id}` or `blank`. */
export async function createContract(tx: Tx, orgId: string, input: { projectId: string; from: string }, memberId: string): Promise<string> {
  const [p] = await tx
    .select({ clientId: projects.clientId, quoteId: projects.quoteId, kind: clients.kind })
    .from(projects)
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .where(and(eq(projects.orgId, orgId), eq(projects.id, input.projectId)));
  if (!p) throw new ContractError("not_found");
  const [{ n }] = await tx.select({ n: count() }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.projectId, input.projectId)));
  if (n >= MAX_CONTRACTS_PER_PROJECT) throw new ContractError("too_many");
  const [from, key] = input.from.split(":");
  let start: { title: string; kind: ContractKind; doc: ContractDoc } = { title: "Building contract", kind: p.kind, doc: { v: 1, numbered: true, content: [{ type: "paragraph" }] } };
  if (from === "ready" && (key === "homeowner" || key === "business")) start = { title: READY_MADE[key].title, kind: key, doc: READY_MADE[key].build() };
  else if (from === "template") {
    const t = await getContractTemplate(tx, orgId, key);
    if (!t) throw new ContractError("not_found");
    start = { title: t.name, kind: t.kind, doc: t.doc };
  }
  // The project's own quote, or the client's only accepted one that isn't another job's.
  let quoteId = p.quoteId && (await acceptedQuote(tx, orgId, p.clientId, p.quoteId)) ? p.quoteId : null;
  if (!quoteId && !p.quoteId) {
    const options = await acceptedQuotes(tx, orgId, p.clientId);
    const taken = options.length ? await tx.select({ id: projects.quoteId }).from(projects).where(and(eq(projects.orgId, orgId), inArray(projects.quoteId, options.map((o) => o.id)))) : [];
    const free = options.filter((o) => !taken.some((t) => t.id === o.id));
    if (free.length === 1) quoteId = free[0].id;
  }
  const [row] = await tx.insert(contracts).values({ orgId, projectId: input.projectId, quoteId, ...start, createdByMemberId: memberId }).returning({ id: contracts.id });
  return row.id;
}

const versionColumns = {
  id: contractVersions.id,
  versionNo: contractVersions.versionNo,
  snapshot: contractVersions.snapshot,
  contentHash: contractVersions.contentHash,
  clientId: contractVersions.clientId,
  sentAt: contractVersions.sentAt,
  withdrawnAt: contractVersions.withdrawnAt,
  changeNote: contractVersions.changeNote,
  changeNoteAt: contractVersions.changeNoteAt,
  fullName: contractVersions.fullName,
  signature: contractVersions.signature,
  startEarly: contractVersions.startEarly,
  signedAt: contractVersions.signedAt,
};

/** A contract with everything its editor needs. `memberId`: whoever's asking, whose email stands in if the company has none. */
export async function getContract(tx: Tx, orgId: string, contractId: string, memberId: string) {
  const [c] = await tx.select().from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId)));
  if (!c) return null;
  const facts = await factsFor(tx, orgId, c.projectId, c.quoteId, memberId);
  if (!facts) return null;
  const [version] = await tx
    .select({ ...versionColumns, ip: contractVersions.ip })
    .from(contractVersions)
    .where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.contractId, contractId)))
    .orderBy(desc(contractVersions.versionNo))
    .limit(1);
  return { ...c, doc: cleanDoc(c.doc) ?? c.doc, facts, values: contractValues(facts), blocks: blockData(facts), version: version ?? null, status: contractStatus(version) };
}

/** Lock a contract for a change, and refuse if it's out with the client or signed. */
async function claimDraft(tx: Tx, orgId: string, contractId: string) {
  const [c] = await tx.select().from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId))).for("update");
  if (!c) throw new ContractError("not_found");
  const [live] = await tx.select({ signedAt: contractVersions.signedAt }).from(contractVersions).where(liveVersion(orgId, contractId));
  if (live) throw new ContractError(live.signedAt ? "signed" : "locked");
  return c;
}
const liveVersion = (orgId: string, contractId: string) => and(eq(contractVersions.orgId, orgId), eq(contractVersions.contractId, contractId), isNull(contractVersions.withdrawnAt));

/** Saves only if nobody has saved since `revision` was loaded. Returns the new revision. */
export async function saveContract(tx: Tx, orgId: string, input: { id: string; revision: number; title: string; doc: ContractDoc }): Promise<number> {
  const c = await claimDraft(tx, orgId, input.id);
  if (c.revision !== input.revision) throw new ContractError("conflict");
  await tx.update(contracts).set({ title: input.title, doc: input.doc, revision: c.revision + 1 }).where(and(eq(contracts.orgId, orgId), eq(contracts.id, input.id)));
  return c.revision + 1;
}

export async function setContractQuote(tx: Tx, orgId: string, contractId: string, quoteId: string | null): Promise<void> {
  const c = await claimDraft(tx, orgId, contractId);
  if (quoteId) {
    const [p] = await tx.select({ clientId: projects.clientId }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.id, c.projectId)));
    if (!(await acceptedQuote(tx, orgId, p.clientId, quoteId))) throw new ContractError("bad_quote");
  }
  await tx.update(contracts).set({ quoteId }).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId)));
}

/** Signed contracts are kept. One that's out with the client disappears from their portal too. */
export async function deleteContract(tx: Tx, orgId: string, contractId: string): Promise<{ projectId: string }> {
  const [c] = await tx.select({ projectId: contracts.projectId }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId))).for("update");
  if (!c) throw new ContractError("not_found");
  const [signed] = await tx.select({ id: contractVersions.id }).from(contractVersions).where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.contractId, contractId), sql`${contractVersions.signedAt} is not null`));
  if (signed) throw new ContractError("signed");
  await tx.delete(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId)));
  return c;
}

/** Whether a project has a signed contract, which means it can't be deleted. Holds its contracts, so none is signed meanwhile. */
export async function hasSignedContract(tx: Tx, orgId: string, projectId: string): Promise<boolean> {
  const rows = await tx.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.projectId, projectId))).for("update");
  if (!rows.length) return false;
  const [s] = await tx
    .select({ id: contractVersions.id })
    .from(contractVersions)
    .where(and(eq(contractVersions.orgId, orgId), inArray(contractVersions.contractId, rows.map((r) => r.id)), sql`${contractVersions.signedAt} is not null`))
    .limit(1);
  return Boolean(s);
}

// ── Sending ──────────────────────────────────────────────────────────────────

/**
 * Freeze the contract and put it in the client's portal. The company signs by sending it. Refused while
 * anything is blank or missing, so nobody signs a contract with a gap in it.
 */
export async function sendContract(tx: Tx, orgId: string, input: { id: string; revision: number; fullName: string; signature: string }, memberId: string) {
  const c = await claimDraft(tx, orgId, input.id);
  if (c.revision !== input.revision) throw new ContractError("conflict");
  const facts = await factsFor(tx, orgId, c.projectId, c.quoteId, memberId);
  const doc = cleanDoc(c.doc);
  if (!facts || !doc) throw new ContractError("not_found");
  const all = contractValues(facts);
  const blocks = blockData(facts);
  const problems = problemsWith(doc, all, blocksAvailable(blocks));
  if (problems.length || isEmptyDoc(doc)) throw new ContractError("not_ready", problems);
  const [{ last }] = await tx.select({ last: max(contractVersions.versionNo) }).from(contractVersions).where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.contractId, c.id)));
  // Keep only what the contract shows.
  const used = new Set(fieldsIn(doc));
  const q = facts.quote?.snapshot;
  const linked = q && (BLOCK_KEYS.some((k) => k !== "cancellation" && hasBlock(doc, k)) || [...used].some((k) => k.startsWith("price.") || k.startsWith("quote.")));
  const snapshot: ContractSnapshot = {
    v: 1,
    title: c.title,
    versionNo: (last ?? 0) + 1,
    company: { name: facts.company.name, tradingName: facts.company.tradingName, logoUrl: facts.company.logoUrl, brandColour: facts.company.brandColour },
    client: { name: facts.client.name },
    project: { name: facts.project.name },
    quote: linked ? { number: q.quote.number, ref: q.quote.ref, title: q.quote.title } : null,
    doc,
    values: Object.fromEntries(FIELD_KEYS.map((k) => [k, used.has(k) ? all[k] : null])) as Values,
    blocks: {
      scope: hasBlock(doc, "scope") ? blocks.scope : null,
      payments: hasBlock(doc, "payments") ? blocks.payments : null,
      cancellation: hasBlock(doc, "cancellation") && blocks.cancellation ? { ...blocks.cancellation, online: Boolean(linked) } : null,
    },
    signedBy: { fullName: input.fullName, signature: input.signature, date: ukToday() },
  };
  const [v] = await tx
    .insert(contractVersions)
    .values({ orgId, contractId: c.id, clientId: facts.client.id, quoteId: linked ? c.quoteId : null, versionNo: snapshot.versionNo, snapshot, contentHash: sha256(canonicalJson(snapshot)), sentByMemberId: memberId })
    .returning({ id: contractVersions.id });
  return { versionId: v.id, projectId: c.projectId, clientId: facts.client.id, clientEmail: facts.client.email, snapshot };
}

/** Take a contract back to change it. The client can't see or sign it any more. */
export async function withdrawContract(tx: Tx, orgId: string, contractId: string): Promise<{ projectId: string }> {
  const [c] = await tx.select({ projectId: contracts.projectId }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId))).for("update");
  if (!c) throw new ContractError("not_found");
  const rows = await tx
    .update(contractVersions)
    .set({ withdrawnAt: new Date() })
    .where(and(liveVersion(orgId, contractId), isNull(contractVersions.signedAt)))
    .returning({ id: contractVersions.id });
  if (!rows.length) {
    const [live] = await tx.select({ id: contractVersions.id }).from(contractVersions).where(liveVersion(orgId, contractId));
    if (live) throw new ContractError("signed");
  }
  return c;
}

/** The job is for somebody else now: contracts the old client hasn't signed stop working. */
export async function withdrawForOtherClients(tx: Tx, orgId: string, projectId: string, clientId: string): Promise<void> {
  const mine = tx.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.projectId, projectId)));
  await tx
    .update(contractVersions)
    .set({ withdrawnAt: new Date() })
    .where(and(eq(contractVersions.orgId, orgId), inArray(contractVersions.contractId, mine), sql`${contractVersions.clientId} <> ${clientId}`, isNull(contractVersions.withdrawnAt), isNull(contractVersions.signedAt)));
}

// ── Lists ────────────────────────────────────────────────────────────────────

const listColumns = {
  id: contracts.id,
  title: contracts.title,
  kind: contracts.kind,
  projectId: contracts.projectId,
  projectName: projects.name,
  clientName: clients.name,
  updatedAt: contracts.updatedAt,
  sentAt: contractVersions.sentAt,
  signedAt: contractVersions.signedAt,
  withdrawnAt: contractVersions.withdrawnAt,
  changeNote: contractVersions.changeNote,
};
export async function listContracts(tx: Tx, orgId: string, o: { projectId?: string; limit?: number } = {}) {
  const rows = await tx
    .select(listColumns)
    .from(contracts)
    .innerJoin(projects, and(eq(projects.orgId, contracts.orgId), eq(projects.id, contracts.projectId)))
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .leftJoin(contractVersions, and(eq(contractVersions.orgId, contracts.orgId), eq(contractVersions.contractId, contracts.id), isNull(contractVersions.withdrawnAt)))
    .where(and(eq(contracts.orgId, orgId), o.projectId ? eq(contracts.projectId, o.projectId) : undefined))
    .orderBy(desc(contracts.updatedAt), desc(contracts.id))
    .limit(o.limit ?? 200);
  return rows.map(({ withdrawnAt, changeNote, ...r }) => ({ ...r, status: contractStatus(r.sentAt ? { signedAt: r.signedAt, withdrawnAt, changeNote } : null) }));
}
export type ContractRow = Awaited<ReturnType<typeof listContracts>>[number];

export async function contractProject(tx: Tx, orgId: string, projectId: string) {
  const [p] = await tx
    .select({ id: projects.id, name: projects.name, clientKind: clients.kind })
    .from(projects)
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  return p ?? null;
}

/** Jobs a contract can be written for, newest first, with who the client is. */
export async function contractProjects(tx: Tx, orgId: string) {
  return tx
    .select({ id: projects.id, name: projects.name, clientKind: clients.kind })
    .from(projects)
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .where(and(eq(projects.orgId, orgId), sql`${projects.status} <> 'complete'`))
    .orderBy(desc(projects.createdAt))
    .limit(300);
}

// ── Templates ────────────────────────────────────────────────────────────────

export async function contractTemplateList(tx: Tx, orgId: string) {
  return tx
    .select({ id: contractTemplates.id, name: contractTemplates.name, kind: contractTemplates.kind, uploaded: contractTemplates.uploaded, updatedAt: contractTemplates.updatedAt })
    .from(contractTemplates)
    .where(eq(contractTemplates.orgId, orgId))
    .orderBy(asc(contractTemplates.name), asc(contractTemplates.id));
}
export async function getContractTemplate(tx: Tx, orgId: string, templateId: string) {
  const [t] = await tx.select().from(contractTemplates).where(and(eq(contractTemplates.orgId, orgId), eq(contractTemplates.id, templateId)));
  return t ? { ...t, doc: cleanDoc(t.doc) ?? t.doc } : null;
}
export async function addContractTemplate(tx: Tx, orgId: string, input: { name: string; kind: ContractKind; doc: ContractDoc; uploaded?: boolean }, memberId: string): Promise<string> {
  const [{ n }] = await tx.select({ n: count() }).from(contractTemplates).where(eq(contractTemplates.orgId, orgId));
  if (n >= MAX_CONTRACT_TEMPLATES) throw new ContractError("too_many_templates");
  const [row] = await tx.insert(contractTemplates).values({ orgId, ...input, createdByMemberId: memberId }).returning({ id: contractTemplates.id });
  return row.id;
}
export async function templateFromContract(tx: Tx, orgId: string, input: { contractId: string; name: string }, memberId: string): Promise<string> {
  const [c] = await tx.select({ kind: contracts.kind, doc: contracts.doc }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, input.contractId)));
  if (!c) throw new ContractError("not_found");
  return addContractTemplate(tx, orgId, { name: input.name, kind: c.kind, doc: c.doc }, memberId);
}
export async function saveContractTemplate(tx: Tx, orgId: string, input: { id: string; revision: number; title: string; kind: ContractKind; doc: ContractDoc }): Promise<number> {
  const where = and(eq(contractTemplates.orgId, orgId), eq(contractTemplates.id, input.id));
  const [row] = await tx
    .update(contractTemplates)
    .set({ name: input.title, kind: input.kind, doc: input.doc, revision: sql`${contractTemplates.revision} + 1` })
    .where(and(where, eq(contractTemplates.revision, input.revision)))
    .returning({ revision: contractTemplates.revision });
  if (row) return row.revision;
  const [there] = await tx.select({ id: contractTemplates.id }).from(contractTemplates).where(where);
  throw new ContractError(there ? "conflict" : "not_found");
}
export async function deleteContractTemplate(tx: Tx, orgId: string, templateId: string): Promise<void> {
  const rows = await tx.delete(contractTemplates).where(and(eq(contractTemplates.orgId, orgId), eq(contractTemplates.id, templateId))).returning({ id: contractTemplates.id });
  if (!rows.length) throw new ContractError("not_found");
}

// ── The client's side ────────────────────────────────────────────────────────

/** Contracts to sign or already signed, newest first. */
export async function portalContracts(tx: Tx, orgId: string, clientId: string) {
  return tx
    .select({ id: contractVersions.contractId, title: sql<string>`${contractVersions.snapshot} ->> 'title'`, projectName: sql<string>`${contractVersions.snapshot} -> 'project' ->> 'name'`, signedAt: contractVersions.signedAt })
    .from(contractVersions)
    .where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.clientId, clientId), isNull(contractVersions.withdrawnAt)))
    .orderBy(desc(contractVersions.sentAt));
}

export async function portalContract(tx: Tx, orgId: string, clientId: string, contractId: string) {
  const [v] = await tx
    .select({ ...versionColumns, contractId: contractVersions.contractId, quoteId: contractVersions.quoteId, sentByMemberId: contractVersions.sentByMemberId, projectId: contracts.projectId, quoteStatus: quotes.status })
    .from(contractVersions)
    .innerJoin(contracts, and(eq(contracts.orgId, contractVersions.orgId), eq(contracts.id, contractVersions.contractId)))
    .leftJoin(quotes, and(eq(quotes.orgId, contractVersions.orgId), eq(quotes.id, contractVersions.quoteId)))
    .where(and(liveVersion(orgId, contractId), eq(contractVersions.clientId, clientId)));
  return v ?? null;
}

/** Hold the contract the client is acting on, so a signature and a withdrawal can't cross. */
async function claimForClient(tx: Tx, orgId: string, clientId: string, contractId: string) {
  await tx.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.orgId, orgId), eq(contracts.id, contractId))).for("update");
  const v = await portalContract(tx, orgId, clientId, contractId);
  if (!v) throw new ContractError("not_found");
  if (v.signedAt) throw new ContractError("signed");
  return v;
}
const told = (v: NonNullable<Awaited<ReturnType<typeof portalContract>>>) => ({ versionId: v.id, projectId: v.projectId, sentBy: v.sentByMemberId, clientName: v.snapshot.client.name, title: v.snapshot.title, projectName: v.snapshot.project.name });

/** The client signs. Refused if it isn't exactly the version they were shown. */
export async function signContract(
  tx: Tx,
  orgId: string,
  clientId: string,
  contractId: string,
  input: { fullName: string; signature: string; contentHash: string; startEarly: boolean },
  evidence: { ip: string | null; userAgent: string | null },
) {
  const v = await claimForClient(tx, orgId, clientId, contractId);
  if (v.contentHash !== input.contentHash) throw new ContractError("changed");
  // The quote it's for was cancelled after this was sent.
  if (v.quoteStatus === "cancelled") throw new ContractError("off");
  await tx
    .update(contractVersions)
    .set({
      fullName: input.fullName,
      signature: input.signature,
      startEarly: v.snapshot.blocks.cancellation ? input.startEarly : null,
      signedAt: new Date(),
      ip: evidence.ip?.slice(0, 64) ?? null,
      userAgent: evidence.userAgent?.slice(0, 500) ?? null,
    })
    .where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.id, v.id)));
  return told(v);
}

/** The client asks for something to be different before they sign. */
export async function askForChange(tx: Tx, orgId: string, clientId: string, contractId: string, note: string) {
  const v = await claimForClient(tx, orgId, clientId, contractId);
  await tx.update(contractVersions).set({ changeNote: note, changeNoteAt: new Date() }).where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.id, v.id)));
  return told(v);
}

/** A version by itself, for the emails about it. */
export async function contractVersion(tx: Tx, orgId: string, versionId: string) {
  const [v] = await tx
    .select({ ...versionColumns, contractId: contractVersions.contractId, clientEmail: clients.email, sentByEmail: members.email })
    .from(contractVersions)
    .innerJoin(clients, and(eq(clients.orgId, contractVersions.orgId), eq(clients.id, contractVersions.clientId)))
    .leftJoin(members, and(eq(members.orgId, contractVersions.orgId), eq(members.id, contractVersions.sentByMemberId), eq(members.active, true)))
    .where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.id, versionId)));
  return v ?? null;
}

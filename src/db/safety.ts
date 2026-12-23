/** Site safety documents: the draft the office edits, the versions issued to the team, and who signed. */
import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { formatAddress } from "@/core/clients";
import { canonicalJson, longDate } from "@/core/quote-snapshot";
import { copySafetyContent, issueProblems, newSafetyContent, type SafetyContent, type SafetyKind, type SafetySnapshot } from "@/core/safety";
import type { Tx } from "./index";
import { notify } from "./notifications";
import { clients, members, organizations, projects, safetyDocuments, safetyIssues, safetySignatures, workers } from "./schema";
import { sha256 } from "./sending";

export type SafetyErrorReason = "not_found" | "not_ready" | "unchanged" | "issued" | "superseded" | "already_signed" | "too_many";

export class SafetyError extends Error {
  constructor(
    readonly reason: SafetyErrorReason,
    readonly details: string[] = [],
  ) {
    super(reason);
  }
}

const MAX_DOCUMENTS = 40;

async function projectFacts(tx: Tx, orgId: string, projectId: string) {
  const [p] = await tx
    .select({ name: projects.name, siteAddress: projects.siteAddress, startOn: projects.startDate, dueOn: projects.endDate, client: clients.name, company: organizations.name, lead: members.name })
    .from(projects)
    .innerJoin(organizations, eq(organizations.id, projects.orgId))
    .innerJoin(clients, and(eq(clients.orgId, projects.orgId), eq(clients.id, projects.clientId)))
    .leftJoin(members, and(eq(members.orgId, projects.orgId), eq(members.id, projects.managerMemberId)))
    .where(and(eq(projects.orgId, orgId), eq(projects.id, projectId)));
  if (!p) throw new SafetyError("not_found");
  return p;
}

/** The latest version of a document, if it's been issued. */
const isLatest = sql`${safetyIssues.version} = (select max(i.version) from safety_issues i where i.org_id = ${safetyIssues.orgId} and i.document_id = ${safetyIssues.documentId})`;

export async function createSafetyDocument(tx: Tx, orgId: string, input: { projectId: string; kind: SafetyKind; job: string; copyFrom?: string }, memberId: string): Promise<string> {
  const p = await projectFacts(tx, orgId, input.projectId);
  const [{ n }] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(safetyDocuments).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.projectId, input.projectId)));
  if (n >= MAX_DOCUMENTS) throw new SafetyError("too_many");
  const seed = { company: p.company, client: p.client, lead: p.lead, startOn: p.startOn && longDate(p.startOn), dueOn: p.dueOn && longDate(p.dueOn) };
  let content = newSafetyContent(input.kind, input.job, seed);
  if (input.copyFrom) {
    const [from] = await tx.select({ content: safetyDocuments.content }).from(safetyDocuments).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, input.copyFrom), eq(safetyDocuments.kind, input.kind)));
    if (!from) throw new SafetyError("not_found");
    content = copySafetyContent(input.kind, from.content, seed);
  }
  const title = `${p.name}: ${input.kind === "cpp" ? "construction phase plan" : "risk assessment and method statement"}`.slice(0, 200);
  const [row] = await tx.insert(safetyDocuments).values({ orgId, projectId: input.projectId, kind: input.kind, title, content, createdByMemberId: memberId }).returning({ id: safetyDocuments.id });
  return row.id;
}

/** Other jobs' documents to start from, newest first. */
export async function safetyToCopy(tx: Tx, orgId: string, projectId: string) {
  return tx
    .select({ id: safetyDocuments.id, kind: safetyDocuments.kind, title: safetyDocuments.title })
    .from(safetyDocuments)
    .where(and(eq(safetyDocuments.orgId, orgId), sql`${safetyDocuments.projectId} <> ${projectId}`))
    .orderBy(desc(safetyDocuments.updatedAt))
    .limit(60);
}

export async function getSafetyDocument(tx: Tx, orgId: string, documentId: string) {
  const [doc] = await tx
    .select({ id: safetyDocuments.id, projectId: safetyDocuments.projectId, projectName: projects.name, kind: safetyDocuments.kind, title: safetyDocuments.title, content: safetyDocuments.content })
    .from(safetyDocuments)
    .innerJoin(projects, and(eq(projects.orgId, safetyDocuments.orgId), eq(projects.id, safetyDocuments.projectId)))
    .where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, documentId)));
  if (!doc) return undefined;
  const issues = await tx
    .select({ id: safetyIssues.id, version: safetyIssues.version, issuedAt: safetyIssues.issuedAt, contentHash: safetyIssues.contentHash })
    .from(safetyIssues)
    .where(and(eq(safetyIssues.orgId, orgId), eq(safetyIssues.documentId, documentId)))
    .orderBy(desc(safetyIssues.version));
  return { ...doc, issues };
}

export async function saveSafetyDocument(tx: Tx, orgId: string, documentId: string, title: string, content: SafetyContent) {
  const rows = await tx.update(safetyDocuments).set({ title, content }).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, documentId))).returning({ id: safetyDocuments.id });
  if (rows.length === 0) throw new SafetyError("not_found");
}

/** Drafts can go. Anything issued is a record, so it stays. */
export async function deleteSafetyDocument(tx: Tx, orgId: string, documentId: string) {
  const [doc] = await tx.select({ id: safetyDocuments.id }).from(safetyDocuments).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, documentId))).for("update");
  if (!doc) throw new SafetyError("not_found");
  const [issued] = await tx.select({ id: safetyIssues.id }).from(safetyIssues).where(and(eq(safetyIssues.orgId, orgId), eq(safetyIssues.documentId, documentId))).limit(1);
  if (issued) throw new SafetyError("issued");
  await tx.delete(safetyDocuments).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, documentId)));
}

/** Everyone with work on the job: open tasks or snags there, or it's theirs to run. */
export async function onTheJob(tx: Tx, orgId: string, projectId: string) {
  return tx
    .select({ id: workers.id, name: workers.name, memberId: workers.memberId })
    .from(workers)
    .where(
      and(
        eq(workers.orgId, orgId),
        sql`${workers.archivedAt} is null`,
        sql`(exists (select 1 from project_tasks t where t.org_id = ${orgId} and t.project_id = ${projectId} and t.worker_id = "workers"."id" and t.status <> 'done')
          or exists (select 1 from project_snags g where g.org_id = ${orgId} and g.project_id = ${projectId} and g.worker_id = "workers"."id" and g.status = 'open')
          or exists (select 1 from projects p where p.org_id = ${orgId} and p.id = ${projectId} and p.manager_member_id = "workers"."member_id"))`,
      ),
    )
    .orderBy(asc(workers.name));
}

/** Freeze the draft as a new version and ask everyone on the job to read and sign it. */
export async function issueSafetyDocument(tx: Tx, orgId: string, documentId: string, member: { id: string; name: string }) {
  const [doc] = await tx.select().from(safetyDocuments).where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.id, documentId))).for("update");
  if (!doc) throw new SafetyError("not_found");
  const problems = issueProblems(doc.kind, doc.content);
  if (problems.length) throw new SafetyError("not_ready", problems);
  const p = await projectFacts(tx, orgId, doc.projectId);
  const [last] = await tx.select({ version: safetyIssues.version, snapshot: safetyIssues.snapshot }).from(safetyIssues).where(and(eq(safetyIssues.orgId, orgId), eq(safetyIssues.documentId, documentId))).orderBy(desc(safetyIssues.version)).limit(1);
  // Asking everyone to sign the same words again teaches them not to read it.
  if (last && last.snapshot.title === doc.title && canonicalJson(last.snapshot.content) === canonicalJson(doc.content)) throw new SafetyError("unchanged");
  const snapshot: SafetySnapshot = {
    v: 1,
    kind: doc.kind,
    title: doc.title,
    version: (last?.version ?? 0) + 1,
    company: p.company,
    project: { name: p.name, siteAddress: formatAddress(p.siteAddress) || null, client: p.client },
    issuedBy: member.name,
    content: doc.content,
  };
  const [row] = await tx.insert(safetyIssues).values({ orgId, documentId, version: snapshot.version, snapshot, contentHash: sha256(canonicalJson(snapshot)), issuedByMemberId: member.id }).returning({ id: safetyIssues.id });
  const team = await onTheJob(tx, orgId, doc.projectId);
  await notify(tx, orgId, team.map((w) => w.memberId), { kind: "safety_to_sign", title: `Read and sign: ${doc.title}`, body: snapshot.version > 1 ? "It's changed since you last signed." : null, href: `/m/safety/${row.id}` });
  return { id: row.id, projectId: doc.projectId };
}

/** A job's documents with the latest version, who's signed it and who on the job hasn't. */
export async function projectSafety(tx: Tx, orgId: string, projectId: string) {
  const docs = await tx
    .select({ id: safetyDocuments.id, kind: safetyDocuments.kind, title: safetyDocuments.title, content: safetyDocuments.content, updatedAt: safetyDocuments.updatedAt })
    .from(safetyDocuments)
    .where(and(eq(safetyDocuments.orgId, orgId), eq(safetyDocuments.projectId, projectId)))
    .orderBy(asc(safetyDocuments.createdAt));
  if (docs.length === 0) return [];
  const latest = await tx
    .select({ id: safetyIssues.id, documentId: safetyIssues.documentId, version: safetyIssues.version, issuedAt: safetyIssues.issuedAt, snapshot: safetyIssues.snapshot })
    .from(safetyIssues)
    .where(and(eq(safetyIssues.orgId, orgId), inArray(safetyIssues.documentId, docs.map((d) => d.id)), isLatest));
  const signed = latest.length ? await tx.select().from(safetySignatures).where(and(eq(safetySignatures.orgId, orgId), inArray(safetySignatures.issueId, latest.map((i) => i.id)))).orderBy(asc(safetySignatures.signedAt)) : [];
  const team = await onTheJob(tx, orgId, projectId);
  return docs.map(({ content, ...d }) => {
    const issue = latest.find((i) => i.documentId === d.id);
    if (!issue) return { ...d, issue: null };
    const names = signed.filter((s) => s.issueId === issue.id);
    return {
      ...d,
      issue: {
        id: issue.id,
        version: issue.version,
        issuedAt: issue.issuedAt,
        /** Edited since it was issued, so what the team signed is out of date. */
        changed: issue.snapshot.title !== d.title || canonicalJson(issue.snapshot.content) !== canonicalJson(content),
        signed: names.map((s) => ({ id: s.id, fullName: s.fullName, company: s.company, signedAt: s.signedAt })),
        waiting: team.filter((w) => !names.some((s) => s.workerId === w.id)).map((w) => w.name),
      },
    };
  });
}

/** One issued version, with its signatures. */
export async function getSafetyIssue(tx: Tx, orgId: string, issueId: string) {
  const [issue] = await tx
    .select({
      id: safetyIssues.id,
      documentId: safetyIssues.documentId,
      projectId: safetyDocuments.projectId,
      snapshot: safetyIssues.snapshot,
      contentHash: safetyIssues.contentHash,
      issuedAt: safetyIssues.issuedAt,
      latest: sql<boolean>`${isLatest}`,
    })
    .from(safetyIssues)
    .innerJoin(safetyDocuments, and(eq(safetyDocuments.orgId, safetyIssues.orgId), eq(safetyDocuments.id, safetyIssues.documentId)))
    .where(and(eq(safetyIssues.orgId, orgId), eq(safetyIssues.id, issueId)));
  if (!issue) return undefined;
  const signatures = await tx
    .select({ id: safetySignatures.id, workerId: safetySignatures.workerId, fullName: safetySignatures.fullName, company: safetySignatures.company, signedAt: safetySignatures.signedAt })
    .from(safetySignatures)
    .where(and(eq(safetySignatures.orgId, orgId), eq(safetySignatures.issueId, issueId)))
    .orderBy(asc(safetySignatures.signedAt));
  return { ...issue, signatures };
}

/** What's in force on a job, and whether this person has signed it, for their phone. */
export async function safetyForWorker(tx: Tx, orgId: string, projectId: string, workerId: string) {
  return tx
    .select({
      id: safetyIssues.id,
      kind: safetyDocuments.kind,
      title: sql<string>`${safetyIssues.snapshot}->>'title'`,
      signed: sql<boolean>`exists (select 1 from safety_signatures s where s.org_id = ${orgId} and s.issue_id = "safety_issues"."id" and s.worker_id = ${workerId})`,
    })
    .from(safetyIssues)
    .innerJoin(safetyDocuments, and(eq(safetyDocuments.orgId, safetyIssues.orgId), eq(safetyDocuments.id, safetyIssues.documentId)))
    .where(and(eq(safetyIssues.orgId, orgId), eq(safetyDocuments.projectId, projectId), isLatest))
    .orderBy(asc(safetyDocuments.createdAt));
}

/** Sign the version in force. An older one is refused: they'd be agreeing to something that's changed. */
export async function signSafetyIssue(tx: Tx, orgId: string, input: { issueId: string; workerId: string | null; memberId: string; fullName: string; company?: string }) {
  const issue = await getSafetyIssue(tx, orgId, input.issueId);
  if (!issue) throw new SafetyError("not_found");
  if (!issue.latest) throw new SafetyError("superseded");
  const rows = await tx
    .insert(safetySignatures)
    .values({ orgId, issueId: input.issueId, workerId: input.workerId, memberId: input.memberId, fullName: input.fullName, company: input.company ?? null })
    .onConflictDoNothing()
    .returning({ id: safetySignatures.id });
  if (rows.length === 0) throw new SafetyError("already_signed");
  return { projectId: issue.projectId };
}

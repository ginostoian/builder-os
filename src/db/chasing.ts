/** Late payment: who owes what, how old it is, and what's been done about it. */
import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { formatAddress } from "@/core/clients";
import type { ChaseKind } from "@/core/chase-kinds";
import { bandOf, buildLetter, daysLate, type LetterTo, type OpenInvoice } from "@/core/chasing";
import { addDays, ukToday } from "@/core/payment-plan";
import type { Tx } from "./index";
import { chaseLog, clients, invoices, members, organizations } from "./schema";

const text = (path: string) => sql<string>`${invoices.snapshot}->${sql.raw(path)}`;
const openColumns = {
  clientId: invoices.clientId,
  number: invoices.number,
  id: invoices.id,
  issueDate: invoices.issueDate,
  dueDate: invoices.dueDate,
  totalPence: invoices.totalPence,
  description: text(`>'description'`),
  quoteTitle: text(`'quote'->>'title'`),
  quoteRef: text(`'quote'->>'ref'`),
};

/** The latest promise and letter since the oldest unpaid invoice went out, so old arguments don't linger. */
type Standing = { lastChasedAt: Date | null; lastKind: ChaseKind | null; promisedOn: string | null; brokenPromise: boolean; letterReplyBy: string | null };

function standing(log: { kind: ChaseKind; promisedOn: string | null; replyBy: string | null; createdAt: Date }[], since: string, today: string): Standing {
  const live = log.filter((l) => ukToday(l.createdAt) >= since); // newest first
  const promise = live.find((l) => l.kind === "promise");
  return {
    lastChasedAt: live[0]?.createdAt ?? null,
    lastKind: live[0]?.kind ?? null,
    promisedOn: promise?.promisedOn ?? null,
    brokenPromise: promise ? promise.promisedOn! < today : false,
    letterReplyBy: live.find((l) => l.kind === "letter")?.replyBy ?? null,
  };
}

/** Every client with an overdue invoice, the oldest debts first, split by age. */
export async function agedDebt(tx: Tx, orgId: string, today = ukToday()) {
  const late = await tx
    .select({ ...openColumns, clientName: clients.name, kind: clients.kind, phone: clients.phone })
    .from(invoices)
    .innerJoin(clients, and(eq(clients.orgId, invoices.orgId), eq(clients.id, invoices.clientId)))
    .where(and(eq(invoices.orgId, orgId), eq(invoices.status, "issued"), sql`${invoices.dueDate} < ${today}`))
    .orderBy(asc(invoices.dueDate), asc(invoices.number));
  const ids = [...new Set(late.map((i) => i.clientId))];
  const log = ids.length
    ? await tx
        .select({ clientId: chaseLog.clientId, kind: chaseLog.kind, promisedOn: chaseLog.promisedOn, replyBy: chaseLog.replyBy, createdAt: chaseLog.createdAt })
        .from(chaseLog)
        .where(and(eq(chaseLog.orgId, orgId), inArray(chaseLog.clientId, ids)))
        .orderBy(desc(chaseLog.createdAt))
    : [];
  return ids.map((id) => {
    const mine = late.filter((i) => i.clientId === id);
    const bands: [number, number, number, number] = [0, 0, 0, 0];
    for (const i of mine) bands[bandOf(i.dueDate, today)!] += i.totalPence;
    return {
      clientId: id,
      clientName: mine[0]!.clientName,
      kind: mine[0]!.kind,
      phone: mine[0]!.phone,
      invoices: mine.length,
      bands,
      total: mine.reduce((a, i) => a + i.totalPence, 0),
      oldestDays: daysLate(mine[0]!.dueDate, today),
      ...standing(log.filter((l) => l.clientId === id), mine[0]!.issueDate, today),
    };
  });
}
export type AgedClient = Awaited<ReturnType<typeof agedDebt>>[number];

/** One client's account: what's unpaid, what they've paid in the last 90 days, and the chase log. */
export async function clientAccount(tx: Tx, orgId: string, clientId: string, today = ukToday()) {
  const [client] = await tx.select().from(clients).where(and(eq(clients.orgId, orgId), eq(clients.id, clientId)));
  if (!client) return undefined;
  const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
  const mine = and(eq(invoices.orgId, orgId), eq(invoices.clientId, clientId));
  const open = await tx.select(openColumns).from(invoices).where(and(mine, eq(invoices.status, "issued"))).orderBy(asc(invoices.dueDate), asc(invoices.number));
  const paid = await tx
    .select({ ...openColumns, paidOn: invoices.paidOn })
    .from(invoices)
    .where(and(mine, eq(invoices.status, "paid"), gte(invoices.paidOn, addDays(today, -90))))
    .orderBy(desc(invoices.paidOn));
  const log = await tx
    .select({ id: chaseLog.id, kind: chaseLog.kind, body: chaseLog.body, promisedOn: chaseLog.promisedOn, replyBy: chaseLog.replyBy, createdAt: chaseLog.createdAt, memberName: members.name })
    .from(chaseLog)
    .leftJoin(members, and(eq(members.orgId, chaseLog.orgId), eq(members.id, chaseLog.memberId)))
    .where(and(eq(chaseLog.orgId, orgId), eq(chaseLog.clientId, clientId)))
    .orderBy(desc(chaseLog.createdAt))
    .limit(200);
  const late = open.filter((i) => i.dueDate < today);
  return {
    client: { id: client.id, name: client.name, email: client.email, phone: client.phone, address: formatAddress(client.address) || null, kind: client.kind },
    company: {
      name: org.tradingName ?? org.name,
      legalName: org.name,
      logoUrl: org.logoUrl,
      brandColour: org.brandColour,
      tradingName: org.tradingName,
      address: org.contactAddress,
      email: org.contactEmail,
      phone: org.contactPhone,
      bank: org.bankAccountName && org.bankSortCode && org.bankAccountNumber ? { accountName: org.bankAccountName, sortCode: org.bankSortCode, accountNumber: org.bankAccountNumber } : null,
    },
    open,
    late,
    paid,
    log,
    oldestDays: late[0] ? daysLate(late[0].dueDate, today) : 0,
    ...standing(log, late[0]?.issueDate ?? today, today),
  };
}
export type ClientAccount = NonNullable<Awaited<ReturnType<typeof clientAccount>>>;

export async function logChase(tx: Tx, orgId: string, input: { clientId: string; kind: ChaseKind; body?: string; promisedOn?: string; memberId: string }) {
  await tx.insert(chaseLog).values({ orgId, clientId: input.clientId, kind: input.kind, body: input.body ?? null, promisedOn: input.promisedOn ?? null, memberId: input.memberId });
}

/** The letter as it would read today. Null when nothing's late. */
export function draftLetter(account: ClientAccount, to: LetterTo, signedBy: string, today = ukToday()) {
  const { client, company } = account;
  return buildLetter({
    // A homeowner is always a person, whatever's asked for.
    to: client.kind === "homeowner" ? "person" : to,
    clientKind: client.kind,
    today,
    from: { name: company.legalName, address: company.address, email: company.email, phone: company.phone },
    client: { name: client.name, address: client.address },
    invoices: account.late as OpenInvoice[],
    bank: company.bank,
    signedBy,
  });
}

/** Keep the letter that's being sent, word for word. */
export async function recordLetter(tx: Tx, orgId: string, input: { clientId: string; to: LetterTo; signedBy: string; memberId: string }, today = ukToday()): Promise<string | null> {
  const account = await clientAccount(tx, orgId, input.clientId, today);
  const letter = account && draftLetter(account, input.to, input.signedBy, today);
  if (!letter) return null;
  const [row] = await tx.insert(chaseLog).values({ orgId, clientId: input.clientId, kind: "letter", letter, replyBy: letter.replyBy, memberId: input.memberId }).returning({ id: chaseLog.id });
  return row.id;
}

export async function sentLetter(tx: Tx, orgId: string, clientId: string, chaseId: string) {
  const [row] = await tx.select({ letter: chaseLog.letter }).from(chaseLog).where(and(eq(chaseLog.orgId, orgId), eq(chaseLog.clientId, clientId), eq(chaseLog.id, chaseId), eq(chaseLog.kind, "letter")));
  return row?.letter ?? null;
}

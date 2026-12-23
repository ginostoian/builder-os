/** Snags, the client's sign-off, and retention, against real Postgres as the app role. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { HandoverError, addClientSnag, addSnag, addSnagPhoto, deleteSnag, listSnags, portalHandover, portalHandovers, projectHandover, requestHandover, setSnagStatus, signHandover, withdrawHandover } from "./handover";
import { closeDb, findOrgsWithDueRetentions, withTenant } from "./index";
import { InvoiceError, createInvoice, getInvoice, markPaid, quoteSchedule, savePaymentSettings, voidInvoice } from "./invoices";
import { decide } from "./portal";
import { createProject, deleteProject, getProject } from "./projects";
import { createQuote, getQuote, saveQuote } from "./quotes";
import { allHeldRetentions, heldRetentions, markRetentionsReminded, retentionsToRemind, setReleaseDate } from "./retentions";
import { sendQuote } from "./sending";
import { isMyJob } from "./site";
import { createWorker } from "./team";

const TODAY = "2026-12-01";
const none = { ip: null, userAgent: null };
const reason = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof HandoverError || e instanceof InvoiceError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)),
  );

async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const memberId = (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + orgId.slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
    await savePaymentSettings(tx, orgId, { bankAccountName: "Hale", bankSortCode: "123456", bankAccountNumber: "12345678", paymentTermsDays: 14, remindersEnabled: true });
    const clientId = await createClient(tx, orgId, { name: "Sarah Okafor", email: "sarah@example.com" });
    const projectId = await createProject(tx, orgId, { clientId, name: "Elm Road", status: "on_site", shareProgress: false }, memberId);
    return { orgId, memberId, clientId, projectId };
  });
}

async function acceptedQuote(orgId: string, memberId: string, clientId: string) {
  return withTenant(orgId, async (tx) => {
    const quoteId = await createQuote(tx, orgId, { clientId, title: "Kitchen" });
    const q = (await getQuote(tx, orgId, quoteId))!;
    const stages = [
      { id: randomUUID(), label: "First fix", amountKind: "percent" as const, amountValue: 5_000, dueKind: "milestone" as const },
      { id: randomUUID(), label: "Completion", amountKind: "balance" as const, dueKind: "milestone" as const },
    ];
    await saveQuote(tx, orgId, { quoteId, baseVersion: 0, ops: [{ op: "addLine", sectionId: q.sections[0].id, lineId: randomUUID(), position: 0, line: { name: "Work", qty: 1, unit: "job", ratePence: 1_000_000, markupBps: 0, noteVisible: false, kind: "normal" } }], paymentPlan: stages });
    await sendQuote(tx, orgId, { quoteId, baseVersion: (await getQuote(tx, orgId, quoteId))!.quote.version, memberId });
    await decide(tx, orgId, clientId, q.quote.number, { decision: "accepted", fullName: "Sarah", signature: "Sarah", agree: true }, none);
    return { quoteId, stages };
  });
}

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

describe("snags and sign-off", () => {
  it("runs a job from snag list to signature", async () => {
    const { orgId, memberId, clientId, projectId } = await setUp();
    const workerId = await withTenant(orgId, (tx) => createWorker(tx, orgId, { name: "Dan", kind: "employee" }));
    const snagId = await withTenant(orgId, (tx) => addSnag(tx, orgId, { projectId, title: "Touch up paint", location: "Hall", workerId }, memberId));
    // Being given a snag puts the job on their phone; fixing it takes it off.
    const mine = { workerId, memberId: randomUUID() };
    expect(await withTenant(orgId, (tx) => isMyJob(tx, orgId, mine, projectId))).toBe(true);

    const { id } = await withTenant(orgId, (tx) => requestHandover(tx, orgId, projectId, "Leave the shower a day.", memberId));
    expect(await reason(withTenant(orgId, (tx) => requestHandover(tx, orgId, projectId, undefined, memberId)))).toBe("already_asked");
    const seen = (await withTenant(orgId, (tx) => portalHandover(tx, orgId, clientId, id)))!;
    expect(seen.snapshot.outstanding).toEqual([{ title: "Touch up paint", location: "Hall" }]);

    // The client adds one, so what was on screen before can't be signed any more.
    await withTenant(orgId, (tx) => addClientSnag(tx, orgId, clientId, id, { title: "Door sticks" }));
    const sign = (contentHash: string) => withTenant(orgId, (tx) => signHandover(tx, orgId, clientId, id, { fullName: "Sarah Okafor", signature: "Sarah Okafor", contentHash }, { ip: "1.2.3.4", userAgent: "Test" }));
    expect(await reason(sign(seen.contentHash))).toBe("changed");

    await withTenant(orgId, (tx) => setSnagStatus(tx, orgId, projectId, snagId, "fixed", memberId));
    expect(await withTenant(orgId, (tx) => isMyJob(tx, orgId, mine, projectId))).toBe(false);
    const now = (await withTenant(orgId, (tx) => portalHandover(tx, orgId, clientId, id)))!;
    expect(await sign(now.contentHash)).toMatchObject({ outstanding: 1, projectName: "Elm Road" });
    expect((await withTenant(orgId, (tx) => getProject(tx, orgId, projectId)))!.project.status).toBe("snagging");

    // What they signed stays as it was, whatever happens to the list afterwards.
    const door = (await withTenant(orgId, (tx) => listSnags(tx, orgId, projectId))).find((s) => s.raisedBy === "client")!;
    await withTenant(orgId, (tx) => setSnagStatus(tx, orgId, projectId, door.id, "fixed", memberId));
    const signed = (await withTenant(orgId, (tx) => portalHandover(tx, orgId, clientId, id)))!;
    expect(signed.snapshot.outstanding).toEqual([{ title: "Door sticks", location: null }]);
    expect(signed.contentHash).toBe(now.contentHash);
    expect(await reason(sign(now.contentHash))).toBe("signed");
    expect(await reason(withTenant(orgId, (tx) => withdrawHandover(tx, orgId, projectId)))).toBe("signed");
    expect(await reason(withTenant(orgId, (tx) => addClientSnag(tx, orgId, clientId, id, { title: "Late one" })))).toBe("signed");
  });

  it("completes the project when nothing is outstanding, and lets an unsigned request be withdrawn", async () => {
    const { orgId, memberId, clientId, projectId } = await setUp();
    await withTenant(orgId, (tx) => requestHandover(tx, orgId, projectId, undefined, memberId));
    await withTenant(orgId, (tx) => withdrawHandover(tx, orgId, projectId));
    expect(await withTenant(orgId, (tx) => projectHandover(tx, orgId, projectId))).toBeNull();
    const { id } = await withTenant(orgId, (tx) => requestHandover(tx, orgId, projectId, undefined, memberId));
    const h = (await withTenant(orgId, (tx) => portalHandover(tx, orgId, clientId, id)))!;
    await withTenant(orgId, (tx) => signHandover(tx, orgId, clientId, id, { fullName: "S", signature: "S", contentHash: h.contentHash }, none));
    const p = (await withTenant(orgId, (tx) => getProject(tx, orgId, projectId)))!.project;
    expect(p.status).toBe("complete");
    expect(p.completedAt).not.toBeNull();
  });

  it("keeps each client and company to their own, and signatures undeletable", async () => {
    const { orgId, memberId, clientId, projectId } = await setUp();
    const other = await setUp();
    const { id } = await withTenant(orgId, (tx) => requestHandover(tx, orgId, projectId, undefined, memberId));
    const neighbour = await withTenant(orgId, (tx) => createClient(tx, orgId, { name: "Neighbour" }));
    expect(await withTenant(orgId, (tx) => portalHandover(tx, orgId, neighbour, id))).toBeUndefined();
    expect(await withTenant(orgId, (tx) => portalHandovers(tx, orgId, neighbour))).toEqual([]);
    expect(await withTenant(other.orgId, (tx) => portalHandover(tx, orgId, clientId, id))).toBeUndefined();
    expect(await reason(withTenant(other.orgId, (tx) => addSnag(tx, other.orgId, { projectId, title: "x" }, other.memberId)))).toBe("not_found");
    expect(await reason(withTenant(orgId, (tx) => tx.execute(sql`delete from project_handovers`)))).toBe("42501");
  });

  it("limits photos and hands back the keys to delete", async () => {
    const { orgId, memberId, projectId } = await setUp();
    const snagId = await withTenant(orgId, (tx) => addSnag(tx, orgId, { projectId, title: "Chip" }, memberId));
    for (let i = 0; i < 8; i++) await withTenant(orgId, (tx) => addSnagPhoto(tx, orgId, projectId, snagId, { key: `k${i}`, after: false }));
    expect(await reason(withTenant(orgId, (tx) => addSnagPhoto(tx, orgId, projectId, snagId, { key: "k9", after: true })))).toBe("too_many_photos");
    const second = await withTenant(orgId, (tx) => addSnag(tx, orgId, { projectId, title: "Dent" }, memberId));
    await withTenant(orgId, (tx) => addSnagPhoto(tx, orgId, projectId, second, { key: "dent", after: false }));
    expect(await withTenant(orgId, (tx) => deleteSnag(tx, orgId, projectId, snagId))).toHaveLength(8);
    expect(await withTenant(orgId, (tx) => deleteProject(tx, orgId, projectId))).toEqual(["dent"]);
  });
});

describe("retention", () => {
  it("comes off the invoice, is remembered, and is invoiced once", async () => {
    const { orgId, memberId, clientId } = await setUp();
    const { quoteId, stages } = await acceptedQuote(orgId, memberId, clientId);
    const raise = (input: object) => withTenant(orgId, (tx) => createInvoice(tx, orgId, { quoteId, memberId, ...input }, TODAY));
    expect(await reason(raise({ stageId: stages[0].id, holdBack: { rateBps: 500, releaseOn: [TODAY] } }))).toBe("bad_release_date");
    // £6,000 inc. VAT, less 5%.
    const first = await raise({ stageId: stages[0].id, holdBack: { rateBps: 500, releaseOn: ["2027-01-15", "2027-06-01"] } });
    expect(first.totalPence).toBe(570_000);
    const inv = (await withTenant(orgId, (tx) => getInvoice(tx, orgId, first.id)))!;
    expect(inv.snapshot.lines!.at(-1)).toEqual({ description: "Less 5% retention", net: -25_000, vat: -5_000, total: -30_000 });

    const held = await withTenant(orgId, (tx) => heldRetentions(tx, orgId, quoteId));
    expect(held.map((h) => [h.releaseOn, h.totalPence])).toEqual([["2027-01-15", 15_000], ["2027-06-01", 15_000]]);
    await withTenant(orgId, (tx) => markPaid(tx, orgId, first.id, TODAY));
    expect((await withTenant(orgId, (tx) => quoteSchedule(tx, orgId, quoteId)))![0].invoice).toMatchObject({ status: "paid", heldPence: 30_000 });

    // Reminded once, from the day it's due; moving the date asks again.
    expect(await findOrgsWithDueRetentions("2027-01-14")).not.toContain(orgId);
    expect(await findOrgsWithDueRetentions("2027-01-15")).toContain(orgId);
    const due = await withTenant(orgId, (tx) => retentionsToRemind(tx, orgId, "2027-01-15"));
    expect(due.map((d) => d.id)).toEqual([held[0].id]);
    await withTenant(orgId, (tx) => markRetentionsReminded(tx, orgId, [held[0].id]));
    expect(await findOrgsWithDueRetentions("2027-01-15")).not.toContain(orgId);
    await withTenant(orgId, (tx) => setReleaseDate(tx, orgId, quoteId, [held[0].id], "2027-02-01"));
    expect(await findOrgsWithDueRetentions("2027-02-01")).toContain(orgId);

    const release = await raise({ retentionIds: [held[0].id] });
    expect(release.totalPence).toBe(15_000);
    expect(release.snapshot.description).toBe("Retention release: INV-0001: Kitchen (Q-0001)");
    expect(await reason(raise({ retentionIds: [held[0].id] }))).toBe("unknown_retention");
    expect(await withTenant(orgId, (tx) => allHeldRetentions(tx, orgId))).toHaveLength(1);
    // Voiding the release puts the money back on the list.
    await withTenant(orgId, (tx) => voidInvoice(tx, orgId, release.id));
    expect(await withTenant(orgId, (tx) => allHeldRetentions(tx, orgId))).toHaveLength(2);
    const again = await raise({ retentionIds: held.map((h) => h.id) });
    await withTenant(orgId, (tx) => markPaid(tx, orgId, again.id, TODAY));
    expect((await withTenant(orgId, (tx) => quoteSchedule(tx, orgId, quoteId)))![0].invoice!.heldPence).toBe(0);
    expect(await reason(withTenant(orgId, (tx) => tx.execute(sql`update retentions set net_pence = 1`)))).toBe("42501");
  });

  it("forgets what was held on an invoice that's voided", async () => {
    const { orgId, memberId, clientId } = await setUp();
    const { quoteId, stages } = await acceptedQuote(orgId, memberId, clientId);
    const inv = await withTenant(orgId, (tx) => createInvoice(tx, orgId, { quoteId, memberId, stageId: stages[0].id, holdBack: { rateBps: 300, releaseOn: ["2027-06-01"] } }, TODAY));
    await withTenant(orgId, (tx) => voidInvoice(tx, orgId, inv.id));
    expect(await withTenant(orgId, (tx) => heldRetentions(tx, orgId, quoteId))).toEqual([]);
  });
});

/** Contracts: filled in from the job, frozen when sent, signed once, and kept apart between companies. */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { ContractDoc } from "@/core/contracts/doc";
import { appUrl } from "@/test/db-urls";
import { CancelError, cancelContract, cancelRights, contractCancellation, contractStanding } from "./cancellations";
import { createClient } from "./clients";
import { ContractError, acceptedQuotes, addContractTemplate, askForChange, contractTemplateList, createContract, deleteContract, getContract, getContractTemplate, listContracts, portalContract, portalContracts, saveContract, saveContractTemplate, sendContract, setContractQuote, signContract, templateFromContract, withdrawContract } from "./contracts";
import { closeDb, withTenant, type Tx } from "./index";
import { decide } from "./portal";
import { ProjectError, createProject, createProjectFromQuote, deleteProject, updateProject } from "./projects";
import { createQuote, getQuote, saveQuote } from "./quotes";
import { contractVersions, contracts, organizations } from "./schema";
import { sendQuote } from "./sending";

const reason = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof ContractError || e instanceof ProjectError || e instanceof CancelError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)));
const evidence = { ip: "203.0.113.7", userAgent: "test" };
const address = { line1: "14 Elm Road", town: "Leeds", postcode: "LS2 2BB" };

async function setUp({ startEarly = false } = {}) {
  const orgId = randomUUID();
  const run = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(orgId, fn);
  return run(async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    await tx.update(organizations).set({ contactAddress: "1 Yard Lane, Leeds", contactEmail: "jo@hale.test", contactPhone: "0113 496 0000" }).where(eq(organizations.id, orgId));
    const memberId = (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
    const sarah = await createClient(tx, orgId, { name: "Sarah Okafor", address });
    const tom = await createClient(tx, orgId, { name: "Tom", address });
    const accepted = async (clientId: string, title: string) => {
      const quoteId = await createQuote(tx, orgId, { clientId, title });
      const draft = (await getQuote(tx, orgId, quoteId))!;
      const sectionId = draft.sections[0].id;
      await saveQuote(tx, orgId, {
        quoteId,
        baseVersion: draft.quote.version,
        ops: [{ op: "addLine", sectionId, lineId: randomUUID(), position: 0, line: { kind: "normal", name: "Strip out", qty: 1, unit: "job", ratePence: 100_000, markupBps: 0, note: null, noteVisible: false } }] as never,
      });
      const sent = await sendQuote(tx, orgId, { quoteId, baseVersion: (await getQuote(tx, orgId, quoteId))!.quote.version, memberId });
      const number = sent.snapshot.quote.number;
      await decide(tx, orgId, clientId, number, { decision: "accepted", fullName: "S", signature: "S", agree: true, startEarly }, evidence);
      return { quoteId, number };
    };
    const quote = await accepted(sarah, "Kitchen");
    const projectId = await createProjectFromQuote(tx, orgId, { quoteId: quote.quoteId, tasksFromLines: false, startDate: "2027-02-01" }, memberId);
    await tx.execute(sql`update projects set end_date = '2027-03-26' where id = ${projectId}`);
    return { orgId, run, memberId, sarah, tom, quote, projectId };
  });
}
type Org = Awaited<ReturnType<typeof setUp>>;
const fill = (doc: ContractDoc) => JSON.parse(JSON.stringify(doc).replace(/\[[A-Za-z][^\]"{}]*\]/g, "agreed")) as ContractDoc;
const make = (o: Org, from = "ready:homeowner") => o.run((tx) => createContract(tx, o.orgId, { projectId: o.projectId, from }, o.memberId));
const get = (o: Org, id: string) => o.run(async (tx) => (await getContract(tx, o.orgId, id, o.memberId))!);
const signer = { fullName: "Jo Hale", signature: "J Hale" };
async function sent(o: Org) {
  const id = await make(o);
  const c = await get(o, id);
  const revision = await o.run((tx) => saveContract(tx, o.orgId, { id, revision: c.revision, title: "Our contract", doc: fill(c.doc) }));
  const r = await o.run((tx) => sendContract(tx, o.orgId, { id, revision, ...signer }, o.memberId));
  return { id, revision, ...r };
}
const seen = async (o: Org, id: string) => (await o.run((tx) => portalContract(tx, o.orgId, o.sarah, id)))!;
const sign = async (o: Org, id: string, startEarly = false) => {
  const v = await seen(o, id);
  return o.run((tx) => signContract(tx, o.orgId, o.sarah, id, { fullName: "Sarah Okafor", signature: "S Okafor", contentHash: v.contentHash, startEarly }, evidence));
};

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("fills in the client, the job and the quote, and won't send with anything missing", async () => {
  const o = await setUp();
  const id = await make(o);
  const c = await get(o, id);
  expect(c.quoteId).toBe(o.quote.quoteId);
  expect(c.values).toMatchObject({ "client.name": "Sarah Okafor", "price.total": "£1,200.00", "project.start": "1 February 2027", "company.email": "jo@hale.test" });
  expect(c.blocks.scope!.sections.at(-1)!.lines.at(-1)!.name).toBe("Strip out");
  const e = await o.run((tx) => sendContract(tx, o.orgId, { id, revision: 1, ...signer }, o.memberId)).catch((x) => x);
  expect(e).toMatchObject({ reason: "not_ready" });
  expect(e.problems.length).toBeGreaterThan(0);
  expect(await o.run((tx) => portalContracts(tx, o.orgId, o.sarah))).toEqual([]);
});

it("freezes what's sent, and only one save wins", async () => {
  const o = await setUp();
  const s = await sent(o);
  expect(await reason(o.run((tx) => saveContract(tx, o.orgId, { id: s.id, revision: s.revision, title: "x", doc: { v: 1, numbered: false, content: [] } })))).toBe("locked");
  await o.run((tx) => tx.execute(sql`update clients set name = 'Someone Else' where id = ${o.sarah}`));
  expect((await seen(o, s.id)).snapshot.values["client.name"]).toBe("Sarah Okafor");
  // Only what the contract shows is kept.
  expect((await seen(o, s.id)).snapshot.values["client.email"]).toBeNull();
  // Nobody can reword it, whatever they run.
  const reword = (set: Partial<typeof contractVersions.$inferInsert>) => reason(o.run((tx) => tx.update(contractVersions).set(set).where(eq(contractVersions.id, s.versionId))));
  expect(await reword({ contentHash: "a".repeat(64) })).toBe("42501");
  expect(await reason(o.run((tx) => tx.delete(contractVersions).where(eq(contractVersions.id, s.versionId))))).toBe("42501");
  await sign(o, s.id);
  expect(await reword({ signature: "Forged" })).toBe("42501");
  expect(await reword({ withdrawnAt: new Date() })).toBe("42501");

  const other = await make(o);
  const c = await get(o, other);
  await o.run((tx) => saveContract(tx, o.orgId, { id: other, revision: 1, title: "A", doc: c.doc }));
  expect(await reason(o.run((tx) => saveContract(tx, o.orgId, { id: other, revision: 1, title: "B", doc: c.doc })))).toBe("conflict");
});

it("goes back for a change, and the client signs exactly the new version", async () => {
  const o = await setUp();
  const s = await sent(o);
  const before = await seen(o, s.id);
  await o.run((tx) => askForChange(tx, o.orgId, o.sarah, s.id, "Start a week later please"));
  expect(await get(o, s.id)).toMatchObject({ status: "change_asked", version: { changeNote: "Start a week later please" } });
  await o.run((tx) => withdrawContract(tx, o.orgId, s.id));
  expect(await get(o, s.id)).toMatchObject({ status: "draft", version: { changeNote: "Start a week later please" } });
  expect(await o.run((tx) => portalContract(tx, o.orgId, o.sarah, s.id))).toBeNull();
  await o.run((tx) => updateProject(tx, o.orgId, o.projectId, { name: "Kitchen", clientId: o.sarah, status: "booked", startDate: "2027-02-08", endDate: "2027-04-02", shareProgress: true } as never));
  await o.run((tx) => sendContract(tx, o.orgId, { id: s.id, revision: s.revision, ...signer }, o.memberId));
  const old = { fullName: "S", signature: "S", contentHash: before.contentHash, startEarly: false };
  expect(await reason(o.run((tx) => signContract(tx, o.orgId, o.sarah, s.id, old, evidence)))).toBe("changed");
  expect(await reason(o.run((tx) => signContract(tx, o.orgId, o.tom, s.id, old, evidence)))).toBe("not_found");
  await sign(o, s.id);
  expect(await reason(sign(o, s.id))).toBe("signed");
  const done = await get(o, s.id);
  expect(done.status).toBe("signed");
  expect(done.version).toMatchObject({ versionNo: 2, fullName: "Sarah Okafor", startEarly: false });
  expect(done.version!.snapshot.values["project.start"]).toBe("8 February 2027");
  for (const act of [() => o.run((tx) => withdrawContract(tx, o.orgId, s.id)), () => o.run((tx) => deleteContract(tx, o.orgId, s.id))]) expect(await reason(act())).toBe("signed");
  expect(await reason(o.run((tx) => deleteProject(tx, o.orgId, o.projectId)))).toBe("contract_signed");
  expect(await o.run((tx) => listContracts(tx, o.orgId, { projectId: o.projectId }))).toMatchObject([{ status: "signed", clientName: "Sarah Okafor" }]);
});

it("runs the 14 days from the contract, once it's signed", async () => {
  const o = await setUp({ startEarly: true });
  // Long after accepting the quote, too late to cancel that...
  const day = 86_400_000;
  const later = (n: number) => new Date(Date.now() + n * day);
  const cancel = (now: Date) => o.run((tx) => cancelContract(tx, o.orgId, { quoteId: o.quote.quoteId }, { fullName: "Sarah", clientId: o.sarah, ...evidence }, now));
  expect(await o.run((tx) => cancelRights(tx, o.orgId, o.quote.quoteId))).toMatchObject({ startEarly: true });
  expect(await reason(cancel(later(20)))).toBe("too_late");
  // ...but signing the contract starts a new period, with a new answer about starting early.
  const s = await sent(o);
  expect(s.snapshot.blocks.cancellation?.online).toBe(true);
  await sign(o, s.id, false);
  const signedAt = (await get(o, s.id)).version!.signedAt!;
  expect(await o.run((tx) => contractStanding(tx, o.orgId, o.quote.quoteId))).toMatchObject({ acceptedAt: signedAt, startEarly: false });
  expect(await reason(cancel(later(5)))).toBe("ok");
  expect(await o.run((tx) => contractCancellation(tx, o.orgId, o.quote.quoteId))).toMatchObject({ startEarly: false });
  expect((await seen(o, s.id)).quoteStatus).toBe("cancelled");
});

it("can't be signed once the quote is cancelled, or by the old client when the job changes hands", async () => {
  const o = await setUp();
  const s = await sent(o);
  await o.run((tx) => cancelContract(tx, o.orgId, { quoteId: o.quote.quoteId }, { fullName: "Sarah", memberId: o.memberId }));
  expect(await reason(sign(o, s.id))).toBe("off");
  // A cancelled quote no longer fills in the draft.
  await o.run((tx) => withdrawContract(tx, o.orgId, s.id));
  expect((await get(o, s.id)).facts.quote).toBeNull();

  const b = await setUp();
  const t = await sent(b);
  await b.run((tx) => updateProject(tx, b.orgId, b.projectId, { name: "Kitchen", clientId: b.tom, status: "booked", shareProgress: true } as never));
  expect(await b.run((tx) => portalContract(tx, b.orgId, b.sarah, t.id))).toBeNull();
  expect((await get(b, t.id)).status).toBe("draft");
});

it("never uses another client's quote", async () => {
  const o = await setUp();
  const toms = await o.run((tx) => acceptedQuotes(tx, o.orgId, o.tom));
  expect(toms).toEqual([]);
  const projectId = await o.run((tx) => createProject(tx, o.orgId, { name: "Tom's", clientId: o.tom, status: "booked", shareProgress: false } as never, o.memberId));
  const id = await o.run((tx) => createContract(tx, o.orgId, { projectId, from: "blank" }, o.memberId));
  expect((await get(o, id)).quoteId).toBeNull();
  expect(await reason(o.run((tx) => setContractQuote(tx, o.orgId, id, o.quote.quoteId)))).toBe("bad_quote");
  await o.run((tx) => deleteContract(tx, o.orgId, id));
  expect(await o.run((tx) => listContracts(tx, o.orgId, { projectId }))).toEqual([]);
});

it("saves templates, and starts contracts from them", async () => {
  const o = await setUp();
  const id = await make(o, "ready:business");
  const templateId = await o.run((tx) => templateFromContract(tx, o.orgId, { contractId: id, name: "Ours" }, o.memberId));
  const t = (await o.run((tx) => getContractTemplate(tx, o.orgId, templateId)))!;
  await o.run((tx) => saveContractTemplate(tx, o.orgId, { id: templateId, revision: 1, title: "Ours v2", kind: "homeowner", doc: t.doc }));
  expect(await reason(o.run((tx) => saveContractTemplate(tx, o.orgId, { id: templateId, revision: 1, title: "x", kind: "homeowner", doc: t.doc })))).toBe("conflict");
  expect(await get(o, await make(o, `template:${templateId}`))).toMatchObject({ title: "Ours v2", kind: "homeowner", doc: t.doc });
});

it("keeps companies apart", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const s = await sent(a);
  const templateId = await a.run((tx) => addContractTemplate(tx, a.orgId, { name: "A's", kind: "homeowner", doc: { v: 1, numbered: false, content: [] } }, a.memberId));
  // Even naming the other company's id, from inside your own.
  for (const org of [a.orgId, b.orgId]) {
    expect(await b.run((tx) => getContract(tx, org, s.id, b.memberId))).toBeNull();
    expect(await b.run((tx) => portalContract(tx, org, a.sarah, s.id))).toBeNull();
    expect(await b.run((tx) => getContractTemplate(tx, org, templateId))).toBeNull();
    expect(await reason(b.run((tx) => withdrawContract(tx, org, s.id)))).toBe("not_found");
  }
  expect(await b.run((tx) => contractTemplateList(tx, a.orgId))).toEqual([]);
  expect(await reason(make(b, `template:${templateId}`))).toBe("not_found");
  expect(await reason(b.run((tx) => createContract(tx, b.orgId, { projectId: a.projectId, from: "blank" }, b.memberId)))).toBe("not_found");
  expect(await reason(b.run((tx) => tx.insert(contracts).values({ orgId: b.orgId, projectId: a.projectId, title: "x", kind: "homeowner", doc: { v: 1, numbered: false, content: [] } })))).toBe("23503");
});

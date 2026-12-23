/** Safety documents: issuing versions, who has to sign, and signatures that can't be changed. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { closeDb, withTenant } from "./index";
import { listNotifications } from "./notifications";
import { addTask, createProject } from "./projects";
import { SafetyError, createSafetyDocument, deleteSafetyDocument, getSafetyDocument, getSafetyIssue, issueSafetyDocument, projectSafety, safetyForWorker, safetyToCopy, saveSafetyDocument, signSafetyIssue } from "./safety";
import { createWorker } from "./team";

const reason = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof SafetyError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)),
  );

async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const member = async (name: string, role: string) => (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, ${role}, ${name}) returning id`))[0].id;
    const memberId = await member("Jo", "admin");
    const danLogin = await member("Dan", "employee");
    const clientId = await createClient(tx, orgId, { name: "Sarah Okafor" });
    const projectId = await createProject(tx, orgId, { clientId, name: "Elm Road", status: "booked", shareProgress: false }, memberId);
    const dan = await createWorker(tx, orgId, { name: "Dan", kind: "employee" });
    await tx.execute(sql`update workers set member_id = ${danLogin} where id = ${dan}`);
    await addTask(tx, orgId, { projectId, title: "Strip out", status: "todo", workerId: dan }, memberId);
    return { orgId, memberId, danLogin, clientId, projectId, dan, me: { id: memberId, name: "Jo" } };
  });
}

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("issues, signs, and asks again when it changes", async () => {
  const o = await setUp();
  const run = <T>(fn: Parameters<typeof withTenant<T>>[1]) => withTenant(o.orgId, fn);
  const id = await run((tx) => createSafetyDocument(tx, o.orgId, { projectId: o.projectId, kind: "rams", job: "bathroom" }, o.memberId));
  expect(await reason(run((tx) => issueSafetyDocument(tx, o.orgId, id, o.me)))).toBe("not_ready");
  const draft = (await run((tx) => getSafetyDocument(tx, o.orgId, id)))!;
  const ready = { ...draft.content, sections: draft.content.sections.map((s) => ({ ...s, body: s.body || "First aider: Dan. A&E: BS2 8HW" })) };
  await run((tx) => saveSafetyDocument(tx, o.orgId, id, draft.title, ready));
  expect(await run((tx) => safetyForWorker(tx, o.orgId, o.projectId, o.dan))).toEqual([]);

  const first = await run((tx) => issueSafetyDocument(tx, o.orgId, id, o.me));
  expect((await run((tx) => listNotifications(tx, o.orgId, o.danLogin))).items[0]).toMatchObject({ kind: "safety_to_sign", href: `/m/safety/${first.id}` });
  expect(await reason(run((tx) => issueSafetyDocument(tx, o.orgId, id, o.me)))).toBe("unchanged");
  expect((await run((tx) => projectSafety(tx, o.orgId, o.projectId)))[0].issue).toMatchObject({ version: 1, changed: false, signed: [], waiting: ["Dan"] });

  const dan = { workerId: o.dan, memberId: o.danLogin, fullName: "Dan Smith" };
  await run((tx) => signSafetyIssue(tx, o.orgId, { issueId: first.id, ...dan }));
  expect(await reason(run((tx) => signSafetyIssue(tx, o.orgId, { issueId: first.id, ...dan })))).toBe("already_signed");
  // Two subcontractors on Dan's phone.
  for (const fullName of ["Al", "Bo"]) await run((tx) => signSafetyIssue(tx, o.orgId, { issueId: first.id, workerId: null, memberId: o.danLogin, fullName, company: "Sparks Ltd" }));
  expect((await run((tx) => projectSafety(tx, o.orgId, o.projectId)))[0].issue).toMatchObject({ waiting: [], signed: [{ fullName: "Dan Smith" }, { fullName: "Al", company: "Sparks Ltd" }, { fullName: "Bo" }] });

  await run((tx) => saveSafetyDocument(tx, o.orgId, id, draft.title, { ...ready, steps: ["Different"] }));
  expect((await run((tx) => projectSafety(tx, o.orgId, o.projectId)))[0].issue!.changed).toBe(true);
  // What was signed hasn't moved.
  expect((await run((tx) => getSafetyIssue(tx, o.orgId, first.id)))!.snapshot.content.steps).toEqual(ready.steps);
  const second = await run((tx) => issueSafetyDocument(tx, o.orgId, id, o.me));
  expect(await reason(run((tx) => signSafetyIssue(tx, o.orgId, { issueId: first.id, ...dan })))).toBe("superseded");
  expect(await run((tx) => safetyForWorker(tx, o.orgId, o.projectId, o.dan))).toMatchObject([{ id: second.id, signed: false }]);

  expect(await reason(run((tx) => deleteSafetyDocument(tx, o.orgId, id)))).toBe("issued");
  expect(await reason(run((tx) => tx.execute(sql`delete from safety_signatures`)))).toBe("42501");
  expect(await reason(run((tx) => tx.execute(sql`update safety_issues set version = 9`)))).toBe("42501");
});

it("keeps companies apart and lets a draft go", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await withTenant(a.orgId, (tx) => createSafetyDocument(tx, a.orgId, { projectId: a.projectId, kind: "cpp", job: "loft" }, a.memberId));
  expect(await withTenant(b.orgId, (tx) => getSafetyDocument(tx, a.orgId, id))).toBeUndefined();
  expect(await reason(withTenant(b.orgId, (tx) => createSafetyDocument(tx, b.orgId, { projectId: b.projectId, kind: "cpp", job: "loft", copyFrom: id }, b.memberId)))).toBe("not_found");
  const next = await withTenant(a.orgId, (tx) => createProject(tx, a.orgId, { clientId: a.clientId, name: "Oak Lane", status: "booked", shareProgress: false }, a.memberId));
  expect(await withTenant(a.orgId, (tx) => safetyToCopy(tx, a.orgId, next))).toMatchObject([{ id }]);
  await withTenant(a.orgId, (tx) => deleteSafetyDocument(tx, a.orgId, id));
  expect(await withTenant(a.orgId, (tx) => projectSafety(tx, a.orgId, a.projectId))).toEqual([]);
});

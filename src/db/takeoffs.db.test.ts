/** Takeoffs against real Postgres: saving, drawings in parts, sending to quotes and updating them, what clients see, and keeping companies apart. */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { emptyTakeoff, newItem, newKey, type TakeoffDoc } from "@/core/takeoff/doc";
import { quoteSections, type MarkupPage } from "@/core/takeoff/quote";
import { scaleFromRatio } from "@/core/takeoff/measure";
import { STARTER_SETS } from "@/core/takeoff/sets";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { closeDb, withTenant, type Tx } from "./index";
import { createProjectFromQuote, updateProject } from "./projects";
import { QuoteError, createQuote, duplicateQuote, getQuote, saveQuote } from "./quotes";
import { takeoffFiles, takeoffs } from "./schema";
import { latestVersion, sendQuote } from "./sending";
import { createService } from "./services";
import {
  TakeoffError,
  addDrawingPart,
  copyTakeoff,
  createTakeoff,
  deleteTakeoff,
  detachPages,
  getDrawing,
  getTakeoff,
  listSets,
  listTakeoffs,
  quotesWithTakeoff,
  saveSet,
  saveTakeoff,
  sendTakeoffToQuote,
  startDrawing,
  takeoffsOnQuote,
  updateTakeoffDetails,
} from "./takeoffs";

const reason = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof TakeoffError || e instanceof QuoteError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)),
  );

async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const memberId = (
      await tx.execute<{ id: string }>(
        sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`,
      )
    )[0].id;
    const sarah = await createClient(tx, orgId, { name: "Sarah" });
    const tom = await createClient(tx, orgId, { name: "Tom" });
    const run = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(orgId, fn);
    const takeoff = (clientId: string | null = null, projectId: string | null = null) => run((t) => createTakeoff(t, orgId, { name: "Extension", clientId, projectId }, memberId));
    return { orgId, memberId, sarah, tom, run, takeoff };
  });
}
/** One 4 × 3 m floor at 1:50, priced two ways. */
function sample(fileId: string, serviceId: string | null, w = 4): TakeoffDoc {
  const u = 1000 / scaleFromRatio(50).mm;
  const floor = newItem("area", "Kitchen floor", 0, {
    section: "Kitchen",
    shapes: [
      {
        id: newKey(),
        sheetId: "s",
        points: [
          { x: 0, y: 0 },
          { x: w * u, y: 0 },
          { x: w * u, y: 3 * u },
          { x: 0, y: 3 * u },
        ],
        holes: [],
        closed: false,
        check: false,
      },
    ],
  });
  floor.lines = [
    { id: "a", name: "Floor tiles", unit: "m²", measure: "area", per: 1, every: 1, waste: 10, roundUp: false, serviceId },
    { id: "b", name: "Adhesive", unit: "bag", measure: "area", per: 1, every: 4, waste: 0, roundUp: true, serviceId: null },
  ];
  return { ...emptyTakeoff(), sheets: [{ id: "s", name: "Ground", fileId, page: 1, w: 2384, h: 1684, scale: scaleFromRatio(50), check: null, prev: null }], items: [floor] };
}
const page = (orgId: string): MarkupPage => ({ key: `orgs/${orgId}/takeoffs/${randomUUID()}.jpg`, name: "Ground", w: 2000, h: 1400 });

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("saves, refuses to overwrite someone else's save, and lists by project, client and search", async () => {
  const o = await setUp();
  const id = await o.takeoff(o.sarah);
  const doc = sample(randomUUID(), null);
  expect(await o.run((tx) => saveTakeoff(tx, o.orgId, { takeoffId: id, revision: 1, doc }))).toBe(2);
  expect(await reason(o.run((tx) => saveTakeoff(tx, o.orgId, { takeoffId: id, revision: 1, doc })))).toBe("conflict");
  expect((await o.run((tx) => getTakeoff(tx, o.orgId, id)))!.content).toEqual(doc);
  const { takeoffs: found } = await o.run((tx) => listTakeoffs(tx, o.orgId, { search: "sara" }));
  expect(found).toMatchObject([{ id, drawings: 1, items: 1, clientName: "Sarah" }]);
  expect((await o.run((tx) => listTakeoffs(tx, o.orgId, { clientId: o.tom }))).takeoffs).toEqual([]);
  expect(await reason(o.run((tx) => updateTakeoffDetails(tx, o.orgId, id, { name: "X", projectId: null, clientId: randomUUID() })))).toBe("bad_link");
});

it("stores a drawing in parts, in order, and shares them with a copy until neither needs them", async () => {
  const o = await setUp();
  const id = await o.takeoff();
  const { fileId } = await o.run((tx) => startDrawing(tx, o.orgId, { takeoffId: id, name: "Plans.pdf", bytes: 5_000_000 }));
  const [a, b] = ["a", "b"].map((k) => `orgs/${o.orgId}/takeoffs/${k.repeat(20)}.part`);
  await o.run((tx) => addDrawingPart(tx, o.orgId, fileId, 0, a, "application/pdf", false));
  expect(await reason(o.run((tx) => addDrawingPart(tx, o.orgId, fileId, 0, a, null, false)))).toBe("upload");
  await o.run((tx) => addDrawingPart(tx, o.orgId, fileId, 1, b, null, true));
  expect(await reason(o.run((tx) => addDrawingPart(tx, o.orgId, fileId, 2, b, null, true)))).toBe("upload");
  expect(await o.run((tx) => getDrawing(tx, o.orgId, fileId))).toMatchObject({ ready: true, mime: "application/pdf", parts: [a, b] });

  const copy = await o.run((tx) => copyTakeoff(tx, o.orgId, { takeoffId: id, name: "Copy", doc: sample(fileId, null) }, o.memberId));
  const copied = (await o.run((tx) => getTakeoff(tx, o.orgId, copy)))!.content.sheets[0].fileId;
  expect(copied).not.toBe(fileId);
  expect((await o.run((tx) => getDrawing(tx, o.orgId, copied)))!.takeoffId).toBe(copy);
  expect(await o.run((tx) => deleteTakeoff(tx, o.orgId, id))).toEqual([]);
  expect(await o.run((tx) => deleteTakeoff(tx, o.orgId, copy))).toEqual([a, b]);
});

it("clears out drawings nobody used, but never one still on the takeoff", async () => {
  const o = await setUp();
  const id = await o.takeoff();
  const start = () => o.run((tx) => startDrawing(tx, o.orgId, { takeoffId: id, name: "a.pdf", bytes: 10 }));
  const [used, unused] = [(await start()).fileId, (await start()).fileId];
  const key = `orgs/${o.orgId}/takeoffs/${"c".repeat(20)}.part`;
  await o.run((tx) => addDrawingPart(tx, o.orgId, unused, 0, key, "application/pdf", true));
  await o.run((tx) => saveTakeoff(tx, o.orgId, { takeoffId: id, revision: 1, doc: sample(used, null) }));
  await o.run((tx) =>
    tx
      .update(takeoffFiles)
      .set({ createdAt: new Date(Date.now() - 2 * 86_400_000) })
      .where(eq(takeoffFiles.orgId, o.orgId)),
  );
  expect((await start()).stale).toEqual([key]);
  expect(await o.run((tx) => getDrawing(tx, o.orgId, used))).not.toBeNull();
  expect(await o.run((tx) => getDrawing(tx, o.orgId, unused))).toBeNull();
});

it("prices a quote from the library, then updates only the quantities when the drawing changes", async () => {
  const o = await setUp();
  const service = await o.run((tx) =>
    createService(tx, o.orgId, { kind: "service", category: "Tiling", name: "Floor tiles", unit: "m²", ratePence: 6_000, defaultMarkupBps: 2_500, description: "Porcelain" }),
  );
  const id = await o.takeoff();
  const send = (w: number, more: object = {}, extra?: (d: TakeoffDoc) => void) => {
    const doc = sample(randomUUID(), service, w);
    extra?.(doc);
    return o.run((tx) =>
      sendTakeoffToQuote(tx, o.orgId, { takeoffId: id, target: { clientId: o.sarah, title: "Extension" }, sections: quoteSections(doc), update: false, pages: null, ...more }),
    );
  };
  const first = await send(4);
  expect(first).toMatchObject({ added: 2, updated: 0 });
  const read = () => o.run((tx) => getQuote(tx, o.orgId, first.quoteId)).then((q) => q!);
  let q = await read();
  expect(q.sections.map((s) => [s.name, s.lines.map((l) => [l.name, l.qty, l.ratePence, l.markupBps])])).toEqual([
    [
      "Kitchen",
      [
        ["Floor tiles", 13.2, 6_000, 2_500],
        ["Adhesive", 3, 0, 0],
      ],
    ],
  ]);
  // The takeoff is Sarah's now.
  expect((await o.run((tx) => getTakeoff(tx, o.orgId, id)))!.clientId).toBe(o.sarah);

  // Someone prices the adhesive on the quote.
  const [tiles, glue] = q.sections[0].lines;
  await o.run((tx) =>
    saveQuote(tx, o.orgId, { quoteId: first.quoteId, baseVersion: q.quote.version, ops: [{ op: "updateLine", lineId: glue.id, change: { field: "ratePence", value: 1_800 } }] }),
  );
  const target = { target: { quoteId: first.quoteId }, update: true };
  const again = await send(5, target, (d) => d.items[0].lines.push({ ...d.items[0].lines[1], id: "c", name: "Grout" }));
  expect(again).toMatchObject({ added: 1, updated: 2, gone: [] });
  q = await read();
  expect(q.sections).toHaveLength(1);
  expect(q.sections[0].lines.map((l) => [l.name, l.qty, l.ratePence])).toEqual([
    ["Floor tiles", 16.5, 6_000],
    ["Adhesive", 4, 1_800],
    ["Grout", 4, 0],
  ]);
  expect(q.sections[0].lines[0].id).toBe(tiles.id);

  // Deleting a line on the quote is a decision: an update doesn't bring it back. Work no longer measured is named, not removed.
  await o.run((tx) => saveQuote(tx, o.orgId, { quoteId: first.quoteId, baseVersion: q.quote.version, ops: [{ op: "removeLine", lineId: tiles.id }] }));
  expect(await send(5, target)).toMatchObject({ added: 0, updated: 0, gone: ["Grout"] });
  expect((await read()).sections[0].lines.map((l) => l.name)).toEqual(["Adhesive", "Grout"]);
  // Asked to add them again, it does.
  expect(await send(5, { ...target, update: false })).toMatchObject({ added: 2 });
});

it("shows the client the marked-up drawing only when attached, and keeps what was sent", async () => {
  const o = await setUp();
  const id = await o.takeoff(o.sarah);
  const sections = quoteSections(sample(randomUUID(), null));
  const [one, two] = [page(o.orgId), page(o.orgId)];
  const put = (pages: MarkupPage[] | null, quoteId: string) =>
    o.run((tx) => sendTakeoffToQuote(tx, o.orgId, { takeoffId: id, target: { quoteId }, sections: [], update: false, pages }));
  const { quoteId } = await o.run((tx) => sendTakeoffToQuote(tx, o.orgId, { takeoffId: id, target: { clientId: o.sarah, title: "Job" }, sections, update: false, pages: null }));
  expect((await o.run((tx) => takeoffsOnQuote(tx, o.orgId, quoteId)))[0].pages).toEqual([]);
  await put([one], quoteId);
  expect((await put([two], quoteId)).stale).toEqual([one.key]);
  // Attaching a drawing on its own doesn't forget which lines came from the takeoff.
  expect((await o.run((tx) => quotesWithTakeoff(tx, o.orgId, id)))[0]).toMatchObject({ id: quoteId, sent: 2, pages: 1 });
  expect(await reason(put([{ ...one, key: `orgs/${randomUUID()}/takeoffs/${"x".repeat(20)}.jpg` }], quoteId))).toBe("bad_page");

  const version = async () => (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!.quote.version;
  await o.run(async (tx) => sendQuote(tx, o.orgId, { quoteId, baseVersion: (await getQuote(tx, o.orgId, quoteId))!.quote.version, memberId: o.memberId }));
  expect(await version()).toBeGreaterThan(0);
  const sent = (await o.run((tx) => latestVersion(tx, o.orgId, quoteId)))!;
  expect(sent.snapshot.drawings).toEqual([{ id, name: "Extension", pages: [two] }]);
  expect(await reason(put([], quoteId))).toBe("not_editable");
  expect(await reason(o.run((tx) => detachPages(tx, o.orgId, quoteId, id)))).toBe("not_editable");

  // A copy of the quote has the drawing too. Taking it off there keeps the picture the client was sent.
  const copy = await o.run((tx) => duplicateQuote(tx, o.orgId, quoteId));
  expect((await o.run((tx) => takeoffsOnQuote(tx, o.orgId, copy)))[0].pages).toEqual([two]);
  expect(await o.run((tx) => detachPages(tx, o.orgId, copy, id))).toEqual([]);
  expect(await o.run((tx) => deleteTakeoff(tx, o.orgId, id))).toEqual([]);
});

it("never puts one client's drawings on another's quote", async () => {
  const o = await setUp();
  const id = await o.takeoff(o.sarah);
  const toms = await o.run((tx) => createQuote(tx, o.orgId, { clientId: o.tom, title: "Tom's" }));
  expect(await reason(o.run((tx) => sendTakeoffToQuote(tx, o.orgId, { takeoffId: id, target: { quoteId: toms }, sections: [], update: false, pages: [page(o.orgId)] })))).toBe(
    "takeoff_client",
  );
  // Moved to another client after being attached: sending is refused too.
  const { quoteId } = await o.run((tx) =>
    sendTakeoffToQuote(tx, o.orgId, {
      takeoffId: id,
      target: { clientId: o.sarah, title: "Job" },
      sections: quoteSections(sample(randomUUID(), null)),
      update: false,
      pages: [page(o.orgId)],
    }),
  );
  await o.run((tx) => updateTakeoffDetails(tx, o.orgId, id, { name: "X", projectId: null, clientId: o.tom }));
  expect(await reason(o.run(async (tx) => sendQuote(tx, o.orgId, { quoteId, baseVersion: (await getQuote(tx, o.orgId, quoteId))!.quote.version, memberId: o.memberId })))).toBe(
    "takeoff_client",
  );
});

it("follows its quote onto the project, and the project to its client", async () => {
  const o = await setUp();
  const id = await o.takeoff();
  const { quoteId } = await o.run((tx) =>
    sendTakeoffToQuote(tx, o.orgId, {
      takeoffId: id,
      target: { clientId: o.sarah, title: "Job" },
      sections: quoteSections(sample(randomUUID(), null)),
      update: false,
      pages: null,
    }),
  );
  await o.run(async (tx) => {
    const { versionId } = await sendQuote(tx, o.orgId, { quoteId, baseVersion: (await getQuote(tx, o.orgId, quoteId))!.quote.version, memberId: o.memberId });
    await tx.execute(
      sql`insert into quote_decisions (org_id, quote_id, version_id, decision, full_name, signature, content_hash) values (${o.orgId}, ${quoteId}, ${versionId}, 'accepted', 'S', 'S', ${"a".repeat(64)})`,
    );
    await tx.execute(sql`update quotes set status = 'accepted' where id = ${quoteId}`);
  });
  const projectId = await o.run((tx) => createProjectFromQuote(tx, o.orgId, { quoteId, tasksFromLines: false } as never, o.memberId));
  expect((await o.run((tx) => getTakeoff(tx, o.orgId, id)))!.projectId).toBe(projectId);
  await o.run((tx) => updateProject(tx, o.orgId, projectId, { name: "Job", clientId: o.tom, status: "on_site", shareProgress: false } as never));
  expect((await o.run((tx) => getTakeoff(tx, o.orgId, id)))!.clientId).toBe(o.tom);
});

it("keeps a company's own sets, replacing one saved under the same name", async () => {
  const o = await setUp();
  const { name, kind, lines } = STARTER_SETS[0];
  const id = await o.run((tx) => saveSet(tx, o.orgId, { name, kind, lines }));
  expect(await o.run((tx) => saveSet(tx, o.orgId, { name: name.toUpperCase(), kind, lines: lines.slice(0, 1) }))).toBe(id);
  expect(await o.run((tx) => listSets(tx, o.orgId))).toMatchObject([{ id, kind, lines: [lines[0]] }]);
});

it("keeps companies apart", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await a.takeoff();
  const { fileId } = await a.run((tx) => startDrawing(tx, a.orgId, { takeoffId: id, name: "a.pdf", bytes: 10 }));
  await a.run((tx) => saveSet(tx, a.orgId, { name: "S", kind: "area", lines: STARTER_SETS[4].lines }));
  // Even asking with the other company's id.
  for (const org of [a.orgId, b.orgId]) {
    expect(await b.run((tx) => getTakeoff(tx, org, id))).toBeNull();
    expect(await b.run((tx) => getDrawing(tx, org, fileId))).toBeNull();
    expect(await b.run((tx) => listSets(tx, org))).toEqual([]);
    expect(await reason(b.run((tx) => startDrawing(tx, org, { takeoffId: id, name: "x", bytes: 1 })))).toBe("not_found");
    expect(await reason(b.run((tx) => deleteTakeoff(tx, org, id)))).toBe("not_found");
  }
  expect(await reason(b.run((tx) => tx.insert(takeoffFiles).values({ orgId: b.orgId, takeoffId: id, name: "x", bytes: 1 })))).toBe("23503");
  expect(await reason(b.run((tx) => tx.insert(takeoffs).values({ orgId: a.orgId, name: "x", content: emptyTakeoff() })))).toBe("42501");
});

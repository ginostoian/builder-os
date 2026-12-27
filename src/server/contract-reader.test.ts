import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fieldsIn, inlineText, textBlocks } from "@/core/contracts/doc";
import { aiConfig, firstJson } from "./ai";
import { readContract, wordBlocks } from "./contract-reader";

vi.mock("server-only", () => ({}));

/** A stored (uncompressed) zip, enough for a small Word file. */
function zip(files: Record<string, string>) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const local: Buffer[] = [];
  const dir: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name);
    const d = Buffer.from(text);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc(d), 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc(d), 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    local.push(h, n, d); dir.push(c, n); at += 30 + n.length + d.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...local, ...dir, e]);
}
const para = (text: string, bold = false) => `<w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const docx = (body: string) =>
  zip({
    "[Content_Types].xml": `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/document.xml": `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  });
const file = (b: Buffer | string, name = "a.docx") => new File([new Uint8Array(Buffer.from(b))], name);
const SAMPLE = docx(para("Payment", true) + para("Sarah Okafor will pay Hale Ltd ________ within 7 days. Call 0113 496 0000.") + `<w:tbl><w:tr><w:tc>${para("Start: 1 May 2026")}</w:tc></w:tr></w:tbl>`);

beforeEach(() => {
  for (const k of ["AI_API_KEY", "AI_MODEL", "AI_BASE_URL", "AI_VISION_MODEL"]) vi.stubEnv(k, "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads a Word document without any AI", async () => {
  const r = await readContract(file(SAMPLE));
  if (!r.ok) throw new Error(r.message);
  expect(r.reading.read).toBe("none");
  expect(r.reading.doc.content[0].type).toBe("heading");
  expect(textBlocks(r.reading.doc).map((b) => inlineText(b.content))).toEqual(["Payment", "Sarah Okafor will pay Hale Ltd [fill in] within 7 days. Call 0113 496 0000.", "Start: 1 May 2026"]);
});

it("asks the AI, moves to the next model when one is over its limit, and keeps the wording", async () => {
  vi.stubEnv("AI_API_KEY", "k");
  vi.stubEnv("AI_MODEL", "first, second");
  vi.stubEnv("AI_BASE_URL", "https://ai.test/v1/");
  const seen: { model: string; url: string; body: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    seen.push({ model: body.model, url, body: String(init.body) });
    if (body.model === "first") return new Response("", { status: 429 });
    return Response.json({ choices: [{ message: { content: 'Here you go:\n```json\n{"headings":[],"fields":[{"line":1,"text":"Sarah Okafor","field":"client.name"},{"line":1,"text":"[fill in]","field":"price.total"}],"kind":"homeowner"}\n```' } }] });
  });
  const r = await readContract(file(SAMPLE));
  if (!r.ok) throw new Error(r.message);
  expect(seen.map((s) => s.model)).toEqual(["first", "second"]);
  expect(seen[0].url).toBe("https://ai.test/v1/chat/completions");
  expect(seen[0].body).not.toContain("496");
  expect(r.reading).toMatchObject({ read: "all", kind: "homeowner", found: ["client.name", "price.total"] });
  expect(fieldsIn(r.reading.doc)).toEqual(["client.name", "price.total"]);
  expect(inlineText(textBlocks(r.reading.doc)[1].content, { "client.name": "Sarah Okafor", "price.total": "[fill in]" })).toContain("Sarah Okafor will pay Hale Ltd [fill in] within 7 days");
});

it("still gives them their contract when the AI turns us away", async () => {
  vi.stubEnv("AI_API_KEY", "k");
  vi.stubGlobal("fetch", async () => new Response("", { status: 401 }));
  const r = await readContract(file(SAMPLE));
  expect(r.ok && r.reading.read).toBe("none");
});

it("says what to do with files it can't read", async () => {
  const message = async (f: File | null) => { const r = await readContract(f); return r.ok ? "ok" : r.message; };
  expect(await message(null)).toMatch(/Choose a file/);
  expect(await message(file(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0])))).toMatch(/\.docx/);
  expect(await message(file("hello"))).toMatch(/Word document/);
  expect(await message(file(zip({ "xl/workbook.xml": "x" })))).toMatch(/isn't a Word document/);
  expect(await message(file("%PDF-1.7 nonsense"))).toMatch(/couldn't read/);
  expect(await message(file(Buffer.from([0xff, 0xd8, 0xff, 0xe0])))).toMatch(/photos/);
});

it("keeps Word's headings, numbering and bold", () => {
  const run = (value: string, isBold = false) => ({ type: "run", isBold, children: [{ type: "text", value }] });
  const b = wordBlocks({ type: "document", children: [
    { type: "paragraph", styleName: "Title", children: [run("Contract")] },
    { type: "paragraph", styleName: "heading 1", numbering: { isOrdered: true, level: "0" }, children: [run("Payment")] },
    { type: "paragraph", numbering: { isOrdered: false, level: "1" }, children: [run("Pay "), run("on time", true)] },
  ] });
  expect(b).toMatchObject([{ heading: 3 }, { heading: 2, numberedHeading: true }, { list: { ordered: false, level: 1 }, runs: [{ text: "Pay " }, { text: "on time", marks: [{ type: "bold" }] }] }]);
});

it("reads settings and untidy JSON", () => {
  expect(aiConfig({})).toBeNull();
  expect(aiConfig({ AI_API_KEY: "k" })!.models.length).toBeGreaterThan(1);
  expect(firstJson('x {bad} {"a":"}\\"","b":[1]} y')).toEqual({ a: '}"', b: [1] });
  expect(firstJson("none")).toBeUndefined();
});

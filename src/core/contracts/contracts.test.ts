import { describe, expect, it } from "vitest";
import { blockData, blocksAvailable, contractText, contractValues, type ContractFacts, type ContractSnapshot } from "./contract";
import { cleanDoc, fieldsIn, findBlanks, hasBlock, inlineText, problemsWith, textBlocks, type ContractDoc } from "./doc";
import { applyReading, blocksToDoc, isHeadingLine, linesToBlocks, readerChunks, readingSchema, redact } from "./import";
import { READY_MADE } from "./templates";

const facts = (over: Partial<ContractFacts> = {}): ContractFacts => ({
  company: { name: "Hale & Sons Ltd", tradingName: "Hale Builders", logoUrl: null, brandColour: null, address: "1 Yard Lane\nLeeds LS1 1AA", email: "jo@hale.test", phone: "0113 496 0000", vatNumber: null, termsDays: 14 },
  client: { id: "c", name: "Sarah Okafor", kind: "homeowner", email: null, phone: null, address: { line1: "14 Elm Road", town: "Leeds", postcode: "LS2 2BB" } },
  project: { id: "p", name: "Kitchen", siteAddress: null, startDate: "2027-02-01", endDate: "2027-03-26" },
  quote: {
    versionId: "v",
    acceptedAt: new Date("2027-01-05T10:00:00Z"),
    snapshot: {
      sections: [{ id: "s", name: "Prep", total: 100_000, lines: [{ id: "l", name: "Strip out", kind: "normal", qty: 1, unit: "job", unitPrice: 100_000, total: 100_000, note: null }] }],
      totals: { net: 100_000, vat: 20_000, total: 120_000 },
      paymentPlan: [{ id: "a", label: "Deposit", amount: 20_000, dueKind: "on_acceptance", dueDate: null }],
      quote: { number: 7, ref: "Q-0007", title: "Kitchen", siteAddress: null },
    } as unknown as NonNullable<ContractFacts["quote"]>["snapshot"],
  },
  ...over,
});
const p = (text: string) => ({ type: "paragraph" as const, content: [{ type: "text" as const, text }] });

describe("the document", () => {
  it("keeps only what a contract can hold", () => {
    const doc = cleanDoc({
      numbered: true,
      content: [
        { type: "heading", attrs: { level: 9, onclick: "x" }, content: [{ type: "text", text: "Pay\u0000ment", marks: [{ type: "link", attrs: { href: "javascript:x" } }, { type: "bold" }] }] },
        { type: "image", attrs: { src: "x" } },
        { type: "paragraph", content: [{ type: "field", attrs: { key: "client.name" } }, { type: "field", attrs: { key: "__proto__" } }] },
        { type: "quoteBlock", attrs: { key: "scope" } },
        { type: "quoteBlock", attrs: { key: "toString" } },
        { type: "bulletList", content: [{ type: "listItem", content: [{ type: "bulletList", content: [{ type: "listItem", content: [p("deep")] }] }] }] },
      ],
    })!;
    expect(doc.content.map((b) => b.type)).toEqual(["heading", "paragraph", "quoteBlock", "bulletList"]);
    expect(doc.content[0]).toEqual({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Payment", marks: [{ type: "bold" }] }] });
    expect(fieldsIn(doc)).toEqual(["client.name"]);
    expect(cleanDoc(doc)).toEqual(doc);
    expect(cleanDoc(null)).toBeNull();
    expect(cleanDoc({ content: [p("a".repeat(300_000))] })).toBeNull();
  });
});

describe("the ready-made contracts", () => {
  it.each(["homeowner", "business"] as const)("%s: valid, and complete once the blanks are filled in", (kind) => {
    const doc = READY_MADE[kind].build();
    expect(cleanDoc(doc)).toEqual(doc);
    // No detail was misspelt and left as {text}.
    expect(textBlocks(doc).map((b) => inlineText(b.content)).join("\n")).not.toMatch(/[{}]|\*\*/);
    const f = facts();
    const problems = problemsWith(doc, contractValues(f), blocksAvailable(blockData(f)));
    expect(problems.every((x) => x.kind === "blank")).toBe(true);
    expect(problems.length).toBeGreaterThan(0);
    expect(hasBlock(doc, "cancellation")).toBe(kind === "homeowner");
  });
  it("says what's missing when the job isn't ready", () => {
    const f = facts({ quote: null, company: { ...facts().company, address: null, email: null } });
    const problems = problemsWith(READY_MADE.homeowner.build(), contractValues(f), blocksAvailable(blockData(f))).filter((x) => x.kind !== "blank");
    expect(problems.map((x) => ("key" in x ? x.key : ""))).toEqual(["company.name", "company.address", "quote.ref", "price.total", "price.net", "price.vat", "company.email", "scope", "payments", "cancellation"].filter((k) => k !== "company.name"));
  });
});

it("fills in the job, using the legal name, and the site address from the client if there's no other", () => {
  const v = contractValues(facts());
  expect(v["company.name"]).toBe("Hale & Sons Ltd (trading as Hale Builders)");
  expect(v["company.address"]).toBe("1 Yard Lane, Leeds LS1 1AA");
  expect(v["project.address"]).toContain("14 Elm Road");
  expect(v["price.total"]).toBe("£1,200.00");
});

it("writes the whole contract out as text for the client to keep", () => {
  const f = facts();
  const s: ContractSnapshot = {
    v: 1, title: "Building contract", versionNo: 1, company: f.company, client: { name: "Sarah Okafor" }, project: { name: "Kitchen" }, quote: { number: 7, ref: "Q-0007", title: "Kitchen" },
    doc: { v: 1, numbered: true, content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "The work" }] }, { type: "quoteBlock", attrs: { key: "scope" } }, { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Paying" }] }, { type: "quoteBlock", attrs: { key: "payments" } }, { type: "bulletList", content: [{ type: "listItem", content: [p("Be tidy")] }] }, { type: "quoteBlock", attrs: { key: "cancellation" } }] },
    values: contractValues(f), blocks: blockData(f), signedBy: { fullName: "Jo Hale", signature: "J Hale", date: "2027-01-06" },
  };
  const text = contractText(s, { fullName: "Sarah Okafor", signature: "S Okafor", at: new Date("2027-01-07T10:00:00Z"), startEarly: "Start early", ref: "abc" });
  for (const part of ["1. The work", "2. Paying", "Strip out (1 job): £1,000.00", "Total: £1,200.00", "Deposit: £200.00 (When you sign)", "- Be tidy", "Cancellation form", "J Hale (Jo Hale), 6 January 2027", 'They also asked: "Start early"']) expect(text).toContain(part);
});

describe("reading a contract they already have", () => {
  it("joins the lines of a PDF into clauses, and drops page furniture", () => {
    const pages = ["Hale Ltd Terms\n1. The work\nWe will carry out all of the work that is described in the quotation dated\n1 May 2026 with reasonable care and skill.\n• Keep the site tidy\n• Take our rubbish away\nPage 1 of 3", "Hale Ltd Terms\n2. PAYMENT\nThe client shall pay .......... within seven days.\nPage 2 of 3", "Hale Ltd Terms\nSigned\nPage 3 of 3"];
    const doc = blocksToDoc(linesToBlocks(pages))!;
    expect(doc.content.map((b) => b.type)).toEqual(["heading", "paragraph", "bulletList", "heading", "paragraph", "paragraph"]);
    expect(textBlocks(doc).map((b) => inlineText(b.content))).toContain("We will carry out all of the work that is described in the quotation dated 1 May 2026 with reasonable care and skill.");
    expect(findBlanks(doc)).toEqual(["[fill in]"]);
    expect(doc.numbered).toBe(false);
  });
  it("tells headings from sentences", () => {
    expect(isHeadingLine("4. Payment terms")).toBe(2);
    expect(isHeadingLine("DISPUTES")).toBe(2);
    expect(isHeadingLine("4. You must pay us within seven days.")).toBeUndefined();
    expect(isHeadingLine("We start on Monday")).toBeUndefined();
  });

  const doc: ContractDoc = { v: 1, numbered: false, content: [p("PARTIES"), p("Between Hale Ltd and Sarah Hall of 14 Elm Road."), { type: "paragraph", content: [{ type: "text", text: "Sarah " }, { type: "text", text: "Hall", marks: [{ type: "bold" }] }, { type: "text", text: " shall pay £12,000. Hallam is elsewhere." }] }, p("Pay in 7 days.")] };
  it("swaps in details, and never changes any other word", () => {
    const { doc: out, found } = applyReading(
      doc,
      readingSchema.parse({
        headings: [0, 3, 99],
        fields: [
          { line: 1, text: "Sarah Hall", field: "client.name" },
          { line: 2, text: "£12,000", field: "price.total" },
          { line: 3, text: "Pay in 30 days", field: "company.terms" }, // not what it says
          { line: 1, text: "Hale Ltd", field: "made.up" },
          { line: 1 },
        ],
      }),
    );
    expect(found).toEqual(["client.name", "price.total"]);
    const original = { "client.name": "Sarah Hall", "price.total": "£12,000" };
    expect(textBlocks(out).map((b) => inlineText(b.content, original))).toEqual(textBlocks(doc).map((b) => inlineText(b.content)));
    // The same name is swapped again in the next clause, even across bold, but not inside another word.
    expect(fieldsIn({ ...out, content: [out.content[2]] })).toEqual(["client.name", "price.total"]);
    expect(out.content[0].type).toBe("heading");
  });
  it("survives an answer that isn't what was asked for", () => {
    expect(readingSchema.parse({ headings: "no", fields: { a: 1 }, kind: "alien" })).toEqual({ headings: [], fields: [], kind: null });
  });
  it("doesn't send contact or bank details", () => {
    const sent = redact("Call 0113 496 0000 or +44 7700 900123, jo@hale.test. Sort code 12-34-56, account 12345678. IBAN GB29 NWBK 6016 1331 9268 19. Price £12,000 on 1 May 2026.");
    for (const secret of ["496", "900123", "hale.test", "12-34-56", "12345678", "6016"]) expect(sent).not.toContain(secret);
    expect(sent).toContain("£12,000 on 1 May 2026");
  });
  it("splits a long contract into pieces, keeping line numbers", () => {
    const long: ContractDoc = { v: 1, numbered: false, content: Array.from({ length: 50 }, (_, i) => p(`Clause ${i} ${"x".repeat(400)}`)) };
    const chunks = readerChunks(long);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 9_000)).toBe(true);
    expect(chunks.join("").match(/^\d+: /gm)).toHaveLength(50);
  });
});

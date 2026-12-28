import { describe, expect, it } from "vitest";
import { CLIENT_TEMPLATE, clientKeys, planClientImport, type ClientImportPlan } from "./client-import";

const ok = (p: ClientImportPlan) => {
  if (!p.ok) throw new Error(p.error);
  return p;
};
const plan = (text: string, have: string[] = []) => ok(planClientImport(text, new Set(have)));

describe("client import", () => {
  it("reads its own template", () => {
    const p = plan(CLIENT_TEMPLATE);
    expect(p.counts).toEqual({ new: 2, duplicate: 0, error: 0 });
    expect(p.ignoredColumns).toEqual([]);
    expect(p.rows[0]).toMatchObject({ status: "new", moved: [], value: { name: "Sarah Hale", kind: "homeowner", address: { line1: "14 Elm Road", town: "Leeds", postcode: "LS8 2AB" } } });
    expect(p.rows[1]).toMatchObject({ value: { kind: "business", address: { line2: "Unit 4" } } });
  });
  it("understands other apps' headings, and tidies postcodes", () => {
    const p = plan("First Name,Surname,Mobile,Street Address,City,Post Code,Colour\nSam,Lee,07700 900000,1 High St,Bath,ba11aa,red");
    expect(p.ignoredColumns).toEqual(["Colour"]);
    expect(p.rows[0]).toMatchObject({ value: { name: "Sam Lee", phone: "07700 900000", address: { postcode: "BA1 1AA" } } });
  });
  it("puts anything it can't use in the notes instead of losing it", () => {
    const [r] = plan("name,email,phone,address,notes\nJo,not-an-email,call the office,Somewhere,VIP").rows;
    expect(r).toMatchObject({ status: "new", moved: ["email", "phone", "address"] });
    if (r.status !== "new") throw new Error();
    expect(r.value.notes).toBe("VIP\nEmail: not-an-email\nPhone: call the office\nAddress: Somewhere");
    expect(r.value.email).toBeUndefined();
  });
  it("skips people already there, and repeats in the file", () => {
    const have = clientKeys({ name: "Jo Bell", email: "jo@example.com", postcode: "LS1 1AA" });
    const p = plan("name,email,address,town,postcode\nJoanna,JO@example.com,,,\njo bell,,2 A St,Leeds,ls11aa\nNew,n@example.com,,,\nNew again,n@example.com,,,\n,x@example.com,,,", have);
    expect(p.rows.map((r) => r.status)).toEqual(["duplicate", "duplicate", "new", "duplicate", "error"]);
  });
  it("refuses a file with no names", () => {
    expect(planClientImport("email,phone\na@b.com,1", new Set())).toMatchObject({ ok: false });
    expect(planClientImport("name\n", new Set())).toMatchObject({ ok: false });
  });
});

import { describe, expect, it } from "vitest";
import { handoverStatement, splitRetention } from "./handover";

describe("retention", () => {
  const lines = [{ net: 100_001, vat: 20_000 }, { net: -1, vat: 0 }];
  it("holds back a share of the net and the VAT", () => {
    expect(splitRetention(lines, { rateBps: 500, releaseOn: ["2027-06-01"] })).toEqual([{ net: 5_000, vat: 1_000, reverseChargeVat: 0, releaseOn: "2027-06-01" }]);
  });
  it("splits into two halves that add up, earliest first", () => {
    const h = splitRetention([{ net: 1_005, vat: 201 }], { rateBps: 5_000, releaseOn: ["2027-06-01", "2027-01-01"] });
    expect(h.map((x) => x.releaseOn)).toEqual(["2027-01-01", "2027-06-01"]);
    expect(h[0].net + h[1].net).toBe(503);
    expect(h[0].vat + h[1].vat).toBe(101);
  });
  it("holds nothing back from a credit", () => {
    expect(splitRetention([{ net: -500, vat: -100 }], { rateBps: 500, releaseOn: ["2027-06-01"] })).toEqual([]);
  });
});

it("says exactly what's being signed", () => {
  const base = { company: "Hale & Sons", project: { name: "Elm Road", siteAddress: null } };
  expect(handoverStatement({ ...base, outstanding: [] })).toBe("I've looked over the work at Elm Road and I'm happy that Hale & Sons has finished it.");
  expect(handoverStatement({ ...base, outstanding: [{ title: "a", location: null }, { title: "b", location: null }] })).toContain("apart from the 2 items listed");
});

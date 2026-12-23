import { describe, expect, it } from "vitest";
import { bandOf, buildLetter, nextStep, statutoryClaim, type OpenInvoice } from "./chasing";
import { logChaseInput } from "./schemas";

const inv = (over: Partial<OpenInvoice> = {}): OpenInvoice => ({ number: 7, issueDate: "2026-07-18", dueDate: "2026-08-01", totalPence: 1_000_000, description: "Deposit: Kitchen (Q-0003)", quoteTitle: "Kitchen", quoteRef: "Q-0003", ...over });
const base = {
  today: "2026-11-09",
  from: { name: "Hale Ltd", address: "Unit 4", email: null, phone: "0113 496 0000" },
  client: { name: "Acme Ltd", address: "1 High St" },
  bank: null,
  signedBy: "Jo",
};

describe("late payment", () => {
  it("sorts debts by age", () => {
    expect(["2026-11-09", "2026-11-08", "2026-10-10", "2026-10-09", "2026-09-10", "2026-08-11", "2026-08-10"].map((d) => bandOf(d, "2026-11-09"))).toEqual([null, 0, 0, 1, 1, 2, 3]);
  });

  it("works out statutory interest from the day after it was due, and the fixed sum", () => {
    // 100 days at 11.75% on £10,000, and £100 compensation.
    const c = statutoryClaim([inv(), inv({ number: 8, dueDate: "2026-12-01" })], "2026-11-09");
    expect(c.lines).toHaveLength(1);
    expect(c).toMatchObject({ amount: 1_000_000, interest: 32_192, compensation: 10_000, total: 1_042_192, estimated: false });
  });

  it("gives a company 14 days, with interest", () => {
    const l = buildLetter({ ...base, to: "company", clientKind: "business", invoices: [inv()] })!;
    expect(l).toMatchObject({ replyBy: "2026-11-23", totals: { amount: 1_000_000, interest: 32_192, compensation: 10_000, total: 1_042_192 } });
    expect(l.paragraphs.join(" ")).toContain("£3.22 a day");
    expect(l.paragraphs.join(" ")).not.toContain("Reply Form");
  });

  it("gives a person 30 days and the protocol's forms, and never charges a homeowner statutory interest", () => {
    const l = buildLetter({ ...base, to: "person", clientKind: "homeowner", invoices: [inv()] })!;
    expect(l).toMatchObject({ replyBy: "2026-12-09", totals: { interest: 0, compensation: 0, total: 1_000_000 } });
    expect(l.paragraphs.join(" ")).toContain("Reply Form");
    expect(l.paragraphs.join(" ")).not.toContain("Late Payment of Commercial Debts");
    expect(l.enclosures).toHaveLength(3);
    // A sole trader is a person for the protocol, but still a business for interest.
    expect(buildLetter({ ...base, to: "person", clientKind: "business", invoices: [inv()] })!.totals.interest).toBe(32_192);
  });

  it("has nothing to claim until something's late", () => {
    expect(buildLetter({ ...base, to: "company", clientKind: "business", invoices: [inv({ dueDate: "2026-11-09" })] })).toBeNull();
  });

  it("suggests the next step", () => {
    const o = { oldestDays: 3, brokenPromise: false, promisedOn: null, letterReplyBy: null, today: "2026-11-09" };
    expect(nextStep(o)).toMatch(/friendly call/);
    expect(nextStep({ ...o, oldestDays: 45 })).toMatch(/letter before action/);
    expect(nextStep({ ...o, promisedOn: "2026-11-12" })).toMatch(/Promised by/);
    expect(nextStep({ ...o, promisedOn: "2026-11-01", brokenPromise: true })).toMatch(/missed the date/);
    expect(nextStep({ ...o, letterReplyBy: "2026-11-08" })).toMatch(/court claim/);
  });

  it("needs a date for a promise, and only for a promise", () => {
    const clientId = "0190a0b0-0000-7000-8000-000000000001";
    expect(logChaseInput.safeParse({ clientId, kind: "promise" }).success).toBe(false);
    expect(logChaseInput.safeParse({ clientId, kind: "call", promisedOn: "2026-11-10" }).success).toBe(false);
    expect(logChaseInput.safeParse({ clientId, kind: "promise", promisedOn: "2026-11-10" }).success).toBe(true);
  });
});

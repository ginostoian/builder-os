import { describe, expect, it } from "vitest";
import { canStillCancel, cancelBy, cancellationForm, cancellationNotice, refundBy, startFrom } from "./cancellation";
import { parseClientForm } from "./clients";
import { buildSnapshot, canonicalJson } from "./quote-snapshot";

const contact = { address: "Unit 4\nMill Lane\nLeeds LS1 1AA", email: "office@hale.example", phone: "0113 496 0000" };

describe("the 14-day right to cancel", () => {
  it("ends 14 days after the day of signing, by the UK calendar", () => {
    const signed = new Date("2026-06-01T09:00:00Z");
    expect(cancelBy(signed)).toBe("2026-06-15");
    expect(startFrom(signed)).toBe("2026-06-16");
    expect(canStillCancel(signed, new Date("2026-06-15T22:59:00Z"))).toBe(true);
    expect(canStillCancel(signed, new Date("2026-06-15T23:00:00Z"))).toBe(false);
    // 23:30 UTC in summer is already the next day in the UK.
    expect(cancelBy(new Date("2026-06-01T23:30:00Z"))).toBe("2026-06-16");
    expect(refundBy(new Date("2026-06-10T09:00:00Z"))).toBe("2026-06-24");
  });

  it("says who to tell and by when, and fills in the form", () => {
    const text = cancellationNotice("Hale & Sons", contact, new Date("2026-06-01T09:00:00Z")).map((n) => n.body).join("\n");
    expect(text).toContain("the end of 15 June 2026");
    expect(text).toContain("Hale & Sons, Unit 4, Mill Lane, Leeds LS1 1AA, 0113 496 0000, office@hale.example");
    expect(cancellationForm("Hale & Sons", contact, { ref: "Q-0007", title: "Kitchen" }, "Sarah")).toContain("Kitchen (Q-0007)");
  });

  it("is part of what's signed, and leaves quotes without it unchanged", () => {
    const input = {
      company: { name: "Hale", tradingName: null, vatNumber: null, logoUrl: null, brandColour: null, terms: null },
      clientName: "Sarah",
      quote: { number: 7, title: "Kitchen", siteAddress: null, validUntil: null, vatRateBps: 2000 },
      versionNo: 1,
      paymentPlan: [{ id: "p1", label: "Done", amountKind: "balance" as const, dueKind: "milestone" as const }],
      sections: [],
    };
    expect("cancellation" in buildSnapshot(input)).toBe(false);
    expect(canonicalJson(buildSnapshot({ ...input, cancellation: contact }))).toContain("Mill Lane");
  });

  it("treats a client as a homeowner unless told otherwise, and reverse charge clients as businesses", () => {
    const kind = (fields: Record<string, string>) => {
      const f = new FormData();
      for (const [k, v] of Object.entries({ name: "Sarah", ...fields })) f.set(k, v);
      const r = parseClientForm(f);
      return r.ok ? r.value.kind : null;
    };
    expect(kind({})).toBe("homeowner");
    expect(kind({ kind: "business" })).toBe("business");
    expect(kind({ kind: "homeowner", reverseCharge: "on" })).toBe("business");
  });
});

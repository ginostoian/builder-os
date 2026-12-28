import { describe, expect, it } from "vitest";
import { MAGNET_INFO, MAGNETS, SERIES, magnetRequestInput, sourceOf } from "./magnets";
import { hasResult, profitCheck, type ProfitCheckInput } from "./profit-check";

const blank: ProfitCheckInput = {
  turnoverPence: null, jobs: null, markupPct: null, overheadsPence: null, goalPct: null, extrasPerJob: null, extraPence: null, returnDaysPerJob: null, dayPence: null,
  writtenOffPence: null, overduePence: null, quotesPerMonth: null, quoteHours: null, winPct: null, extrasSigned: null, stagePayments: null, taxPot: null,
};

describe("profit check", () => {
  it("adds up only what was typed, biggest first", () => {
    const r = profitCheck({ ...blank, turnoverPence: 300_000_00, jobs: 12, extrasPerJob: 2, extraPence: 250_00, returnDaysPerJob: 1.5, dayPence: 274_00, writtenOffPence: 1_500_00 });
    expect(r.leaks.map((l) => [l.id, l.pence])).toEqual([["extras", 6_000_00], ["returns", 4_932_00], ["unpaid", 1_500_00]]);
    expect(r.totalPence).toBe(12_432_00);
    expect(r.totalPct).toBeCloseTo(4.144);
    expect(r.leaks[0]!.working).toBe("12 jobs × 2 unbilled extras × £250");
  });

  it("works out what the markup leaves, and what it needs to be", () => {
    // £250,000 of cost at 20% is £300,000; £40,000 of overheads leaves £10,000.
    const p = profitCheck({ ...blank, turnoverPence: 300_000_00, markupPct: 20, overheadsPence: 40_000_00, goalPct: 10 }).pricing!;
    expect(p.leftPence).toBe(10_000_00);
    expect(p.leftPct).toBeCloseTo(3.333);
    expect(p.neededMarkupPct).toBeCloseTo(28.889);
    expect(p.gapPence).toBe(22_222_22);
    // Charging that markup really does leave 10%.
    const price = 250_000_00 * (1 + p.neededMarkupPct / 100);
    expect((price - 250_000_00 - 40_000_00) / price).toBeCloseTo(0.1);
    expect(profitCheck({ ...blank, turnoverPence: 300_000_00, markupPct: 60, overheadsPence: 40_000_00, goalPct: 10 }).pricing!.gapPence).toBe(0);
  });

  it("never guesses what's missing", () => {
    const r = profitCheck(blank);
    expect(r).toMatchObject({ leaks: [], totalPence: 0, totalPct: null, pricing: null, lostQuoteHours: null });
    expect(r.skipped).toHaveLength(5);
    expect(hasResult(r)).toBe(false);
    // "None" is an answer.
    expect(profitCheck({ ...blank, extrasPerJob: 0 }).leaks).toEqual([{ id: "extras", pence: 0, working: "You bill every extra." }]);
  });

  it("counts hours on quotes that didn't win", () => {
    expect(profitCheck({ ...blank, quotesPerMonth: 6, quoteHours: 4, winPct: 33.3333 }).lostQuoteHours).toBe(192);
  });
});

describe("downloads", () => {
  it("each has four follow-up emails over about two weeks, with buttons to our own pages", () => {
    for (const id of MAGNETS.filter((m) => m !== "newsletter")) {
      expect(SERIES[id]).toHaveLength(4);
      expect(SERIES[id].reduce((s, e) => s + e.afterDays, 0)).toBe(14);
      for (const e of SERIES[id]) {
        expect(e.button.path).toMatch(/^\/[a-z]/);
        expect(e.subject.length).toBeLessThan(60);
        expect(e.paragraphs.join(" ")).not.toMatch(/[—–]/);
      }
      expect(MAGNET_INFO[id].button).toBeTruthy();
    }
    expect(SERIES.newsletter).toEqual([]);
  });

  it("needs answers for the check, and only for the check", () => {
    const base = { email: "A@Example.com", tips: false };
    expect(magnetRequestInput.parse({ ...base, magnet: "pricing-guide" }).email).toBe("a@example.com");
    expect(magnetRequestInput.safeParse({ ...base, magnet: "profit-leak-check" }).success).toBe(false);
    expect(magnetRequestInput.safeParse({ ...base, magnet: "profit-leak-check", answers: blank }).success).toBe(true);
    expect(magnetRequestInput.safeParse({ ...base, magnet: "pricing-guide", answers: blank }).success).toBe(false);
    expect(magnetRequestInput.safeParse({ ...base, magnet: "pricing-guide", firstName: "Win <a>" }).success).toBe(false);
  });

  it("reads where someone came from", () => {
    expect(sourceOf("/blog/How-To-Price/")).toBe("blog/how-to-price");
    expect(sourceOf("https://evil.example")).toBeUndefined();
    expect(sourceOf(null)).toBeUndefined();
  });
});

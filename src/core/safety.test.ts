import { describe, expect, it } from "vitest";
import { HAZARD_LIBRARY, SAFETY_JOBS, SAFETY_KINDS, copySafetyContent, issueProblems, needsF10, newSafetyContent, riskBand, riskScore, safetyContent } from "./safety";

const seed = { company: "Hale & Sons", client: "Sarah", lead: "Dan", startOn: "1 March 2027", dueOn: null };

describe("templates", () => {
  it("are valid for every kind of job, and always cover asbestos, power and fire", () => {
    for (const kind of SAFETY_KINDS)
      for (const job of SAFETY_JOBS) {
        const c = newSafetyContent(kind, job.key, seed);
        expect(safetyContent.parse(c)).toEqual(c);
        const titles = c.hazards.map((h) => h.title);
        expect(new Set(titles).size).toBe(titles.length);
        expect(titles).toEqual(expect.arrayContaining(["Asbestos", "Electric shock and hidden cables", "Fire and getting out"]));
      }
  });
  it("bring every risk down, never up, and never leave one high", () => {
    for (const h of HAZARD_LIBRARY) {
      expect(riskScore(h.residualLikelihood, h.residualSeverity)).toBeLessThan(riskScore(h.likelihood, h.severity));
      expect(riskBand(riskScore(h.residualLikelihood, h.residualSeverity))).not.toBe("high");
    }
  });
  it("can't be issued until the site's own details are in", () => {
    const c = newSafetyContent("cpp", "bathroom", seed);
    expect(issueProblems("cpp", c)).toEqual(["Fill in “Toilets, washing and breaks”.", "Fill in “First aid, fire and emergencies”."]);
    const done = { ...c, sections: c.sections.map((s) => ({ ...s, body: s.body || "Done" })) };
    expect(issueProblems("cpp", done)).toEqual([]);
    expect(issueProblems("cpp", { ...done, hazards: [{ ...done.hazards[0], residualLikelihood: 5, residualSeverity: 5 }] })[0]).toContain("Still high risk");
    expect(issueProblems("cpp", { ...done, hazards: [] })).toEqual(["Add at least one hazard."]);
  });
  it("don't carry one site's first aider and client to the next", () => {
    const c = newSafetyContent("cpp", "loft", seed);
    const old = { ...c, sections: c.sections.map((s) => ({ ...s, body: "OLD SITE" })) };
    const copy = copySafetyContent("cpp", old, { ...seed, client: "Mo" });
    expect(copy.hazards).toEqual(c.hazards);
    expect(copy.sections.find((s) => s.key === "people")!.body).toContain("Client: Mo");
    expect(copy.sections.filter((s) => s.body === "OLD SITE").map((s) => s.key)).toEqual(["management", "rules"]);
  });
});

it("knows when HSE has to be told", () => {
  expect(needsF10({ workingDays: 31, mostAtOnce: 21, averageOnSite: 5 })).toBe(true);
  expect(needsF10({ workingDays: 30, mostAtOnce: 40, averageOnSite: 5 })).toBe(false);
  expect(needsF10({ workingDays: 60, mostAtOnce: 20, averageOnSite: 8 })).toBe(false);
  expect(needsF10({ workingDays: 100, mostAtOnce: 6, averageOnSite: 5 })).toBe(false);
  expect(needsF10({ workingDays: 101, mostAtOnce: 6, averageOnSite: 5 })).toBe(true);
});

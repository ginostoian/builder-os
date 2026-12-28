import { describe, expect, it } from "vitest";
import { browserName, feedbackInput } from "./feedback";
import { roadmapInput } from "./roadmap";
import { supportState } from "./support-access";

const base = { kind: "bug", title: "Total is wrong", body: "It stays the same", page: null, screen: null };
describe("feedback", () => {
  it("keeps only a path in our own app as the page", () => {
    const page = (p: string) => feedbackInput.parse({ ...base, page: p }).page;
    expect(page("/app/quotes/abc?token=secret#x")).toBe("/app/quotes/abc");
    expect(page("/m")).toBe("/m");
    expect(page("https://evil.example/app")).toBeNull();
    expect(page("/portal/secret-token")).toBeNull();
    expect(page("/apple")).toBeNull();
  });
  it("needs a title and some detail", () => {
    expect(feedbackInput.safeParse({ ...base, title: " " }).success).toBe(false);
    expect(feedbackInput.safeParse({ ...base, body: "" }).success).toBe(false);
  });
  it("names the browser", () => {
    expect(browserName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0")).toBe("Edge 131 on Windows");
    expect(browserName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBe("Safari 18.1 on iPhone or iPad");
    expect(browserName(null)).toBeNull();
  });
});
it("roadmap items need a date once done, and only link to our own pages", () => {
  const item = { title: "QuickBooks", summary: "", area: "Connections", status: "planned", published: true, shippedOn: null, link: null };
  expect(roadmapInput.safeParse(item).success).toBe(true);
  expect(roadmapInput.safeParse({ ...item, status: "done" }).success).toBe(false);
  for (const link of ["https://x.com", "//x.com", "javascript:alert(1)"]) expect(roadmapInput.safeParse({ ...item, link }).success, link).toBe(false);
});
it("support access is only open while allowed, in time and not stopped", () => {
  const now = new Date("2026-12-28T12:00:00Z");
  const a = { id: "a", requestedAt: null, reason: null, grantedAt: now, expiresAt: new Date("2027-01-04T12:00:00Z"), endedAt: null };
  expect(supportState(null, now)).toBe("none");
  expect(supportState({ ...a, grantedAt: null, expiresAt: null, requestedAt: now }, now)).toBe("asked");
  expect(supportState(a, now)).toBe("open");
  expect(supportState(a, a.expiresAt)).toBe("none");
  expect(supportState({ ...a, endedAt: now }, now)).toBe("none");
});

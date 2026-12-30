import { expect, it } from "vitest";
import { cleanView } from "./analytics";

const url = (u: string) => cleanView({ url: `https://www.builder-os.co.uk${u}` })?.url.replace("https://www.builder-os.co.uk", "") ?? null;

it("counts website pages, with campaign tags and nothing else from the address", () => {
  expect(url("/pricing?utm_source=facebook&email=a@b.co#faq")).toBe("/pricing?utm_source=facebook");
  expect(url("/blog/buildxact-uk")).toBe("/blog/buildxact-uk");
});

it("never sends an address with a secret in it", () => {
  for (const p of ["/portal/abc", "/q/hale/1", "/book/abc", "/free/abc", "/unsubscribe/abc", "/app/quotes/1", "/m", "/catalogue/hale/b/ABC123"]) expect(url(p)).toBeNull();
});

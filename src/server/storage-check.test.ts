import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkStorage } from "./storage-check";

const ORG = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.stubEnv("BUNNY_STORAGE_ZONE", "builderos");
  vi.stubEnv("BUNNY_STORAGE_KEY", "secret-key");
  vi.stubEnv("BUNNY_STORAGE_HOST", "uk.storage.bunnycdn.com");
  vi.stubEnv("BUNNY_CDN_URL", "https://builderos.b-cdn.net");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** Uploads succeed; reading back answers `status` (with what was uploaded, when 200). */
function bunny(status: number) {
  const calls: string[] = [];
  let saved: Uint8Array<ArrayBuffer> = new Uint8Array();
  vi.stubGlobal("fetch", async (url: string, init?: { method?: string; body?: Uint8Array<ArrayBuffer> }) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (init?.method === "PUT") saved = init.body!;
    return new Response(status === 200 && !init?.method ? saved : null, { status: init?.method ? 201 : status });
  });
  return calls;
}

describe("storage check", () => {
  it("passes when the test photo comes back from storage, and cleans it up", async () => {
    const calls = bunny(200);
    expect(await checkStorage(ORG)).toMatchObject({ ok: true, summary: "Storage works: photos upload and show." });
    expect(calls.map((c) => c.split(" ")[0])).toEqual(["PUT", "GET", "DELETE"]);
    // Never through the CDN: its settings can't hide photos any more.
    expect(calls.every((c) => c.includes("https://uk.storage.bunnycdn.com/"))).toBe(true);
  });

  it("spots a password that can't read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    bunny(401);
    expect((await checkStorage(ORG)).fix).toMatch(/main Password/);
  });
});

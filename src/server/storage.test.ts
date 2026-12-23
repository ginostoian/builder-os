import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logoSrc } from "@/core/files";
import { GET } from "@/app/files/[...key]/route";
import { checkFileLink, freshFileUrl, privateUrl, publicUrl, putObject, storageConfigured } from "./storage";

beforeEach(() => {
  vi.stubEnv("BUNNY_STORAGE_ZONE", "builderos");
  vi.stubEnv("BUNNY_STORAGE_KEY", "secret-key");
  vi.stubEnv("BUNNY_STORAGE_HOST", "uk.storage.bunnycdn.com");
  vi.stubEnv("BUNNY_CDN_URL", "https://builderos.b-cdn.net/");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Bunny storage", () => {
  it("needs every setting, and an https CDN", () => {
    expect(storageConfigured()).toBe(true);
    vi.stubEnv("BUNNY_CDN_URL", "http://builderos.b-cdn.net");
    expect(storageConfigured()).toBe(false);
  });

  it("uploads with the access key and a checksum, to the zone's regional endpoint", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const body = new Uint8Array([1, 2, 3]);
    expect(await putObject("orgs/x/logo/a b.png", body, "image/png")).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://uk.storage.bunnycdn.com/builderos/orgs/x/logo/a%20b.png");
    expect(init.method).toBe("PUT");
    expect(init.headers).toMatchObject({ AccessKey: "secret-key", "Content-Type": "image/png", Checksum: createHash("sha256").update(body).digest("hex").toUpperCase() });
  });

  it("copes with settings pasted with spaces, slashes or an https:// prefix", async () => {
    vi.stubEnv("BUNNY_STORAGE_HOST", " https://uk.storage.bunnycdn.com/ ");
    vi.stubEnv("BUNNY_STORAGE_ZONE", " builderos/ ");
    vi.stubEnv("BUNNY_STORAGE_KEY", "secret-key\n");
    const fetchMock = vi.fn(async () => new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await putObject("orgs/x/logo/a.png", new Uint8Array([1]), "image/png")).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://uk.storage.bunnycdn.com/builderos/orgs/x/logo/a.png");
    expect(init.headers).toMatchObject({ AccessKey: "secret-key" });
  });

  it("reports a refused upload without leaking details", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 401 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await putObject("k", new Uint8Array([1]), "image/png")).toEqual({ ok: false, message: expect.stringMatching(/couldn't be stored \(storage error 401\)/) });
  });

  const KEY = "orgs/00000000-0000-4000-8000-000000000001/photos/abcdefghijklmnopqrstuvwx.jpg";
  const now = 1_800_000_000_000;

  it("signs links to private files, for that file and a limited time", () => {
    const url = new URL(privateUrl(KEY, 12, now), "https://app.example");
    const [e, s] = [url.searchParams.get("e"), url.searchParams.get("s")];
    expect(url.pathname).toBe(`/files/${KEY}`);
    expect(checkFileLink(KEY, e, s, now)).toBe(true);
    expect(checkFileLink(KEY, e, s, now + 14 * 3_600_000)).toBe(false);
    expect(checkFileLink(KEY.replace("abc", "abd"), e, s, now)).toBe(false);
    expect(checkFileLink(KEY, String(Number(e) + 1), s, now)).toBe(false);
    expect(checkFileLink(KEY, e, null, now)).toBe(false);
    // Stable within the hour, so the browser can reuse its copy.
    expect(privateUrl(KEY, 12, now + 1_000 * 60)).toBe(privateUrl(KEY, 12, now + 1_000 * 120));
  });

  it("re-signs photos frozen into sent variations, whichever CDN they were recorded with", () => {
    expect(freshFileUrl(`https://old-zone.b-cdn.net/${KEY}?token=x`, now)).toBe(privateUrl(KEY, 12, now));
    expect(freshFileUrl("https://elsewhere.example/a.jpg", now)).toBe("https://elsewhere.example/a.jpg");
  });

  it("serves files from storage: signed links only, except logos", async () => {
    const fetchMock = vi.fn(async () => new Response("photo", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const get = (path: string) => GET(new Request(`https://app.example${path}`), { params: Promise.resolve({ key: path.split("?")[0].split("/").slice(2) }) });
    const ok = await get(privateUrl(KEY));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/jpeg");
    expect(await ok.text()).toBe("photo");
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(`https://uk.storage.bunnycdn.com/builderos/${KEY}`);
    expect((await get(`/files/${KEY}`)).status).toBe(403);
    expect((await get(logoSrc(publicUrl(KEY.replace("/photos/", "/logo/"))))).status).toBe(200);
    expect((await get("/files/orgs/../secrets.txt")).status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

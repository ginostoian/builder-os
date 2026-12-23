/**
 * File storage on Bunny.net (Edge Storage + a pull zone CDN). Optional: without the BUNNY_* settings uploads
 * are switched off and the app falls back to links (e.g. a logo URL).
 *
 *   BUNNY_STORAGE_ZONE     storage zone name
 *   BUNNY_STORAGE_KEY      the zone's password (FTP & API access), server-only
 *   BUNNY_STORAGE_HOST     region endpoint, e.g. uk.storage.bunnycdn.com (default storage.bunnycdn.com)
 *   BUNNY_CDN_URL          the pull zone in front of the storage zone, e.g. https://builderos.b-cdn.net
 *
 * People see files through our own /files route, which reads them from storage with the same key that
 * uploaded them. So a file that uploaded always shows, whatever the pull zone's settings are. Photos,
 * documents and receipts need a signed link that expires (`privateUrl`); logos are public.
 */
import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { storedFileKey } from "@/core/files";
import { appSignature } from "./rate-limit";

/** Set up, and the CDN is https (logo URLs must be: the database checks it). */
export const storageConfigured = () =>
  Boolean(process.env.BUNNY_STORAGE_ZONE?.trim() && process.env.BUNNY_STORAGE_KEY?.trim() && process.env.BUNNY_CDN_URL?.trim().startsWith("https://"));

// Settings are tidied before use: pasted values often carry spaces, a trailing slash, or (for the host) an
// "https://" prefix, any of which would make every upload fail.
const host = () => (process.env.BUNNY_STORAGE_HOST ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "") || "storage.bunnycdn.com";
const zone = () => (process.env.BUNNY_STORAGE_ZONE ?? "").trim().replace(/^\/+|\/+$/g, "");
const accessKey = () => (process.env.BUNNY_STORAGE_KEY ?? "").trim();
const cdnBase = () => (process.env.BUNNY_CDN_URL ?? "").trim().replace(/\/+$/, "");
const objectUrl = (key: string) => `https://${host()}/${encodeURIComponent(zone())}/${key.split("/").map(encodeURIComponent).join("/")}`;

/** What a refused upload most likely means, for the server log (the person sees a short code). */
const REFUSED: Record<number, string> = {
  401: "Bunny refused the storage password. BUNNY_STORAGE_KEY must be the storage zone's Password (FTP & API Access), not the read-only one or the account API key, and BUNNY_STORAGE_HOST must be the zone's region (e.g. uk.storage.bunnycdn.com).",
  404: "Bunny couldn't find the storage zone. Check BUNNY_STORAGE_ZONE is the zone's name and BUNNY_STORAGE_HOST its region.",
  400: "Bunny rejected the upload request (often a checksum or path problem).",
};

/** Unguessable file name part for storage keys. */
export const randomName = () => randomBytes(18).toString("base64url");

export type StorageResult = { ok: true } | { ok: false; message: string };

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<StorageResult> {
  if (!storageConfigured()) return { ok: false, message: "File storage isn't set up yet." };
  try {
    const res = await fetch(objectUrl(key), {
      method: "PUT",
      headers: { AccessKey: accessKey(), "Content-Type": contentType, Checksum: createHash("sha256").update(body).digest("hex").toUpperCase() },
      body: Buffer.from(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return { ok: true };
    console.error("Bunny upload refused", res.status, REFUSED[res.status] ?? "");
    return { ok: false, message: `The file couldn't be stored (storage error ${res.status}). Try again in a moment.` };
  } catch (error) {
    // Usually a wrong BUNNY_STORAGE_HOST (a name that doesn't resolve) or a timeout.
    const cause = error instanceof Error ? `${error.message}${error.cause instanceof Error ? `: ${error.cause.message}` : ""}` : "unknown";
    console.error("Bunny upload failed", host(), cause);
    return { ok: false, message: "The file couldn't be stored (storage unreachable). Try again in a moment." };
  }
}

/** Read a stored file, straight from storage (not the CDN). Null if it isn't there or storage doesn't answer. */
export async function getObject(key: string): Promise<{ status: number; body: ReadableStream<Uint8Array> | null; length: string | null }> {
  if (!storageConfigured()) return { status: 503, body: null, length: null };
  try {
    const res = await fetch(objectUrl(key), { headers: { AccessKey: accessKey() }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (res.ok) return { status: 200, body: res.body, length: res.headers.get("content-length") };
    if (res.status !== 404) console.error("Bunny download refused", res.status, REFUSED[res.status] ?? "");
    return { status: res.status, body: null, length: null };
  } catch (error) {
    console.error("Bunny download failed", host(), error instanceof Error ? error.message : "unknown");
    return { status: 502, body: null, length: null };
  }
}

export async function deleteObject(key: string): Promise<void> {
  if (!storageConfigured()) return;
  try {
    const res = await fetch(objectUrl(key), { method: "DELETE", headers: { AccessKey: accessKey() }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok && res.status !== 404) console.error("Bunny delete refused", res.status);
  } catch {
    // An orphaned file costs pennies; never fail the user's action over it.
  }
}

/** The permanent address recorded for a file (logos, and photos frozen into sent variations). Pages show it through /files. */
export const publicUrl = (key: string) => `${cdnBase()}/${key}`;

export const cdnBaseUrl = () => cdnBase() || undefined;

const HOUR = 3_600;
const signature = (key: string, expires: number) => appSignature(`file\n${key}\n${expires}`);

/**
 * The link for a private file (photos, project files, receipts): it stops working between `hours` and
 * `hours` + 1 from now, and pages hand out fresh ones each time they render. The expiry is rounded up to the
 * hour so the link stays the same between page loads and the browser can reuse its copy.
 */
export function privateUrl(key: string, hours = 12, now = Date.now()): string {
  const expires = (Math.ceil(now / 1000 / HOUR) + hours) * HOUR;
  return `/files/${key}?e=${expires}&s=${signature(key, expires)}`;
}

/** Whether a /files link was signed by us for this file and hasn't expired. */
export function checkFileLink(key: string, expires: string | null, sig: string | null, now = Date.now()): boolean {
  const e = Number(expires);
  if (!Number.isSafeInteger(e) || e * 1000 < now || !sig || !/^[0-9a-f]{64}$/.test(sig)) return false;
  return timingSafeEqual(Buffer.from(signature(key, e)), Buffer.from(sig));
}

/**
 * A link to one of our stored files, frozen into a sent document (a variation's photos), made current: a
 * fresh signed link. Anything that isn't one of our files is left alone.
 */
export function freshFileUrl(url: string, now = Date.now()): string {
  const key = storedFileKey(url);
  return key ? privateUrl(key, 12, now) : url;
}

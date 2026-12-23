/**
 * "Check file storage": upload a tiny photo the way the app does, read it back the way pages show it (from
 * storage, not the CDN), and say plainly what's wrong if it doesn't come back.
 */
import "server-only";
import { orgFileKey } from "@/core/files";
import { deleteObject, getObject, putObject, randomName, storageConfigured } from "./storage";

/** A valid 1×1 JPEG. */
const TEST_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

export type StorageCheck = { ok: boolean; summary: string; fix?: string; steps: string[] };

export async function checkStorage(orgId: string): Promise<StorageCheck> {
  const steps: string[] = [];
  if (!storageConfigured()) {
    return { ok: false, summary: "File storage isn't set up.", fix: "Add the BUNNY_* settings in Vercel (see the setup guide), then redeploy.", steps };
  }
  const key = orgFileKey(orgId, "photos", `check${randomName()}`, "jpg");
  const stored = await putObject(key, TEST_JPEG, "image/jpeg");
  if (!stored.ok) return { ok: false, summary: `Uploading failed: ${stored.message}`, fix: "See the storage error codes in the setup guide (401: password or region; 404: zone name).", steps };
  steps.push("Uploaded a test photo to storage.");
  try {
    const got = await getObject(key);
    const bytes = got.body ? Buffer.from(await new Response(got.body).arrayBuffer()) : null;
    if (bytes?.equals(TEST_JPEG)) {
      steps.push("Read the same photo back.");
      return { ok: true, summary: "Storage works: photos upload and show.", steps };
    }
    steps.push(bytes ? "The photo came back changed." : `Reading it back answered ${got.status}.`);
    return {
      ok: false,
      summary: "Photos upload, but can't be read back.",
      fix: got.status === 401 ? "BUNNY_STORAGE_KEY must be the storage zone's main Password (FTP & API Access), which can read and write." : "Check BUNNY_STORAGE_HOST is the zone's main region, then try again.",
      steps,
    };
  } finally {
    await deleteObject(key);
  }
}

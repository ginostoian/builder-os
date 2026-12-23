/** Stores one uploaded photo for a company: checked by its bytes, under a random name. */
import "server-only";
import { MAX_PHOTO_BYTES, orgFileKey, sniffImage } from "@/core/files";
import { putObject, randomName, storageConfigured } from "./storage";

export async function storePhoto(orgId: string, file: unknown): Promise<{ ok: true; key: string } | { ok: false; message: string }> {
  if (!storageConfigured()) return { ok: false, message: "Photo storage isn't set up yet, so photos can't be added." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a photo." };
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, message: "That photo is too large. Try a smaller one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, message: "Use a JPEG, PNG or WebP photo." };
  const key = orgFileKey(orgId, "photos", randomName(), type.ext);
  const stored = await putObject(key, bytes, type.mime);
  return stored.ok ? { ok: true, key } : { ok: false, message: stored.message };
}

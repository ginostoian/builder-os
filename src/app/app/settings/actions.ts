"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { parseCompanySettingsForm, type SettingsErrors } from "@/core/company-settings";
import type { OrgSettingsInput } from "@/core/schemas";
import { can } from "@/core/roles";
import { organizations } from "@/db/schema";
import { setPortalSignIn } from "@/db/portal-auth";
import { planBlock } from "@/server/plan";
import { renameClerkOrganization } from "@/auth/clerk-admin";
import { getActionSession, withSession } from "@/auth/session";
import { MAX_LOGO_BYTES, keyFromCdnUrl, orgFileKey, sniffImage } from "@/core/files";
import { cdnBaseUrl, deleteObject, publicUrl, putObject, randomName, storageConfigured } from "@/server/storage";
import { checkStorage, type StorageCheck } from "@/server/storage-check";

export type SaveSettingsState = {
  status: "idle" | "saved" | "error";
  errors?: SettingsErrors;
  message?: string;
  /** What was stored, after tidying (e.g. "gb 123 4567 89" → "GB123456789"). */
  saved?: OrgSettingsInput;
};

/**
 * Save company settings. Admin only. The tenant comes from the session; the form can't name one, and the
 * parser reads only the settings fields, so billing columns (plan, Stripe IDs) can't be reached from here.
 * The database enforces the same with column grants (migration 0005).
 */
export async function saveCompanySettings(form: FormData): Promise<SaveSettingsState> {
  const session = await getActionSession();
  if (!can(session.role, "settings.manage")) {
    return { status: "error", message: "Only an Admin can change company settings." };
  }
  const parsed = parseCompanySettingsForm(form);
  if (!parsed.ok) return { status: "error", errors: parsed.errors, message: "Check the highlighted fields." };

  const v = parsed.value;
  await withSession(session, (tx) =>
    tx
      .update(organizations)
      .set({
        name: v.name,
        tradingName: v.tradingName ?? null,
        vatNumber: v.vatNumber ?? null,
        logoUrl: v.logoUrl ?? null,
        brandColour: v.brandColour ?? null,
        defaultMarkupBps: v.defaultMarkupBps,
        defaultVatRateBps: v.defaultVatRateBps,
        quoteTerms: v.quoteTerms ?? null,
        contactAddress: v.contactAddress ?? null,
        contactEmail: v.contactEmail ?? null,
        contactPhone: v.contactPhone ?? null,
      })
      .where(eq(organizations.id, session.orgId)),
  );

  // Clerk shows the company name in the switcher and invitation emails, so keep it in step. Its
  // organization.updated webhook then writes the same name back, which is harmless.
  if (v.name !== session.orgName) {
    try {
      await renameClerkOrganization(session.clerkOrgId, v.name);
    } catch (error) {
      console.error("Couldn't rename the Clerk organization", error instanceof Error ? error.message : "unknown");
      revalidatePath("/app", "layout");
      return { status: "saved", saved: v, message: "Saved. The company switcher may show the old name for a moment." };
    }
  }
  revalidatePath("/app", "layout");
  return { status: "saved", saved: v, message: "Settings saved." };
}

export type LogoResult = { ok: true; logoUrl: string | null } | { ok: false; message: string };

/**
 * Upload the company logo to storage and use it on quotes, invoices and the client portal. Admin only. The
 * file's bytes decide its type (PNG, JPEG or WebP; never SVG), whatever its name says.
 */
export async function uploadLogo(form: FormData): Promise<LogoResult> {
  const session = await getActionSession();
  if (!can(session.role, "settings.manage")) return { ok: false, message: "Only an Admin can change the logo." };
  const blocked = await planBlock("branding");
  if (blocked) return { ok: false, message: blocked };
  if (!storageConfigured()) return { ok: false, message: "File storage isn't set up yet. Paste a link to your logo instead." };
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image file." };
  if (file.size > MAX_LOGO_BYTES) return { ok: false, message: "That image is over 1 MB. Use a smaller one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, message: "Use a PNG, JPEG or WebP image." };

  const key = orgFileKey(session.orgId, "logo", randomName(), type.ext);
  const stored = await putObject(key, bytes, type.mime);
  if (!stored.ok) return stored;
  const logoUrl = publicUrl(key);
  const previous = await withSession(session, async (tx) => {
    const [org] = await tx.select({ logoUrl: organizations.logoUrl }).from(organizations).where(eq(organizations.id, session.orgId));
    await tx.update(organizations).set({ logoUrl }).where(eq(organizations.id, session.orgId));
    return org?.logoUrl ?? null;
  });
  const oldKey = keyFromCdnUrl(previous, cdnBaseUrl(), session.orgId);
  if (oldKey) await deleteObject(oldKey);
  revalidatePath("/app", "layout");
  return { ok: true, logoUrl };
}

export async function removeLogo(): Promise<LogoResult> {
  const session = await getActionSession();
  if (!can(session.role, "settings.manage")) return { ok: false, message: "Only an Admin can change the logo." };
  const previous = await withSession(session, async (tx) => {
    const [org] = await tx.select({ logoUrl: organizations.logoUrl }).from(organizations).where(eq(organizations.id, session.orgId));
    await tx.update(organizations).set({ logoUrl: null }).where(eq(organizations.id, session.orgId));
    return org?.logoUrl ?? null;
  });
  const oldKey = keyFromCdnUrl(previous, cdnBaseUrl(), session.orgId);
  if (oldKey) await deleteObject(oldKey);
  revalidatePath("/app", "layout");
  return { ok: true, logoUrl: null };
}

/** Upload a test photo and fetch it back through the CDN, to find out why photos don't show. Admin only. */
export async function checkStorageAction(): Promise<StorageCheck> {
  const session = await getActionSession();
  if (!can(session.role, "settings.manage")) return { ok: false, summary: "Only an Admin can check file storage.", steps: [] };
  return checkStorage(session.orgId);
}

/** Whether clients confirm their email (a code, once per device) before the portal opens. */
export async function setPortalSignInAction(on: boolean): Promise<{ ok: boolean; message?: string }> {
  const session = await getActionSession();
  if (!can(session.role, "settings.manage")) return { ok: false, message: "Only Admins can change this." };
  await withSession(session, (tx) => setPortalSignIn(tx, session.orgId, on === true));
  revalidatePath("/app/settings");
  return { ok: true };
}

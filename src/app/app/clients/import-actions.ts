"use server";

import { revalidatePath } from "next/cache";
import { clientKeys, planClientImport, type ClientImportPlan } from "@/core/client-import";
import { can } from "@/core/roles";
import { allClientKeys, importClients } from "@/db/clients";
import { getActionSession, withSession } from "@/auth/session";

export type ClientImportResult = { ok: true; added: number; skipped: number; failed: number } | { ok: false; message: string };
const NOT_ALLOWED = "Your role can't add clients.";

/** What a file would add. Writes nothing. */
export async function previewClientsAction(text: string): Promise<ClientImportPlan> {
  const s = await getActionSession("read");
  if (!can(s.role, "clients.manage")) return { ok: false, error: NOT_ALLOWED };
  if (typeof text !== "string") return { ok: false, error: "That file couldn't be read." };
  return planClientImport(text, new Set((await withSession(s, (tx) => allClientKeys(tx, s.orgId))).flatMap(clientKeys)));
}

/** Checked again from the file itself, against the list as it is now. */
export async function importClientsAction(text: string): Promise<ClientImportResult> {
  const s = await getActionSession("Imported a client list");
  if (!can(s.role, "clients.manage")) return { ok: false, message: NOT_ALLOWED };
  if (typeof text !== "string") return { ok: false, message: "That file couldn't be read." };
  const result = await withSession(s, async (tx) => {
    const plan = planClientImport(text, new Set((await allClientKeys(tx, s.orgId, true)).flatMap(clientKeys)));
    if (!plan.ok) return { ok: false as const, message: plan.error };
    const added = await importClients(tx, s.orgId, plan.rows.flatMap((r) => (r.status === "new" ? [r.value] : [])));
    return { ok: true as const, added, skipped: plan.counts.duplicate, failed: plan.counts.error };
  });
  if (result.ok) revalidatePath("/app/clients", "layout");
  return result;
}

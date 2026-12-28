"use server";

import { revalidatePath } from "next/cache";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { contractCreateInput, contractSaveInput, contractSendInput, templateFromInput, templateSaveInput } from "@/core/contracts/contract";
import type { Problem } from "@/core/contracts/doc";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import {
  ContractError,
  addContractTemplate,
  createContract,
  deleteContract,
  deleteContractTemplate,
  saveContract,
  saveContractTemplate,
  sendContract,
  setContractQuote,
  templateFromContract,
  withdrawContract,
  type ContractErrorReason,
} from "@/db/contracts";
import { ensurePortalToken } from "@/db/sending";
import { readContract } from "@/server/contract-reader";
import { emailContract } from "@/server/contract-sign-mail";
import { appOrigin, portalContractUrl } from "@/server/origin";
import { planBlock } from "@/server/plan";
import { allow } from "@/server/rate-limit";

export type ContractResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; conflict?: boolean; problems?: Problem[] };

const MESSAGES: Record<ContractErrorReason, string> = {
  not_found: "This was deleted somewhere else.",
  conflict: "Someone else has changed this since you opened it. Reload to see the latest.",
  locked: "This is with your client, so it can't be changed. Take it back first.",
  signed: "Your client has signed this, so it can't be changed or deleted.",
  too_many: "This project has as many contracts as it can take. Delete one you don't need.",
  too_many_templates: "You've reached the most templates a company can have. Delete one you don't need.",
  not_ready: "There's still something to fill in.",
  bad_quote: "That quote isn't accepted any more. Choose another.",
  changed: "This has changed. Reload to see the latest.",
  off: "The quote for this job was cancelled.",
};

async function change<T extends object>(fn: (s: Session) => Promise<T>, refresh = true): Promise<ContractResult<T>> {
  const session = await getActionSession();
  if (!can(session.role, "contracts.edit")) return { ok: false, message: "Your role can't change contracts." };
  const blocked = await planBlock("contracts");
  if (blocked) return { ok: false, message: blocked };
  try {
    const result = await fn(session);
    if (refresh) {
      revalidatePath("/app/contracts", "layout");
      revalidatePath("/app/projects", "layout");
    }
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof ContractError) return { ok: false, message: MESSAGES[error.reason], conflict: error.reason === "conflict" || error.reason === "locked" || error.reason === "signed", problems: error.problems };
    throw error;
  }
}
const invalid = (message = "Something in it isn't valid. Reload and try again.") => ({ ok: false as const, message });

export async function createContractAction(input: unknown): Promise<ContractResult<{ id: string }>> {
  const p = contractCreateInput.safeParse(input);
  if (!p.success) return invalid("Choose a project and what to start from.");
  return change(async (s) => ({ id: await withSession(s, (tx) => createContract(tx, s.orgId, p.data, s.memberId)) }));
}

/** Autosave. Doesn't refresh the page: the editor already shows the latest. */
export async function saveContractAction(input: unknown): Promise<ContractResult<{ revision: number }>> {
  const p = contractSaveInput.safeParse(input);
  if (!p.success) return invalid(p.error.issues[0]?.message);
  return change(async (s) => ({ revision: await withSession(s, (tx) => saveContract(tx, s.orgId, p.data)) }), false);
}

export async function setContractQuoteAction(contractId: string, quoteId: string | null): Promise<ContractResult> {
  if (!id.safeParse(contractId).success || (quoteId !== null && !id.safeParse(quoteId).success)) return invalid();
  return change(async (s) => (await withSession(s, (tx) => setContractQuote(tx, s.orgId, contractId, quoteId)), {}));
}

export async function deleteContractAction(contractId: string): Promise<ContractResult<{ projectId: string }>> {
  if (!id.safeParse(contractId).success) return invalid();
  return change((s) => withSession(s, (tx) => deleteContract(tx, s.orgId, contractId)));
}

export async function sendContractAction(input: unknown): Promise<ContractResult<{ url: string; emailed: boolean; note?: string }>> {
  const p = contractSendInput.safeParse(input);
  if (!p.success) return invalid("Type your full name and your signature.");
  return change(async (s) => {
    const { sent, token } = await withSession(s, async (tx) => {
      const sent = await sendContract(tx, s.orgId, p.data, s.memberId);
      return { sent, token: await ensurePortalToken(tx, s.orgId, sent.clientId) };
    });
    const mail = p.data.email ? await emailContract(s.orgId, sent.versionId) : null;
    return { url: portalContractUrl(await appOrigin(), token, p.data.id), emailed: mail?.ok ?? false, note: mail && !mail.ok ? mail.message : undefined };
  });
}

export async function withdrawContractAction(contractId: string): Promise<ContractResult> {
  if (!id.safeParse(contractId).success) return invalid();
  return change(async (s) => (await withSession(s, (tx) => withdrawContract(tx, s.orgId, contractId)), {}));
}

// ── Templates ────────────────────────────────────────────────────────────────

export async function saveAsTemplateAction(input: unknown): Promise<ContractResult<{ id: string }>> {
  const p = templateFromInput.safeParse(input);
  if (!p.success) return invalid("Give the template a name.");
  return change(async (s) => ({ id: await withSession(s, (tx) => templateFromContract(tx, s.orgId, p.data, s.memberId)) }));
}

export async function saveTemplateAction(input: unknown): Promise<ContractResult<{ revision: number }>> {
  const p = templateSaveInput.safeParse(input);
  if (!p.success) return invalid(p.error.issues[0]?.message);
  return change(async (s) => ({ revision: await withSession(s, (tx) => saveContractTemplate(tx, s.orgId, p.data)) }), false);
}

export async function deleteTemplateAction(templateId: string): Promise<ContractResult> {
  if (!id.safeParse(templateId).success) return invalid();
  return change(async (s) => (await withSession(s, (tx) => deleteContractTemplate(tx, s.orgId, templateId)), {}));
}

/** Read a contract they already use and save it as a template, for them to check. */
export async function uploadContractAction(form: FormData): Promise<ContractResult<{ id: string; read: "all" | "part" | "none"; pictures: boolean; found: number }>> {
  const session = await getActionSession();
  // Checked before reading, which is the slow (and limited) part.
  if (!can(session.role, "contracts.edit")) return { ok: false, message: "Your role can't change contracts." };
  const blocked = await planBlock("contracts");
  if (blocked) return { ok: false, message: blocked };
  if (!(await allow({ bucket: "contract_upload", subject: session.orgId, max: 20, windowSeconds: 86_400 }))) return { ok: false, message: "You've uploaded a lot of contracts today. Try again tomorrow." };
  const file = form.get("file");
  const r = await readContract(file);
  if (!r.ok) return r;
  const name = (file instanceof File ? file.name : "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_\s]+/g, " ").trim().slice(0, 200) || "Uploaded contract";
  const { doc, kind, read, pictures, found } = r.reading;
  return change(async (s) => ({ id: await withSession(s, (tx) => addContractTemplate(tx, s.orgId, { name, kind: kind ?? "homeowner", doc, uploaded: true }, s.memberId)), read, pictures, found: found.length }));
}

"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { contractChangeInput, contractSignInput } from "@/core/contracts/contract";
import { id } from "@/core/schemas";
import { withTenant } from "@/db";
import { ContractError, askForChange, signContract } from "@/db/contracts";
import { emailChangeAsked, emailSignedContract, notifyContract } from "@/server/contract-sign-mail";
import { requestEvidence } from "@/server/origin";
import { requirePortal } from "@/server/portal-auth";
import { allow, perIp } from "@/server/rate-limit";
import type { PortalActionResult } from "./actions";

const BUSY = "That's a lot of requests in a short time. Please wait a few minutes and try again.";
const GONE = "This link no longer works, or you've been signed out. Reload the page.";
const message = (e: ContractError) =>
  e.reason === "signed" ? "This contract has already been signed." : e.reason === "changed" ? "The contract has changed since you opened this page. Reload it and read it again before you sign." : e.reason === "off" ? "The quote for this work was cancelled, so this contract can't be signed." : "This contract isn't available any more. It may be being updated. Reload the page.";

export async function signContractAction(token: string, contractId: string, input: unknown): Promise<PortalActionResult> {
  const p = contractSignInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Check what you've typed and try again." };
  if (!(await allow(await perIp("portal_decide_ip", 20, 3_600)))) return { ok: false, message: BUSY };
  const access = typeof token === "string" ? await requirePortal(token) : null;
  if (!access || !id.safeParse(contractId).success) return { ok: false, message: GONE };
  const evidence = await requestEvidence();
  try {
    const r = await withTenant(access.orgId, (tx) => signContract(tx, access.orgId, access.clientId, contractId, p.data, evidence));
    after(async () => {
      await notifyContract(access.orgId, contractId, r, { kind: "contract_signed", title: `${r.clientName} signed the contract for ${r.projectName}`, body: r.title });
      await emailSignedContract(access.orgId, r.versionId);
    });
  } catch (error) {
    if (error instanceof ContractError) return { ok: false, message: message(error) };
    throw error;
  }
  revalidatePath(`/portal/${token}`, "layout");
  return { ok: true };
}

export async function askForChangeAction(token: string, contractId: string, input: unknown): Promise<PortalActionResult> {
  const p = contractChangeInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Say what you'd like changed (up to 2,000 characters)." };
  if (!(await allow(await perIp("portal_comment_ip", 30, 3_600)))) return { ok: false, message: BUSY };
  const access = typeof token === "string" ? await requirePortal(token) : null;
  if (!access || !id.safeParse(contractId).success) return { ok: false, message: GONE };
  try {
    const r = await withTenant(access.orgId, (tx) => askForChange(tx, access.orgId, access.clientId, contractId, p.data.note));
    after(async () => {
      await notifyContract(access.orgId, contractId, r, { kind: "contract_change", title: `${r.clientName} asked for a change to the contract for ${r.projectName}`, body: p.data.note.slice(0, 300) });
      await emailChangeAsked(access.orgId, r.versionId);
    });
  } catch (error) {
    if (error instanceof ContractError) return { ok: false, message: message(error) };
    throw error;
  }
  revalidatePath(`/portal/${token}`, "layout");
  return { ok: true };
}

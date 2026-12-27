/** Filling a contract in from the job, freezing what's sent, and the plain-text copy the client keeps. */
import { z } from "zod";
import { cancellationForm, cancellationNotice, type Contact } from "@/core/cancellation";
import { formatAddress } from "@/core/clients";
import { TEXT } from "@/core/limits";
import { formatGBP } from "@/core/money";
import { longDate, type QuoteSnapshot, type SnapshotStage } from "@/core/quote-snapshot";
import { id, multiLine, singleLine, type Address } from "@/core/schemas";
import { CONTRACT_KINDS, contractDoc, inlineText, type Block, type ContractDoc, type ContractKind, type List } from "./doc";
import type { BlockKey, Values } from "./fields";

export const MAX_CONTRACTS_PER_PROJECT = 20;
export const MAX_CONTRACT_TEMPLATES = 50;

/** What we know about the job, read fresh each time a draft is opened or sent. */
export type ContractFacts = {
  company: { name: string; tradingName: string | null; logoUrl: string | null; brandColour: string | null; address: string | null; email: string | null; phone: string | null; vatNumber: string | null; termsDays: number };
  client: { id: string; name: string; kind: ContractKind; email: string | null; phone: string | null; address: Address | null };
  project: { id: string; name: string; siteAddress: Address | null; startDate: string | null; endDate: string | null };
  /** The version the client accepted. */
  quote: { snapshot: QuoteSnapshot; versionId: string; acceptedAt: Date } | null;
};

const oneLine = (s: string | null) => s?.replace(/\s*\n\s*/g, ", ").trim() || null;
/** In a contract the company's legal name matters, so a trading name is added to it rather than replacing it. */
const companyName = (c: ContractFacts["company"]) => (c.tradingName && c.tradingName !== c.name ? `${c.name} (trading as ${c.tradingName})` : c.name);

export function contractValues(f: ContractFacts): Values {
  const q = f.quote?.snapshot;
  const site = f.project.siteAddress ?? q?.quote.siteAddress ?? f.client.address;
  return {
    "company.name": companyName(f.company),
    "company.address": oneLine(f.company.address),
    "company.email": f.company.email,
    "company.phone": f.company.phone,
    "company.vat": f.company.vatNumber,
    "company.terms": String(f.company.termsDays),
    "client.name": f.client.name,
    "client.address": f.client.address ? formatAddress(f.client.address) : null,
    "client.email": f.client.email,
    "client.phone": f.client.phone,
    "project.name": f.project.name,
    "project.address": site ? formatAddress(site) : null,
    "project.start": f.project.startDate && longDate(f.project.startDate),
    "project.end": f.project.endDate && longDate(f.project.endDate),
    "quote.ref": q?.quote.ref ?? null,
    "quote.accepted": f.quote ? longDate(f.quote.acceptedAt) : null,
    "price.net": q ? formatGBP(q.totals.net) : null,
    "price.vat": q ? formatGBP(q.totals.vat) : null,
    "price.total": q ? formatGBP(q.totals.total) : null,
  };
}

/** What the sections made from the quote show. */
export type BlockData = {
  scope: Pick<QuoteSnapshot, "sections" | "totals"> | null;
  payments: SnapshotStage[] | null;
  /** `online`: they can cancel with a button, because the contract is linked to a quote. */
  cancellation: { contact: Contact; online: boolean } | null;
};
export function blockData(f: ContractFacts): BlockData {
  const q = f.quote?.snapshot;
  const { address, email, phone } = f.company;
  return {
    scope: q ? { sections: q.sections, totals: q.totals } : null,
    payments: q?.paymentPlan?.length ? q.paymentPlan : null,
    // Someone has to be able to write to them: the notice is no use without an address or an email.
    cancellation: address || email ? { contact: { address, email, phone }, online: Boolean(q) } : null,
  };
}
export const blocksAvailable = (d: BlockData): Record<BlockKey, boolean> => ({ scope: d.scope !== null, payments: d.payments !== null, cancellation: d.cancellation !== null });

export type ContractSnapshot = {
  v: 1;
  title: string;
  versionNo: number;
  company: Pick<ContractFacts["company"], "name" | "tradingName" | "logoUrl" | "brandColour">;
  client: { name: string };
  project: { name: string };
  /** The quote this contract is for. */
  quote: { number: number; ref: string; title: string } | null;
  doc: ContractDoc;
  values: Values;
  blocks: BlockData;
  /** The company signs by sending it. */
  signedBy: { fullName: string; signature: string; date: string };
};

export const contractCancellationNotice = (s: Pick<ContractSnapshot, "company" | "blocks">, signedAt?: Date) =>
  s.blocks.cancellation ? cancellationNotice(s.company.tradingName ?? s.company.name, s.blocks.cancellation.contact, signedAt, { signing: true, online: s.blocks.cancellation.online }) : [];
export const contractCancellationForm = (s: Pick<ContractSnapshot, "company" | "client" | "project" | "blocks" | "quote">) =>
  s.blocks.cancellation ? cancellationForm(s.company.tradingName ?? s.company.name, s.blocks.cancellation.contact, { title: s.project.name, ref: s.quote?.ref ?? "building contract" }, s.client.name) : "";

/** When a payment falls due, in words. */
export const stageDue = (p: { dueKind: string; dueDate: string | null }) => (p.dueKind === "on_acceptance" ? "When you sign" : p.dueKind === "date" && p.dueDate ? longDate(p.dueDate) : "When we reach this stage");
const qty = (n: number) => String(Number(n.toFixed(3)));

/** The whole contract as text: the copy the client gets by email, which nobody can change afterwards. */
export function contractText(s: ContractSnapshot, signed?: { fullName: string; signature: string; at: Date; startEarly: string | null; ref: string }): string {
  const out: string[] = [s.title.toUpperCase(), `${s.company.name} and ${s.client.name}`, ""];
  let n = 0;
  const list = (l: List, indent: string) =>
    l.content.forEach((li, i) => {
      li.content.forEach((c, j) => {
        if (c.type === "paragraph") out.push(`${indent}${j === 0 ? (l.type === "orderedList" ? `${i + 1}. ` : "- ") : "  "}${inlineText(c.content, s.values)}`);
        else list(c, `${indent}  `);
      });
    });
  const block = (b: Block) => {
    if (b.type === "heading") {
      if (s.doc.numbered && b.attrs.level === 2) n += 1;
      out.push("", `${s.doc.numbered && b.attrs.level === 2 ? `${n}. ` : ""}${inlineText(b.content, s.values)}`);
    } else if (b.type === "paragraph") out.push(inlineText(b.content, s.values));
    else if (b.type !== "quoteBlock") list(b, "");
    else if (b.attrs.key === "scope" && s.blocks.scope) {
      for (const sec of s.blocks.scope.sections) {
        out.push("", `${sec.name}: ${formatGBP(sec.total)}`);
        for (const l of sec.lines) out.push(`- ${l.name} (${qty(l.qty)} ${l.unit}): ${formatGBP(l.total)}${l.kind === "pc_sum" ? " [PC sum]" : l.kind === "provisional" ? " [Provisional sum]" : ""}${l.note ? `\n  ${l.note}` : ""}`);
      }
      const t = s.blocks.scope.totals;
      out.push("", `Before VAT: ${formatGBP(t.net)}`, `VAT: ${formatGBP(t.vat)}`, `Total: ${formatGBP(t.total)}`);
    } else if (b.attrs.key === "payments") for (const p of s.blocks.payments ?? []) out.push(`- ${p.label}: ${formatGBP(p.amount)} (${stageDue(p)})`);
    else if (b.attrs.key === "cancellation") {
      for (const c of contractCancellationNotice(s, signed?.at)) out.push(c.heading, c.body);
      out.push("", "Cancellation form (only fill this in if you want to cancel)", contractCancellationForm(s));
    }
  };
  s.doc.content.forEach(block);
  out.push("", "SIGNATURES", `For ${s.company.name}: ${s.signedBy.signature} (${s.signedBy.fullName}), ${longDate(s.signedBy.date)}`);
  if (signed) out.push(`${s.client.name}: ${signed.signature} (${signed.fullName}), ${longDate(signed.at)}`, ...(signed.startEarly ? [`They also asked: "${signed.startEarly}"`] : []), `Signed online. Reference ${signed.ref}`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

// ── What the server accepts ──────────────────────────────────────────────────

const title = z.string().trim().min(1, "Give the contract a name").max(TEXT.name);
export const contractCreateInput = z.strictObject({
  projectId: id,
  /** A ready-made one, one of the company's templates, or empty. */
  from: z.string().regex(/^(ready:(homeowner|business)|template:[0-9a-f-]{36}|blank)$/),
});
export const contractSaveInput = z.strictObject({ id, revision: z.number().int().min(1), title, doc: contractDoc });
export const templateFromInput = z.strictObject({ contractId: id, name: title });
export const templateSaveInput = z.strictObject({ id, revision: z.number().int().min(1), title, kind: z.enum(CONTRACT_KINDS), doc: contractDoc });
export const contractSendInput = z.strictObject({ id, revision: z.number().int().min(1), fullName: singleLine(TEXT.name), signature: singleLine(TEXT.name), email: z.boolean() });
export const contractSignInput = z.strictObject({ fullName: singleLine(TEXT.name), signature: singleLine(TEXT.name), contentHash: z.string().regex(/^[0-9a-f]{64}$/), startEarly: z.boolean() });
export const contractChangeInput = z.strictObject({ note: multiLine(TEXT.note).pipe(z.string().min(1)) });

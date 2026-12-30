"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { MAX_PHOTO_BYTES, orgFileKey, sniffDocument, sniffImage } from "@/core/files";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { DRAWING_PART_BYTES, MAX_DRAWINGS, drawingStartInput, takeoffDetailsInput, takeoffDoc, takeoffSaveInput, workSetInput } from "@/core/takeoff/doc";
import { takeoffToQuoteInput } from "@/core/takeoff/quote";
import { clientOptions } from "@/db/clients";
import { draftQuotesFor } from "@/db/floorplans";
import { QuoteError } from "@/db/quotes";
import {
  TakeoffError,
  addDrawingPart,
  copyTakeoff,
  createTakeoff,
  deleteSet,
  deleteTakeoff,
  detachPages,
  getDrawing,
  getTakeoff,
  quotesWithTakeoff,
  saveSet,
  saveTakeoff,
  sendTakeoffToQuote,
  startDrawing,
  updateTakeoffDetails,
  type TakeoffErrorReason,
} from "@/db/takeoffs";
import { planBlock } from "@/server/plan";
import { QUOTE_MESSAGES } from "@/server/quote-messages";
import { deleteObject, putObject, randomName, storageConfigured } from "@/server/storage";

export type TakeoffResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; conflict?: boolean };

const MESSAGES: Record<TakeoffErrorReason, string> = {
  not_found: "This takeoff was deleted somewhere else.",
  conflict: "Someone else has saved this takeoff since you opened it.",
  too_many: "You've reached the most takeoffs a company can have. Delete some you don't need.",
  bad_link: "That project or client isn't there any more. Choose another.",
  too_many_drawings: `A takeoff can have up to ${MAX_DRAWINGS} drawing files. Start another takeoff for the rest.`,
  upload: "The upload was interrupted. Add the drawing again.",
  too_many_sets: "You've reached the most saved sets a company can have. Delete some you don't use.",
  bad_page: "The marked-up drawing didn't upload properly. Try again.",
};
const SUPPORT = "Changed a takeoff";
const NO_QUOTES = "Your role can't change quotes.";

class StoreError extends Error {}

async function change<T extends object>(fn: (s: Session) => Promise<T>, refresh = true, support?: string): Promise<TakeoffResult<T>> {
  const session = await getActionSession(support);
  if (!can(session.role, "projects.edit")) return { ok: false, message: "Your role can't change takeoffs." };
  const blocked = await planBlock("takeoffs");
  if (blocked) return { ok: false, message: blocked };
  try {
    const result = await fn(session);
    if (refresh) revalidatePath("/app/takeoffs", "layout");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof TakeoffError) return { ok: false, message: MESSAGES[error.reason], conflict: error.reason === "conflict" };
    if (error instanceof QuoteError) return { ok: false, message: QUOTE_MESSAGES[error.reason] };
    if (error instanceof StoreError) return { ok: false, message: error.message };
    throw error;
  }
}
const invalid = (error: z.ZodError) => ({
  ok: false as const,
  message: error.issues[0]?.path[0] === "name" ? "Give it a name." : "Something in the takeoff isn't valid. Undo the last change and try again.",
});
const notFound = { ok: false as const, message: MESSAGES.not_found };
const discard = async (keys: string[]) => void (await Promise.all(keys.map(deleteObject)));

export async function createTakeoffAction(input: unknown): Promise<TakeoffResult<{ id: string }>> {
  const p = takeoffDetailsInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => createTakeoff(tx, s.orgId, p.data, s.memberId)) }), true, "Created a takeoff");
}

/** Autosave. Doesn't refresh the page: the editor already shows the latest. */
export async function saveTakeoffAction(input: unknown): Promise<TakeoffResult<{ revision: number }>> {
  const p = takeoffSaveInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ revision: await withSession(s, (tx) => saveTakeoff(tx, s.orgId, p.data)) }), false, SUPPORT);
}

const copyInput = z.object({ takeoffId: id, name: takeoffDetailsInput.shape.name, doc: takeoffDoc });
export async function copyTakeoffAction(input: unknown): Promise<TakeoffResult<{ id: string }>> {
  const p = copyInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => copyTakeoff(tx, s.orgId, p.data, s.memberId)) }), false, "Created a takeoff");
}

export async function updateTakeoffAction(takeoffId: string, input: unknown): Promise<TakeoffResult> {
  const p = takeoffDetailsInput.safeParse(input);
  if (!id.safeParse(takeoffId).success) return notFound;
  if (!p.success) return invalid(p.error);
  return change(async (s) => (await withSession(s, (tx) => updateTakeoffDetails(tx, s.orgId, takeoffId, p.data)), {}), true, SUPPORT);
}

export async function deleteTakeoffAction(takeoffId: string): Promise<TakeoffResult> {
  if (!id.safeParse(takeoffId).success) return notFound;
  return change(async (s) => {
    await discard(await withSession(s, (tx) => deleteTakeoff(tx, s.orgId, takeoffId)));
    return {};
  });
}

// ── Drawings, sent in parts ──────────────────────────────────────────────────

export async function startDrawingAction(input: unknown): Promise<TakeoffResult<{ fileId: string }>> {
  if (!storageConfigured()) return { ok: false, message: "File storage isn't set up yet, so drawings can't be added." };
  const p = drawingStartInput.safeParse(input);
  if (!p.success) return { ok: false, message: "That drawing can't be used. It may be empty or too big." };
  return change(
    async (s) => {
      const { fileId, stale } = await withSession(s, (tx) => startDrawing(tx, s.orgId, p.data));
      await discard(stale);
      return { fileId };
    },
    false,
    "Added a drawing to a takeoff",
  );
}

/** One part, in order. The first must start like a PDF or a picture, whatever the file is called. */
export async function sendDrawingPartAction(form: FormData): Promise<TakeoffResult<{ done: boolean }>> {
  const [fileId, index, part] = [form.get("fileId"), Number(form.get("index")), form.get("part")];
  if (!id.safeParse(fileId).success || !Number.isInteger(index) || index < 0 || !(part instanceof File) || part.size === 0 || part.size > DRAWING_PART_BYTES)
    return { ok: false, message: MESSAGES.upload };
  return change(
    async (s) => {
      const file = await withSession(s, (tx) => getDrawing(tx, s.orgId, fileId as string));
      const count = file ? Math.ceil(file.bytes / DRAWING_PART_BYTES) : 0;
      const last = index === count - 1;
      if (!file || file.ready || file.parts.length !== index || index >= count || part.size !== (last ? file.bytes - index * DRAWING_PART_BYTES : DRAWING_PART_BYTES))
        throw new TakeoffError("upload");
      const bytes = new Uint8Array(await part.arrayBuffer());
      const type = index === 0 ? sniffDocument(bytes) : null;
      if (index === 0 && !type) throw new StoreError("Add a PDF, or a JPEG, PNG or WebP picture. For a CAD file, ask for it as a PDF.");
      const key = orgFileKey(s.orgId, "takeoffs", randomName(), "part");
      const stored = await putObject(key, bytes, "application/octet-stream");
      if (!stored.ok) throw new StoreError(stored.message);
      try {
        await withSession(s, (tx) => addDrawingPart(tx, s.orgId, file.id, index, key, type?.mime ?? null, last));
      } catch (error) {
        await deleteObject(key);
        throw error;
      }
      return { done: last };
    },
    false,
    "read",
  );
}

// ── Sets of work ─────────────────────────────────────────────────────────────

export async function saveSetAction(input: unknown): Promise<TakeoffResult<{ id: string }>> {
  const p = workSetInput.safeParse(input);
  if (!p.success) return invalid(p.error);
  return change(async (s) => ({ id: await withSession(s, (tx) => saveSet(tx, s.orgId, p.data)) }), false, "Changed a saved set of work");
}
export async function deleteSetAction(setId: string): Promise<TakeoffResult> {
  if (!id.safeParse(setId).success) return notFound;
  return change(async (s) => (await withSession(s, (tx) => deleteSet(tx, s.orgId, setId)), {}), false);
}

// ── Quotes ───────────────────────────────────────────────────────────────────

const optionsFor = (s: Session, takeoffId: string) =>
  withSession(s, async (tx) => {
    const t = await getTakeoff(tx, s.orgId, takeoffId);
    if (!t) throw new TakeoffError("not_found");
    const on = await quotesWithTakeoff(tx, s.orgId, takeoffId);
    return {
      clientId: t.clientId,
      drafts: (await draftQuotesFor(tx, s.orgId, t.clientId)).map((q) => {
        const link = on.find((o) => o.id === q.id);
        return { ...q, sent: link?.sent ?? 0, pages: link?.pages ?? 0 };
      }),
      clients: (await clientOptions(tx, s.orgId, t.clientId ?? undefined)).map(({ id, name }) => ({ id, name })),
    };
  });
export type TakeoffQuoteOptions = Awaited<ReturnType<typeof optionsFor>>;

export async function takeoffQuoteOptionsAction(takeoffId: string): Promise<TakeoffResult<{ options: TakeoffQuoteOptions }>> {
  if (!id.safeParse(takeoffId).success) return notFound;
  if (!can((await getActionSession("read")).role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  return change(async (s) => ({ options: await optionsFor(s, takeoffId) }), false, "read");
}

/** A marked-up page, drawn in the browser, for the client to see with the quote. */
export async function uploadMarkupAction(form: FormData): Promise<TakeoffResult<{ key: string }>> {
  if (!can((await getActionSession("read")).role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  if (!storageConfigured()) return { ok: false, message: "File storage isn't set up yet, so drawings can't be attached." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_PHOTO_BYTES * 2) return { ok: false, message: MESSAGES.bad_page };
  return change(
    async (s) => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (sniffImage(bytes)?.ext !== "jpg") throw new TakeoffError("bad_page");
      const key = orgFileKey(s.orgId, "takeoffs", randomName(), "jpg");
      const stored = await putObject(key, bytes, "image/jpeg");
      if (!stored.ok) throw new StoreError(stored.message);
      return { key };
    },
    false,
    "read",
  );
}

export async function takeoffToQuoteAction(input: unknown): Promise<TakeoffResult<{ quoteId: string; added: number; updated: number; gone: string[] }>> {
  if (!can((await getActionSession("read")).role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  const p = takeoffToQuoteInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Check the title and the names of the work, then try again." };
  const result = await change(
    async (s) => {
      const { stale, ...done } = await withSession(s, (tx) => sendTakeoffToQuote(tx, s.orgId, p.data));
      await discard(stale);
      return done;
    },
    true,
    "Put a takeoff on a draft quote",
  );
  if (result.ok) revalidatePath("/app/quotes", "layout");
  return result;
}

/** Take the drawings off a draft quote. Allowed on any plan, like taking a floor plan off. */
export async function detachPagesAction(quoteId: string, takeoffId: string): Promise<TakeoffResult> {
  if (!id.safeParse(quoteId).success || !id.safeParse(takeoffId).success) return notFound;
  const s = await getActionSession("Changed a draft quote");
  if (!can(s.role, "quotes.edit")) return { ok: false, message: NO_QUOTES };
  try {
    await discard(await withSession(s, (tx) => detachPages(tx, s.orgId, quoteId, takeoffId)));
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: QUOTE_MESSAGES[error.reason] };
    throw error;
  }
  revalidatePath(`/app/quotes/${quoteId}`);
  return { ok: true };
}

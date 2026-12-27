/**
 * Reading a contract a company already uses (Word, PDF, or a photo or scan) into an editable template. The
 * file is only read, never kept. See src/core/contracts/import.ts for what the AI is and isn't trusted with.
 */
import "server-only";
import mammoth from "mammoth";
import sharp from "sharp";
import { extractImages, extractText, getDocumentProxy } from "unpdf";
import { MARKS, textBlocks, type ContractDoc, type ContractKind, type Inline } from "@/core/contracts/doc";
import { READER_PROMPT, applyReading, blocksToDoc, linesToBlocks, mergeReadings, readerChunks, readingSchema, type ReadBlock, type Reading } from "@/core/contracts/import";
import type { FieldKey } from "@/core/contracts/fields";
import { MAX_FILE_BYTES, sniffDocument } from "@/core/files";
import { aiConfigured, aiReadsPictures, askAi, askAiFor } from "./ai";

export type ContractReading = { doc: ContractDoc; kind: ContractKind | null; found: FieldKey[]; /** How far the AI got. */ read: "all" | "part" | "none"; pictures: boolean };
export type ContractReadResult = { ok: true; reading: ContractReading } | { ok: false; message: string };

const MAX_PAGES = 60;
const MAX_PICTURE_PAGES = 12;
const MAX_UNZIPPED = 40_000_000;
/** Longest we'll keep someone waiting for the AI. What it's read by then is used. */
const TIME = 80_000;

const no = (message: string): ContractReadResult => ({ ok: false, message });
const UNREADABLE = "We couldn't read that file. Try saving it again as a Word document (.docx) or a PDF.";

/** How big a zip says it is when unpacked, from its directory, and whether it's a Word document. */
export function inspectZip(b: Uint8Array): { word: boolean; size: number } | null {
  if (b.length < 22 || b[0] !== 0x50 || b[1] !== 0x4b) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  let at = v.getUint32(end + 16, true);
  let size = 0;
  let word = false;
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    if (at + 46 > b.length || v.getUint32(at, true) !== 0x02014b50) return null;
    size += v.getUint32(at + 24, true);
    const name = v.getUint16(at + 28, true);
    if (new TextDecoder().decode(b.subarray(at + 46, at + 46 + name)) === "word/document.xml") word = true;
    at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return { word, size };
}

type WordNode = { type: string; value?: string; children?: WordNode[]; styleName?: string | null; numbering?: { isOrdered: boolean; level: string | number } | null; isBold?: boolean; isItalic?: boolean; isUnderline?: boolean };

/** Word's own structure, so headings, lists and bold come through. */
export function wordBlocks(root: WordNode): ReadBlock[] {
  const runs = (n: WordNode, marks: { type: (typeof MARKS)[number] }[] = []): Inline[] =>
    (n.children ?? []).flatMap((c): Inline[] => {
      if (c.type === "text" && c.value) return [marks.length ? { type: "text", text: c.value, marks } : { type: "text", text: c.value }];
      if (c.type === "tab") return [{ type: "text", text: " " }];
      if (c.type === "break") return [{ type: "hardBreak" }];
      const on = { bold: c.isBold, italic: c.isItalic, underline: c.isUnderline };
      return runs(c, c.type === "run" ? MARKS.filter((m) => on[m]).map((type) => ({ type })) : marks);
    });
  const out: ReadBlock[] = [];
  const walk = (n: WordNode) => {
    for (const c of n.children ?? []) {
      if (c.type !== "paragraph") {
        // Tables are read a cell at a time: the words matter, not the grid.
        walk(c);
        continue;
      }
      const inline = runs(c);
      const text = inline.map((r) => (r.type === "text" ? r.text : " ")).join("").trim();
      if (!text) continue;
      const style = c.styleName ?? "";
      const level = Number(c.numbering?.level ?? 0);
      const bold = inline.every((r) => r.type !== "text" || !r.text.trim() || r.marks?.some((m) => m.type === "bold"));
      const short = text.length <= 80 && !/[.;,]$/.test(text);
      const plain = inline.map((r): Inline => (r.type === "text" ? { type: "text", text: r.text } : r));
      if (/^title$/i.test(style)) out.push({ text, runs: plain, heading: 3 });
      else if (/^heading [1-9]/i.test(style) && text.length <= 200) out.push({ text, runs: plain, heading: /1|2/.test(style) ? 2 : 3, numberedHeading: Boolean(c.numbering?.isOrdered) });
      else if (c.numbering?.isOrdered && level === 0 && short && (bold || text === text.toUpperCase())) out.push({ text, runs: plain, heading: 2, numberedHeading: true });
      else if (c.numbering) out.push({ text, runs: inline, list: { ordered: c.numbering.isOrdered, level } });
      else if (short && bold && text.split(" ").length <= 10) out.push({ text, runs: plain, heading: 2 });
      else out.push({ text, runs: inline });
    }
  };
  walk(root);
  return out;
}

async function readWord(bytes: Uint8Array): Promise<ReadBlock[]> {
  let root: WordNode | null = null;
  await mammoth.convertToHtml(
    { buffer: Buffer.from(bytes) },
    {
      transformDocument: (d: WordNode) => {
        root = d;
        // Only the structure is wanted: skip turning it into a web page.
        return { ...d, children: [] };
      },
    },
  );
  return root ? wordBlocks(root) : [];
}

const picture = async (input: Buffer, raw?: { width: number; height: number; channels: 1 | 2 | 3 | 4 }) =>
  `data:image/jpeg;base64,${(await sharp(input, { ...(raw && { raw }), limitInputPixels: 60_000_000 }).rotate().resize({ width: 1_600, height: 2_200, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 75 }).toBuffer()).toString("base64")}`;

const COPY = "Copy out every word on this page of a contract, exactly as written, in reading order. Keep line breaks between paragraphs, headings and list items. Reply with the text only. Don't summarise, correct or add anything. If a word can't be read, write [unreadable].";

/** Photos and scans: a model that reads pictures copies the words out first. */
async function readPictures(images: string[], deadline: number): Promise<string[] | null> {
  const pages: string[] = [];
  for (const image of images) {
    const text = await askAi({ system: COPY, text: "Copy out this page.", images: [image], maxTokens: 4_000, deadline });
    if (!text) return null;
    pages.push(text);
  }
  return pages;
}

export async function readContract(file: FormDataEntryValue | null): Promise<ContractReadResult> {
  if (!(file instanceof File) || file.size === 0) return no("Choose a file first.");
  if (file.size > MAX_FILE_BYTES) return no("That file is over 4 MB. Save a smaller copy, or remove the pictures from it, and try again.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const deadline = Date.now() + TIME;
  let blocks: ReadBlock[];
  let pictures = false;
  try {
    const zip = inspectZip(bytes);
    const type = sniffDocument(bytes);
    if (zip) {
      if (!zip.word) return no("That isn't a Word document or a PDF. Save it as one of those and try again.");
      if (zip.size > MAX_UNZIPPED) return no("That document is too big to read. Remove the pictures from it and try again.");
      blocks = await readWord(bytes);
    } else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return no("That's an older Word file (.doc). Open it in Word, choose Save As, pick .docx, then upload that.");
    else if (type) {
      let images: string[] = [];
      let pages: string[] = [];
      if (type.mime === "application/pdf") {
        const pdf = await getDocumentProxy(bytes);
        if (pdf.numPages > MAX_PAGES) return no(`That PDF has ${pdf.numPages} pages. We can read up to ${MAX_PAGES}.`);
        pages = (await extractText(pdf, { mergePages: false })).text;
        // Barely any words means it's a scan: the pages are pictures.
        if (pages.join("").replace(/\s/g, "").length < 80 * pdf.numPages && aiReadsPictures() && pdf.numPages <= MAX_PICTURE_PAGES)
          for (let n = 1; n <= pdf.numPages; n++) {
            const biggest = (await extractImages(pdf, n)).sort((a, b) => b.width * b.height - a.width * a.height)[0];
            if (biggest) images.push(await picture(Buffer.from(biggest.data), { width: biggest.width, height: biggest.height, channels: Math.round(biggest.data.length / (biggest.width * biggest.height)) as 1 | 3 | 4 }));
          }
        else if (pages.join("").trim().length < 200) return no(aiReadsPictures() ? `That's a scan with ${pdf.numPages} pages. We can read scans of up to ${MAX_PICTURE_PAGES}.` : "That PDF is a scan, so there's no text in it for us to read. Upload the Word document it came from, or a PDF saved from Word.");
      } else if (aiReadsPictures()) images = [await picture(Buffer.from(bytes))];
      else return no("We can't read photos of contracts yet. Upload a Word document (.docx) or a PDF.");
      if (images.length) {
        const copied = await readPictures(images, deadline);
        if (!copied) return no("We couldn't read those pages just now. Try again in a few minutes, or upload a Word document or a PDF saved from Word.");
        pages = copied;
        pictures = true;
      }
      blocks = linesToBlocks(pages);
    } else return no("Upload a Word document (.docx) or a PDF.");
  } catch (error) {
    console.error("Reading a contract failed", error instanceof Error ? error.name : "unknown");
    return no(UNREADABLE);
  }
  const doc = blocksToDoc(blocks);
  if (!doc) return no("That contract is too long to turn into a template. Upload just the terms, without drawings or schedules.");
  if (textBlocks(doc).length === 0) return no("We couldn't find any words in that file. Try a Word document or a PDF saved from Word.");

  if (!aiConfigured()) return { ok: true, reading: { doc, kind: null, found: [], read: "none", pictures } };
  const chunks = readerChunks(doc);
  const readings: Reading[] = [];
  for (const text of chunks) {
    const r = await askAiFor(readingSchema, { system: READER_PROMPT, text, deadline });
    if (r) readings.push(r);
    else if (Date.now() + 2_000 > deadline) break;
  }
  if (!readings.length) return { ok: true, reading: { doc, kind: null, found: [], read: "none", pictures } };
  const merged = mergeReadings(readings);
  const applied = applyReading(doc, merged);
  return { ok: true, reading: { ...applied, kind: merged.kind, read: readings.length === chunks.length ? "all" : "part", pictures } };
}

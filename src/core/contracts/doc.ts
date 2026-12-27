/**
 * The contract document: headings, paragraphs and lists, with auto-filled details (`field`) and sections made
 * from the quote (`block`). Plain JSON in the shape the text editor (Tiptap) uses. It's rebuilt from known
 * parts on the way in (`cleanDoc`), never stored as sent, so nothing else can ride along. No HTML anywhere.
 */
import { z } from "zod";
import { isBlockKey, isFieldKey, type BlockKey, type FieldKey } from "./fields";

export const CONTRACT_KINDS = ["homeowner", "business"] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];
export const CONTRACT_KIND_LABEL: Record<ContractKind, string> = { homeowner: "Homeowner", business: "Business" };

export const MARKS = ["bold", "italic", "underline"] as const;
export type Mark = { type: (typeof MARKS)[number] };
export type TextNode = { type: "text"; text: string; marks?: Mark[] };
export type FieldNode = { type: "field"; attrs: { key: FieldKey } };
export type Inline = TextNode | FieldNode | { type: "hardBreak" };
export type Heading = { type: "heading"; attrs: { level: 2 | 3 }; content?: Inline[] };
export type Paragraph = { type: "paragraph"; content?: Inline[] };
export type ListItem = { type: "listItem"; content: (Paragraph | List)[] };
export type List = { type: "bulletList" | "orderedList"; content: ListItem[] };
export type QuoteBlock = { type: "quoteBlock"; attrs: { key: BlockKey } };
export type Block = Heading | Paragraph | List | QuoteBlock;
/** `numbered`: clause headings get 1, 2, 3 by themselves, so adding or removing one never leaves a gap. */
export type ContractDoc = { v: 1; numbered: boolean; content: Block[] };

export const DOC_LIMITS = { nodes: 6_000, text: 200_000, depth: 5 } as const;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

type Raw = { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; marks?: unknown; content?: unknown };
const kids = (n: Raw): Raw[] => (Array.isArray(n.content) ? n.content.filter((c): c is Raw => typeof c === "object" && c !== null) : []);

/** Rebuild a document from what the editor or an import sent. Null if it isn't one, or is too big. */
export function cleanDoc(raw: unknown): ContractDoc | null {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as Raw).content)) return null;
  let nodes = 0;
  let chars = 0;
  const count = () => {
    nodes += 1;
  };
  const inline = (n: Raw): Inline[] =>
    kids(n).flatMap((c): Inline[] => {
      count();
      if (c.type === "hardBreak") return [{ type: "hardBreak" }];
      if (c.type === "field" && isFieldKey(c.attrs?.key)) return [{ type: "field", attrs: { key: c.attrs.key } }];
      if (c.type !== "text" || typeof c.text !== "string") return [];
      const text = c.text.replace(CONTROL, "").replace(/\n/g, " ");
      if (!text) return [];
      chars += text.length;
      const has = new Set(Array.isArray(c.marks) ? c.marks.map((m: Raw) => m?.type) : []);
      const marks = MARKS.filter((m) => has.has(m)).map((type) => ({ type }));
      return [marks.length ? { type: "text", text, marks } : { type: "text", text }];
    });
  const withInline = <T extends object>(node: T, n: Raw): T => {
    const content = inline(n);
    return content.length ? { ...node, content } : node;
  };
  const list = (n: Raw, depth: number): List[] => {
    if (depth > DOC_LIMITS.depth) return [];
    const content = kids(n).flatMap((li): ListItem[] => {
      if (li.type !== "listItem") return [];
      count();
      const inner = kids(li).flatMap((c): (Paragraph | List)[] => {
        count();
        if (c.type === "paragraph") return [withInline<Paragraph>({ type: "paragraph" }, c)];
        return c.type === "bulletList" || c.type === "orderedList" ? list(c, depth + 1) : [];
      });
      if (inner[0]?.type !== "paragraph") inner.unshift({ type: "paragraph" });
      return [{ type: "listItem", content: inner }];
    });
    return content.length ? [{ type: n.type as List["type"], content }] : [];
  };
  const content = kids(raw as Raw).flatMap((n): Block[] => {
    count();
    switch (n.type) {
      case "heading":
        return [withInline<Heading>({ type: "heading", attrs: { level: n.attrs?.level === 3 ? 3 : 2 } }, n)];
      case "paragraph":
        return [withInline<Paragraph>({ type: "paragraph" }, n)];
      case "bulletList":
      case "orderedList":
        return list(n, 1);
      case "quoteBlock":
        return isBlockKey(n.attrs?.key) ? [{ type: "quoteBlock", attrs: { key: n.attrs.key } }] : [];
      default:
        return [];
    }
  });
  if (nodes > DOC_LIMITS.nodes || chars > DOC_LIMITS.text) return null;
  return { v: 1, numbered: (raw as { numbered?: unknown }).numbered === true, content };
}

export const contractDoc = z.unknown().transform((raw, ctx): ContractDoc => {
  const doc = cleanDoc(raw);
  if (doc) return doc;
  ctx.addIssue({ code: "custom", message: "This contract is too long to save. Split some of it into a separate document." });
  return z.NEVER;
});

/** Every run of words in the document, in reading order: headings, paragraphs and list items. */
export function textBlocks(doc: ContractDoc): (Heading | Paragraph)[] {
  const out: (Heading | Paragraph)[] = [];
  const list = (l: List) => {
    for (const li of l.content) for (const c of li.content) if (c.type === "paragraph") out.push(c);
      else list(c);
  };
  for (const b of doc.content) {
    if (b.type === "heading" || b.type === "paragraph") out.push(b);
    else if (b.type !== "quoteBlock") list(b);
  }
  return out;
}

/** The words of one block. Fields show as their value, or as nothing if `values` isn't given. */
export const inlineText = (content: Inline[] | undefined, values?: Partial<Record<FieldKey, string | null>>): string =>
  (content ?? []).map((n) => (n.type === "text" ? n.text : n.type === "hardBreak" ? "\n" : (values?.[n.attrs.key] ?? ""))).join("");

/** Something still to fill in is written in [square brackets]. */
export const BLANK = /\[[^[\]\n]{1,200}\]/g;

export const findBlanks = (doc: ContractDoc): string[] => textBlocks(doc).flatMap((b) => inlineText(b.content).match(BLANK) ?? []);

export function fieldsIn(doc: ContractDoc): FieldKey[] {
  const found = new Set<FieldKey>();
  for (const b of textBlocks(doc)) for (const n of b.content ?? []) if (n.type === "field") found.add(n.attrs.key);
  return [...found];
}
export const hasBlock = (doc: ContractDoc, key: BlockKey) => doc.content.some((b) => b.type === "quoteBlock" && b.attrs.key === key);
export const isEmptyDoc = (doc: ContractDoc) => !doc.content.some((b) => b.type === "quoteBlock") && textBlocks(doc).every((b) => !b.content?.length);

/** What has to be sorted out before a contract can go to the client. */
export type Problem = { kind: "blank"; text: string } | { kind: "field"; key: FieldKey } | { kind: "block"; key: BlockKey };
export function problemsWith(doc: ContractDoc, values: Partial<Record<FieldKey, string | null>>, available: Record<BlockKey, boolean>): Problem[] {
  return [
    ...findBlanks(doc).map((text) => ({ kind: "blank" as const, text })),
    ...fieldsIn(doc).filter((key) => !values[key]).map((key) => ({ kind: "field" as const, key })),
    ...(["scope", "payments", "cancellation"] as const).filter((key) => hasBlock(doc, key) && !available[key]).map((key) => ({ kind: "block" as const, key })),
  ];
}

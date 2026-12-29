/**
 * The newsletter: what one can hold, and how it looks as an email. The text is plain JSON in the shape the
 * editor (Tiptap) uses, rebuilt from known parts on the way in (`cleanNewsletter`), never stored as sent.
 */
import { z } from "zod";
import { COMPANY_LINE } from "@/core/company";
import { escapeHtml, renderEmail } from "@/core/email-template";
import { TEXT } from "@/core/limits";

const MARKS = ["bold", "italic"] as const;
export type NewsMark = { type: (typeof MARKS)[number] } | { type: "link"; attrs: { href: string } };
export type NewsInline = { type: "text"; text: string; marks?: NewsMark[] } | { type: "hardBreak" };
export type NewsParagraph = { type: "paragraph"; content?: NewsInline[] };
export type NewsBlock =
  | { type: "heading"; attrs: { level: 2 }; content?: NewsInline[] }
  | NewsParagraph
  | { type: "bulletList" | "orderedList"; content: { type: "listItem"; content: NewsParagraph[] }[] };
export type NewsDoc = { v: 1; content: NewsBlock[] };

export const NEWS_LIMITS = { nodes: 2_000, text: 30_000 } as const;
export const EMPTY_NEWS: NewsDoc = { v: 1, content: [{ type: "paragraph" }] };
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** A link people can safely be sent: a web page or an email address. "builder-os.co.uk/blog" gets its https. */
export function cleanLink(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s || s.length > 500 || /\s/.test(s)) return null;
  const typed = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[\w.-]+\.[a-z]{2,}:\d/i.test(s) ? s : /^[^/@]+@[^/@]+\.[^/@]+$/.test(s) ? `mailto:${s}` : `https://${s}`;
  try {
    const url = new URL(typed);
    if (url.protocol === "mailto:") return url.href;
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && !url.username ? url.href : null;
  } catch {
    return null;
  }
}

type Raw = { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; marks?: unknown; content?: unknown };
const kids = (n: Raw): Raw[] => (Array.isArray(n.content) ? n.content.filter((c): c is Raw => typeof c === "object" && c !== null) : []);

/** Rebuild what the editor sent. Null if it isn't a document, or is too long. */
export function cleanNewsletter(raw: unknown): NewsDoc | null {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as Raw).content)) return null;
  let nodes = 0;
  let chars = 0;
  const inline = (n: Raw): NewsInline[] =>
    kids(n).flatMap((c): NewsInline[] => {
      nodes++;
      if (c.type === "hardBreak") return [{ type: "hardBreak" }];
      if (c.type !== "text" || typeof c.text !== "string") return [];
      const text = c.text.replace(CONTROL, "").replace(/\n/g, " ");
      if (!text) return [];
      chars += text.length;
      const sent = (Array.isArray(c.marks) ? c.marks : []) as (Raw | null)[];
      const marks: NewsMark[] = MARKS.filter((m) => sent.some((x) => x?.type === m)).map((type) => ({ type }));
      const href = cleanLink(sent.find((x) => x?.type === "link")?.attrs?.href);
      if (href) {
        marks.push({ type: "link", attrs: { href } });
        chars += href.length;
      }
      return [marks.length ? { type: "text", text, marks } : { type: "text", text }];
    });
  const withInline = <T extends object>(node: T, n: Raw): T => {
    const content = inline(n);
    return content.length ? { ...node, content } : node;
  };
  const content = kids(raw as Raw).flatMap((n): NewsBlock[] => {
    nodes++;
    if (n.type === "heading") return [withInline({ type: "heading" as const, attrs: { level: 2 as const } }, n)];
    if (n.type === "paragraph") return [withInline<NewsParagraph>({ type: "paragraph" }, n)];
    if (n.type !== "bulletList" && n.type !== "orderedList") return [];
    const items = kids(n)
      .filter((li) => li.type === "listItem")
      .map((li) => {
        nodes++;
        const inner = kids(li)
          .filter((c) => c.type === "paragraph")
          .map((c) => withInline<NewsParagraph>({ type: "paragraph" }, c));
        return { type: "listItem" as const, content: inner.length ? inner : [{ type: "paragraph" as const }] };
      });
    return items.length ? [{ type: n.type, content: items }] : [];
  });
  return nodes > NEWS_LIMITS.nodes || chars > NEWS_LIMITS.text ? null : { v: 1, content };
}

const line = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.replace(/[\u0000-\u001F\u007F]+/g, " "));

/** What's saved as you type. Unfinished is fine; `newsletterProblems` says what's missing before it's sent. */
export const newsletterInput = z.object({
  subject: line(TEXT.name),
  preview: line(TEXT.name),
  buttonLabel: line(TEXT.short),
  buttonUrl: line(500),
  doc: z.unknown().transform((raw, ctx): NewsDoc => {
    const doc = cleanNewsletter(raw);
    if (doc) return doc;
    ctx.addIssue({ code: "custom", message: "This is too long to save. Cut it down, or split it over two newsletters." });
    return z.NEVER;
  }),
});
export type Newsletter = z.infer<typeof newsletterInput>;

const words = (content?: NewsInline[]) => (content ?? []).map((n) => (n.type === "text" ? n.text : " ")).join("");
const blockWords = (b: NewsBlock): string =>
  "attrs" in b || b.type === "paragraph" ? words(b.content) : b.content.map((li) => li.content.map((p) => words(p.content)).join(" ")).join(" ");

/** What has to be sorted out before it can go. */
export function newsletterProblems(n: Newsletter): string[] {
  const out: string[] = [];
  if (!n.subject.trim()) out.push("Add a subject.");
  if (!n.doc.content.some((b) => blockWords(b).trim())) out.push("Write something in the newsletter.");
  if (n.buttonLabel.trim() && !cleanLink(n.buttonUrl)) out.push("Give the button a web address that works.");
  if (n.buttonUrl.trim() && !n.buttonLabel.trim()) out.push("Say what the button should read.");
  return out;
}

/** Resend fills in {{{these}}} for each person, so braces somebody typed must never look like one. */
const noFields = (s: string) => s.replace(/\{(?=\{)/g, "{ ");
const noFieldsUrl = (s: string) => s.replace(/[{}]/g, encodeURIComponent);

const P = "font-size:15px;line-height:1.6;color:#33332F";
function inlineHtml(content: NewsInline[] = []): string {
  return content
    .map((n) => {
      if (n.type === "hardBreak") return "<br>";
      let html = escapeHtml(noFields(n.text));
      for (const m of n.marks ?? []) {
        if (m.type === "link") html = `<a href="${escapeHtml(noFieldsUrl(m.attrs.href))}" style="color:#B8481F;text-decoration:underline">${html}</a>`;
        else html = m.type === "bold" ? `<strong>${html}</strong>` : `<em>${html}</em>`;
      }
      return html;
    })
    .join("");
}
/** Neighbouring pieces of one link (part of it bold, say) print its address once. */
function inlineText(content: NewsInline[] = []): string {
  const href = (n?: NewsInline) => (n?.type === "text" ? n.marks?.flatMap((m) => (m.type === "link" ? [m.attrs.href] : []))[0] : undefined);
  return content.map((n, i) => (n.type === "hardBreak" ? "\n" : noFields(n.text) + (href(n) && href(n) !== href(content[i + 1]) ? ` (${noFieldsUrl(href(n)!)})` : ""))).join("");
}

function body(doc: NewsDoc): { html: string; text: string } {
  const full = doc.content.filter((b) => blockWords(b).trim());
  return {
    html: full
      .map((b) => {
        if (b.type === "heading") return `<h2 style="margin:24px 0 8px;font-size:17px;line-height:1.35;color:#10100F">${inlineHtml(b.content)}</h2>`;
        if (b.type === "paragraph") return `<p style="margin:0 0 14px;${P}">${inlineHtml(b.content)}</p>`;
        const tag = b.type === "bulletList" ? "ul" : "ol";
        return `<${tag} style="margin:0 0 14px;padding-left:22px;${P}">${b.content.map((li) => `<li style="margin:0 0 6px">${li.content.map((p) => inlineHtml(p.content)).join("<br>")}</li>`).join("")}</${tag}>`;
      })
      .join(""),
    text: full
      .map((b) => {
        if (b.type === "heading") return inlineText(b.content).toUpperCase();
        if (b.type === "paragraph") return inlineText(b.content);
        return b.content.map((li, i) => `${b.type === "bulletList" ? "-" : `${i + 1}.`} ${li.content.map((p) => inlineText(p.content)).join("\n  ")}`).join("\n");
      })
      .join("\n\n"),
  };
}

/** What Resend swaps in for each person on the list. */
export const RESEND_FIELDS = { greeting: "Hi {{{contact.first_name|there}}},", unsubscribe: "{{{RESEND_UNSUBSCRIBE_URL}}}" } as const;

/** The finished email. Without `fields` it's a sample, for the preview and the test. */
export function renderNewsletter(n: Newsletter, fields: { greeting: string; unsubscribe: string }): { subject: string; preview: string; html: string; text: string } {
  const subject = noFields(n.subject.trim());
  const preview = noFields(n.preview.trim());
  const href = n.buttonLabel.trim() ? cleanLink(n.buttonUrl) : null;
  return {
    subject,
    preview,
    ...renderEmail({
      company: { name: "Builder OS", brandColour: "#DB6235" },
      preheader: preview || subject,
      heading: subject,
      paragraphs: [fields.greeting],
      body: body(n.doc),
      button: href ? { label: noFields(n.buttonLabel.trim()), href: noFieldsUrl(href) } : undefined,
      footer: `${COMPANY_LINE} You're getting this because you asked for tips on builder-os.co.uk. Don't want these emails?`,
      unsubscribe: fields.unsubscribe,
    }),
  };
}

export const NEWS_STATUSES = ["draft", "sending", "scheduled", "sent"] as const;
export type NewsStatus = (typeof NEWS_STATUSES)[number];
/** A scheduled one has gone once its time has passed: Resend sends it, not us. */
export const newsStatus = (n: { status: string; scheduledFor: Date | null }, now = new Date()): NewsStatus =>
  n.status === "scheduled" && n.scheduledFor && n.scheduledFor <= now ? "sent" : (n.status as NewsStatus);

export type RemoteContact = { email: string; unsubscribed: boolean };
/**
 * What has to change at Resend so its copy matches our list, and who has unsubscribed there. Our list is the
 * real one: anyone at Resend who isn't on it goes, and an unsubscribe on either side always wins.
 */
export function matchList(ours: { email: string; firstName: string | null }[], theirs: RemoteContact[]) {
  const key = (e: string) => e.trim().toLowerCase();
  const local = new Set(ours.map((o) => key(o.email)));
  const remote = new Set(theirs.map((t) => key(t.email)));
  const left = theirs.filter((t) => t.unsubscribed).map((t) => key(t.email));
  return {
    add: ours.filter((o) => !remote.has(key(o.email))),
    remove: theirs.filter((t) => t.unsubscribed || !local.has(key(t.email))).map((t) => key(t.email)),
    unsubscribed: left.filter((e) => local.has(e)),
  };
}

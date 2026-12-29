import { describe, expect, it } from "vitest";
import {
  EMPTY_NEWS,
  NEWS_LIMITS,
  RESEND_FIELDS,
  cleanLink,
  cleanNewsletter,
  matchList,
  newsStatus,
  newsletterInput,
  newsletterProblems,
  renderNewsletter,
  type Newsletter,
} from "./newsletter";

const p = (text: string, marks?: object[]) => ({ type: "paragraph", content: [{ type: "text", text, marks }] });
const make = (content: object[], o: Partial<Newsletter> = {}): Newsletter => ({
  subject: "Winter jobs",
  preview: "",
  buttonLabel: "",
  buttonUrl: "",
  doc: cleanNewsletter({ content })!,
  ...o,
});
const sample = { greeting: "Hi Sam,", unsubscribe: "https://x.test/u" };

describe("links", () => {
  it("takes web pages and email addresses", () => {
    expect(cleanLink("www.builder-os.co.uk/blog")).toBe("https://www.builder-os.co.uk/blog");
    expect(cleanLink(" http://a.co/?q=1 ")).toBe("http://a.co/?q=1");
    expect(cleanLink("hello@builder-os.co.uk")).toBe("mailto:hello@builder-os.co.uk");
  });
  it("refuses anything else", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "JAVASCRIPT:x", "", "two words", "localhost", "https://me:pw@a.co", null, 5]) expect(cleanLink(bad)).toBeNull();
  });
});

describe("what's kept", () => {
  it("rebuilds only known parts", () => {
    const doc = cleanNewsletter({
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Hi" }] },
        { type: "image", attrs: { src: "x" } },
        p("a", [{ type: "bold" }, { type: "evil" }, { type: "link", attrs: { href: "javascript:x", onclick: "y" } }]),
        { type: "bulletList", content: [{ type: "listItem", content: [p("one")] }, p("stray")] },
      ],
    });
    expect(doc!.content).toEqual([
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Hi" }] },
      { type: "paragraph", content: [{ type: "text", text: "a", marks: [{ type: "bold" }] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] }] },
    ]);
  });
  it("refuses what isn't a document, or is too long", () => {
    expect(cleanNewsletter("x")).toBeNull();
    expect(cleanNewsletter({ content: [p("x".repeat(NEWS_LIMITS.text + 1))] })).toBeNull();
    expect(newsletterInput.safeParse({ subject: "", preview: "", buttonLabel: "", buttonUrl: "", doc: null }).success).toBe(false);
  });
  it("keeps line breaks out of the subject", () => {
    expect(newsletterInput.parse({ subject: "a\r\nBcc: b", preview: "", buttonLabel: "", buttonUrl: "", doc: EMPTY_NEWS }).subject).toBe("a Bcc: b");
  });
});

it("says what's missing before it can go", () => {
  expect(newsletterProblems(make([p(" ")], { subject: " " }))).toHaveLength(2);
  expect(newsletterProblems(make([p("Hello")], { buttonLabel: "Read", buttonUrl: "nope" }))).toEqual(["Give the button a web address that works."]);
  expect(newsletterProblems(make([p("Hello")], { buttonLabel: "Read", buttonUrl: "a.co" }))).toEqual([]);
});

describe("the email", () => {
  it("escapes the text and keeps the formatting", () => {
    const { html, text } = renderNewsletter(make([p("<script>"), p("bold", [{ type: "bold" }]), p("here", [{ type: "link", attrs: { href: "https://a.co/?a=1&b=2" } }])]), sample);
    expect(html).not.toContain("<script>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('href="https://a.co/?a=1&amp;b=2"');
    expect(text).toContain("here (https://a.co/?a=1&b=2)");
  });
  it("never lets typed braces reach Resend as a field", () => {
    const nasty = "{{{contact.email}}} {{{{RESEND_UNSUBSCRIBE_URL}}}}";
    const mail = renderNewsletter(
      make([p(nasty, [{ type: "link", attrs: { href: `https://a.co/?x=${nasty.replace(" ", "")}` } }])], {
        subject: nasty,
        preview: nasty,
        buttonLabel: nasty,
        buttonUrl: "https://a.co/?{{{x}}}",
      }),
      RESEND_FIELDS,
    );
    for (const part of [mail.html, mail.text])
      expect([...part.matchAll(/\{\{\{?[^}]*/g)].map((m) => m[0]).sort()).toEqual(["{{{RESEND_UNSUBSCRIBE_URL", "{{{contact.first_name|there"]);
    expect(mail.subject + mail.preview).not.toContain("{{");
  });
  it("always has the way out", () => {
    const { html, text } = renderNewsletter(make([p("x")]), RESEND_FIELDS);
    expect(html).toContain('href="{{{RESEND_UNSUBSCRIBE_URL}}}"');
    expect(text).toContain("Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}");
  });
});

it("matches Resend's copy to our list", () => {
  const ours = [
    { email: "new@a.co", firstName: "N" },
    { email: "Same@a.co", firstName: null },
    { email: "left@a.co", firstName: null },
  ];
  const theirs = [
    { email: "same@a.co", unsubscribed: false },
    { email: "left@a.co", unsubscribed: true },
    { email: "gone@a.co", unsubscribed: false },
    { email: "both@a.co", unsubscribed: true },
  ];
  expect(matchList(ours, theirs)).toEqual({ add: [ours[0]], remove: ["left@a.co", "gone@a.co", "both@a.co"], unsubscribed: ["left@a.co"] });
});

it("counts a scheduled one as sent once its time has passed", () => {
  const scheduledFor = new Date("2027-01-10T09:00:00Z");
  expect(newsStatus({ status: "scheduled", scheduledFor }, new Date("2027-01-10T08:59:00Z"))).toBe("scheduled");
  expect(newsStatus({ status: "scheduled", scheduledFor }, scheduledFor)).toBe("sent");
});

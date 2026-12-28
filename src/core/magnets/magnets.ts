/**
 * The free downloads on the website, and the emails that follow them. Someone types their email, we send a
 * link, and opening it shows their files. Only people who tick the box, and then open the link (which proves
 * the address is theirs), get the follow-up emails.
 */
import { z } from "zod";
import { TEXT } from "@/core/limits";
import { profitCheckInput } from "./profit-check";

export const MAGNETS = ["profit-leak-check", "get-paid-pack", "pricing-guide", "first-call-guide", "newsletter"] as const;
export type MagnetId = (typeof MAGNETS)[number];
export const isMagnet = (v: unknown): v is MagnetId => typeof v === "string" && (MAGNETS as readonly string[]).includes(v);

export const magnetRequestInput = z
  .strictObject({
    magnet: z.enum(MAGNETS),
    email: z.email().max(TEXT.email).toLowerCase(),
    firstName: z.string().trim().max(60).regex(/^[^\r\n<>]*$/).optional(),
    /** The unticked box: "send me tips too". */
    tips: z.boolean(),
    /** Where they came from: a page of ours, e.g. "blog/how-to-price-building-work". */
    from: z.string().max(100).regex(/^[a-z0-9/-]+$/).optional(),
    answers: profitCheckInput.optional(),
    website: z.string().max(200).optional(),
    formToken: z.string().max(120).optional(),
  })
  .refine((v) => (v.magnet === "profit-leak-check") === (v.answers !== undefined));
export type MagnetRequest = z.infer<typeof magnetRequestInput>;

/** A page of ours as a short source name, or null. */
export function sourceOf(value: string | null | undefined): string | undefined {
  const v = (value ?? "").toLowerCase().replace(/^\/+|\/+$/g, "");
  return /^[a-z0-9/-]{1,100}$/.test(v) ? v : undefined;
}

export type MagnetFile = { file: string; label: string; detail: string; type: string };
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** What each download gives you. Files live in /downloads and are only served through a person's own link. */
export const MAGNET_INFO: Record<MagnetId, { name: string; subject: string; intro: string; button: string; files: MagnetFile[] }> = {
  "profit-leak-check": {
    name: "Profit leak report",
    subject: "Your profit leak report",
    intro: "Here's your report: what you're losing in a year, worked out from your own figures, with what to do about each part. You can print it or save it as a PDF.",
    button: "Open my report",
    files: [],
  },
  "get-paid-pack": {
    name: "The Get Paid Pack",
    subject: "Your Get Paid Pack",
    intro: "Here's your pack: the guide, plus Word versions of the stage plan, the extras form and every message, ready to put your name on.",
    button: "Get my pack",
    files: [
      { file: "builder-os-get-paid-pack.pdf", label: "The Get Paid Pack", detail: "PDF guide with forms to print", type: PDF },
      { file: "builder-os-get-paid-templates.docx", label: "Forms and messages to edit", detail: "Word document", type: DOCX },
    ],
  },
  "pricing-guide": {
    name: "Price It Right",
    subject: "Your pricing guide and workbook",
    intro: "Here's your guide to pricing, overheads and keeping your profit, and the workbook that does the sums.",
    button: "Get my guide",
    files: [
      { file: "builder-os-price-it-right.pdf", label: "Price It Right", detail: "PDF guide", type: PDF },
      { file: "builder-os-pricing-workbook.xlsx", label: "The pricing workbook", detail: "Excel, also opens in Google Sheets", type: XLSX },
    ],
  },
  "first-call-guide": {
    name: "The First Call",
    subject: "Your first call guide",
    intro: "Here's your guide to first calls: what to ask, what to say when they push for a price, and a call sheet to keep by the phone.",
    button: "Get my guide",
    files: [
      { file: "builder-os-first-call-guide.pdf", label: "The First Call", detail: "PDF guide", type: PDF },
      { file: "builder-os-first-call-sheet.pdf", label: "The call sheet", detail: "One page to print", type: PDF },
    ],
  },
  newsletter: {
    name: "Builder OS tips",
    subject: "Please confirm your email",
    intro: "Thanks for signing up. Press the button to confirm it's you, and we'll send you new tools and guides about once a month.",
    button: "Yes, sign me up",
    files: [],
  },
};

export const magnetFile = (id: MagnetId, file: string) => MAGNET_INFO[id].files.find((f) => f.file === file) ?? null;

export type FollowUp = { afterDays: number; subject: string; paragraphs: string[]; button: { label: string; path: string } };

const tryIt = (subject: string, lead: string): FollowUp => ({
  afterDays: 5,
  subject,
  paragraphs: [
    lead,
    "Builder OS does this for you. The Free plan lets you send 3 quotes a month, with no card and no time limit, so you can try it on a real job.",
    "This is the last email in this series. If you get stuck, reply and a person will answer.",
  ],
  button: { label: "Try it on your next quote", path: "/sign-up" },
});

/** The emails after each download. `afterDays` counts from the email before it (the first, from opening the link). */
export const SERIES: Record<MagnetId, FollowUp[]> = {
  "profit-leak-check": [
    {
      afterDays: 2,
      subject: "Start with the biggest leak",
      paragraphs: [
        "Your report puts your leaks in order. Pick the top one and leave the rest for now.",
        "If it's extras, there's one sentence to learn: “Happy to. I'll send you a price tonight, and we'll start once you've said yes.” It isn't awkward. Most clients expect it.",
        "Try it on the next thing someone asks for. The Get Paid Pack has a one-page form for writing it down.",
      ],
      button: { label: "Get the extras form", path: "/guides/get-paid-pack" },
    },
    {
      afterDays: 3,
      subject: "20% on top isn't 20% profit",
      paragraphs: [
        "Add 20% to a £10,000 job and you charge £12,000. But £2,000 out of £12,000 is 16.7%, and your overheads still have to come out of it.",
        "To keep 20% of the price, divide by 0.8 instead. That's £12,500. It's the same job, with £500 more in it.",
        "Our calculator turns one into the other.",
      ],
      button: { label: "Check your markup", path: "/tools/markup-margin-calculator" },
    },
    {
      afterDays: 4,
      subject: "Take your profit first",
      paragraphs: [
        "Most firms pay everyone else and hope there's something left. Try it the other way round.",
        "Open a second account. Every time a client pays, move a little profit across before you pay any bills, even if it's only 1% to start with. Do the same with VAT and tax in another account, because that money was never yours.",
        "Our guide shows how much to move, with a workbook that does the sums.",
      ],
      button: { label: "Get the pricing guide", path: "/guides/pricing-guide" },
    },
    tryIt("Plug the leaks for good", "Your check will only improve if extras get signed, stages get billed on the day and somebody chases the late ones. That's hard to keep up on paper."),
  ],
  "get-paid-pack": [
    {
      afterDays: 2,
      subject: "The one line to change in your next quote",
      paragraphs: [
        "If you only use one thing from the pack, make it the stage plan.",
        "Take the next quote you're sending and swap “10% deposit, 40% halfway, the rest at the end” for stages the client can see: foundations in, roof on, plastering done. In our £60,000 example that cut the builder's own money tied up in the job from £32,000 to £14,000.",
        "Our article shows example stages for bathrooms, kitchens, lofts and extensions.",
      ],
      button: { label: "See example stages", path: "/blog/stage-payments-for-building-work" },
    },
    {
      afterDays: 3,
      subject: "What to say when they ask for “one more thing”",
      paragraphs: [
        "Extras are rarely stolen. They're given away, one “no problem” at a time.",
        "Next time, say yes to the work and not to the price: “Happy to. I'll send you a price tonight, and we'll start once you've said yes.”",
        "Then use the extras form from your pack. Our article explains what to put in each box.",
      ],
      button: { label: "How to fill in the form", path: "/blog/variation-order-template-uk" },
    },
    {
      afterDays: 4,
      subject: "Chase the day after, not the month after",
      paragraphs: [
        "The first reminder is easiest when the bill is one day late. Nobody's cross yet, and it's usually been forgotten.",
        "Put the due date in your phone when you send the bill, and send message 2 from your pack the morning after.",
        "If the client is another business, you can also charge interest and a fixed fee by law. This works out how much.",
      ],
      button: { label: "Work out late payment interest", path: "/tools/late-payment-interest-calculator" },
    },
    tryIt("Let something else do the chasing", "Stage bills, signed extras and polite reminders work. They're also the first things to slip when you're on site all day."),
  ],
  "pricing-guide": [
    {
      afterDays: 2,
      subject: "Do this sheet first",
      paragraphs: [
        "The workbook has six sheets, and you don't need them all this week. Start with Overheads.",
        "Get three months of bank statements and type in everything you'd still pay with no jobs on. It takes about half an hour, and it's the number most quotes are missing.",
        "Rather do it online? This works out the turnover you need as well.",
      ],
      button: { label: "Open the turnover calculator", path: "/tools/revenue-profit-calculator" },
    },
    {
      afterDays: 3,
      subject: "What does a £200 day really cost you?",
      paragraphs: [
        "Pay someone £200 a day and they cost about £274 for each day they're on site, once you count holidays, National Insurance, pension and quiet days.",
        "Price them at £200 and you lose £74 a day without noticing.",
        "Put your own rates into the Labour sheet, then use the new figure on your next quote.",
      ],
      button: { label: "Work out a day rate", path: "/tools/day-rate-calculator" },
    },
    {
      afterDays: 4,
      subject: "Set up your pots this week",
      paragraphs: [
        "Open two more accounts: one for VAT and tax, one for profit. Many business banks let you do it in the app.",
        "The next time a client pays, move the VAT first, then the tax, then the profit. Live on what's left. Start with small amounts and put them up every three months.",
        "Want to know what's getting out before it reaches the pots? The profit leak check takes about three minutes.",
      ],
      button: { label: "Check for leaks", path: "/tools/profit-leak-check" },
    },
    tryIt("Put your new prices to work", "You've got your overheads, your real day rates and your markup. Now they need to be on every quote, not in a workbook."),
  ],
  "first-call-guide": [
    {
      afterDays: 2,
      subject: "Ask this before you book a visit",
      paragraphs: [
        "If you only add one question to your calls, make it this one: “Have you got a figure in mind you don't want to go over?”",
        "Some people will tell you. Some won't, and that's when you give them a range: “Jobs like this usually come out between X and Y. Is that the sort of thing you were expecting?”",
        "Either way, you'll know before you've given up an evening. Try it on your next three calls.",
      ],
      button: { label: "See guide prices by job", path: "/tools/renovation-cost-calculator" },
    },
    {
      afterDays: 3,
      subject: "How many evenings are lost quotes costing you?",
      paragraphs: [
        "Say you price six jobs a month, spend four hours on each and win one in three. That's 192 hours a year on work you didn't get.",
        "You can't win them all. But if the call sheet weeds out two bad fits a month, that's around 96 hours back.",
        "Put your own numbers in and see.",
      ],
      button: { label: "Try the profit leak check", path: "/tools/profit-leak-check" },
    },
    {
      afterDays: 4,
      subject: "Two days after the quote",
      paragraphs: [
        "Plenty of good quotes go quiet because nobody rang. Call two days after you send it, and don't ask “Have you decided?”",
        "Ask “Was there anything in it you weren't sure about?” It's easier to answer, and it tells you what's holding them up.",
        "It helps if the quote is easy to follow in the first place. Here's a free template.",
      ],
      button: { label: "Get the quote template", path: "/tools/builders-quote-template" },
    },
    tryIt("Keep every enquiry in one place", "A good first call is wasted if the details end up on the back of a receipt."),
  ],
  newsletter: [],
};

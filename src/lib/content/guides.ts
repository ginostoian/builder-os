/** The free guides at /guides: this list feeds the hub, each guide's page, the sitemap, the footer and the cards in articles. */
import type { MagnetId } from "@/core/magnets/magnets";

export type GuideId = Exclude<MagnetId, "profit-leak-check" | "newsletter">;
export type Guide = {
  slug: GuideId;
  name: string;
  /** The page title in search results. */
  title: string;
  description: string;
  heading: string;
  summary: string;
  /** What's in the download, for the form and cards. */
  includes: string[];
  /** e.g. "15-page PDF and Excel workbook". */
  format: string;
  cta: string;
  /** Pictures of real pages (public/guides/<slug>/page-N.png); the first is the cover. */
  pages: { n: number; alt: string }[];
  updated: string;
};

export const GUIDES: Guide[] = [
  {
    slug: "pricing-guide",
    name: "Price It Right",
    title: "How to Price Jobs and Keep Your Profit: Free Builder's Guide",
    description: "A free 15-page guide and Excel workbook for UK builders: work out your overheads, true day cost and markup, then keep VAT, tax and profit in separate pots.",
    heading: "Price it right, and keep the profit",
    summary: "What to charge, how much to put away for VAT and tax, and how to keep your profit from getting spent. With a workbook that does the sums.",
    includes: [
      "A 15-page guide with worked examples",
      "An Excel workbook: overheads, labour, job price, pots and job review",
      "Checklists to print for quoting and your monthly money hour",
    ],
    format: "15-page PDF and Excel workbook",
    cta: "Send me the guide",
    pages: [
      { n: 1, alt: "The cover of Price It Right" },
      { n: 3, alt: "A page showing where the money goes on a £23,551 garage conversion" },
      { n: 11, alt: "A page showing how to split a £12,000 payment between bills, VAT and tax, and profit" },
      { n: 8, alt: "A page showing what a discount does to your profit" },
      { n: 12, alt: "A page on how much to put away for tax and profit" },
    ],
    updated: "2026-12-28",
  },
  {
    slug: "get-paid-pack",
    name: "The Get Paid Pack",
    title: "Payment Plan Template, Extras Form and Chasing Messages for Builders",
    description: "A free pack for UK builders: a stage payment plan, a form for extras, and the exact messages to send when a client pays late. PDF and editable Word versions.",
    heading: "Get paid on time, for all the work you do",
    summary: "A stage payment plan, a form for extras, and the exact words to use when the money's late. In PDF and Word.",
    includes: [
      "A 15-page guide, with forms to print",
      "A stage payment plan and extras form in Word, ready for your logo",
      "Six messages to copy, from the first bill to pausing the work",
    ],
    format: "15-page PDF and Word templates",
    cta: "Send me the pack",
    pages: [
      { n: 1, alt: "The cover of The Get Paid Pack" },
      { n: 4, alt: "A page comparing three ways of being paid on the same £60,000 job" },
      { n: 10, alt: "A page showing what to do each day a bill is late" },
      { n: 6, alt: "A blank payment plan to fill in and sign" },
      { n: 8, alt: "A blank extra work form to fill in and sign" },
    ],
    updated: "2026-12-28",
  },
  {
    slug: "first-call-guide",
    name: "The First Call",
    title: "Questions Builders Should Ask on the First Call (Free Guide)",
    description: "A free 13-page guide for UK builders: what to ask a new enquiry, how to talk about budget, and how to tell in ten minutes if the job is worth a visit.",
    heading: "Know which jobs are worth a visit",
    summary: "What to ask, what to say about money, and how to tell in ten minutes whether a job is a good fit. With a call sheet to print.",
    includes: ["A 13-page guide with word-for-word scripts", "A one-page call sheet to keep by the phone", "A simple score to tell you: visit, ask more, or say no"],
    format: "13-page PDF and printable call sheet",
    cta: "Send me the guide",
    pages: [
      { n: 1, alt: "The cover of The First Call" },
      { n: 4, alt: "A page setting out a ten-minute call, minute by minute" },
      { n: 9, alt: "A page of green, amber and red signs in a new client" },
      { n: 7, alt: "A page on how to talk about money" },
      { n: 12, alt: "The call sheet, to print and fill in" },
    ],
    updated: "2026-12-28",
  },
];

export const guidePath = (slug: string) => `/guides/${slug}`;
export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);

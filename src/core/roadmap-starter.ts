/** Ready-written roadmap items, offered in the owner admin to publish with a tick. Edited there like any other. */
import type { RoadmapInput } from "./roadmap";

const done = (shippedOn: string, area: RoadmapInput["area"], title: string, summary: string, link: string | null): RoadmapInput => ({
  title,
  summary,
  area,
  status: "done",
  published: true,
  shippedOn,
  link,
});
const idea = (area: RoadmapInput["area"], title: string, summary: string): RoadmapInput => ({
  title,
  summary,
  area,
  status: "considering",
  published: true,
  shippedOn: null,
  link: null,
});

export const ROADMAP_STARTER: RoadmapInput[] = [
  done(
    "2027-01-01",
    "Quotes",
    "Plan kitchens in 3D",
    "Lay out a kitchen around the real room, and let your client look round it and try the colours on their phone. Every unit is listed, ready to price and send to a quote. On Essentials and Pro.",
    "/help/kitchen-planner",
  ),
  done(
    "2026-12-30",
    "Quotes",
    "Measure straight from the drawings",
    "Upload the architect's PDF, set the scale and trace walls, floors and roofs. The quantities go into your quote with your own rates. On Pro.",
    "/help/takeoffs",
  ),
  done(
    "2026-12-27",
    "Projects",
    "Contracts, written and signed online",
    "Start from a ready-written contract, filled in from the client, the project and the quote. Change what you like, then your client signs it on their phone. On Essentials and Pro.",
    "/help/contracts",
  ),
  done(
    "2026-12-27",
    "Catalogue",
    "Your own product catalogue",
    "Share a link to the products you supply. Clients pick what they like and give you a code, and you can turn their basket into a quote.",
    "/help/product-catalogue",
  ),
  done(
    "2026-12-26",
    "Quotes",
    "Draw a floor plan",
    "Draw walls, drop in doors, windows, kitchens and bathrooms, then attach the plan to a quote. On Essentials and Pro.",
    "/help/floor-plans",
  ),
  done("2026-12-25", "Everything else", "Dark mode", "Easier on the eyes in the evening. Use the switch to change it.", null),

  {
    title: "QuickBooks",
    summary: "Send clients, invoices and payments to QuickBooks, as you already can with Xero.",
    area: "Connections",
    status: "building",
    published: true,
    shippedOn: null,
    link: null,
  },

  idea("Clients", "Ask happy clients for a Google review", "When a client signs a job off, send them a friendly message with a link to leave you a review."),
  idea("Connections", "See your jobs in Google or Outlook calendar", "Surveys, start dates and tasks show in the calendar you already use, and move when you move them here."),
  idea("Site app", "The site app in other languages", "Each person picks their own language, such as Polish or Romanian, for their jobs, tasks and check-ins."),
  idea("Costs", "Ask merchants for prices", "Send a quote's materials list to a few merchants at once, then compare what they come back with."),
  idea("Costs", "Get prices from subcontractors", "Send part of a job to your subbies with the drawings, and drop the price you choose into your quote."),
  idea("Team", "Hours ready for payroll", "Download everyone's checked hours for the week or month, laid out for your payroll software or accountant."),
  idea("Quotes", "Send quotes from your own email address", "Clients see quotes and invoices coming from your company's address, not ours."),
  idea("Projects", "Repeat visits and maintenance", "Set up yearly services and return visits, with reminders for you and your client."),
];

/** The ones not on the roadmap yet, by title. */
export const starterLeft = (titles: string[]) => {
  const have = new Set(titles.map((t) => t.trim().toLowerCase()));
  return ROADMAP_STARTER.filter((i) => !have.has(i.title.toLowerCase()));
};

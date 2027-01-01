import type { Metadata } from "next";
import Link from "next/link";
import {
  CookingPot,
  BookCheck,
  ClipboardCheck,
  PenLine,
  PiggyBank,
  CalendarDays,
  ChartColumn,
  Clock,
  FileDiff,
  FilePenLine,
  FileSpreadsheet,
  Globe,
  HardHat,
  Library,
  Receipt,
  Ruler,
  Scaling,
  ShieldCheck,
  SquareKanban,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { Screenshot } from "@/components/app/screenshot";
import type { ScreenId } from "@/components/app/routes";
import { siteLinks } from "@/components/marketing/links";
import { ArrowLink, CheckItem, Container, H1, H2, LightCtaCard, PrimaryCta, SecondaryCta } from "@/components/marketing/pieces";

import { QUICKBOOKS_LIVE } from "@/core/quickbooks-live";
import { BOOKS_NAMES, BooksFlow, ReverseChargeInvoice } from "@/components/marketing/books";
import { VariationCard } from "@/components/marketing/variation-card";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, graph, pageMetadata, softwareSchema, webPageSchema } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ title: "Builder Software Features: Quotes to Payment", description: "Software for UK building firms, from first quote to final payment. Win work faster, get extras signed, bill every stage and see which jobs make money.", path: "/features" });

type Module = {
  id: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
  screen: ScreenId | "phone";
  url?: string;
  /** Small print under the points. */
  note?: string;
  /** The page with more about it. */
  more?: [label: string, href: string];
};

const before: Module[] = [
  {
    id: "quoting",
    icon: FileSpreadsheet,
    eyebrow: "Quoting software",
    more: ["More about quoting software", siteLinks.quoting],
    title: "Get the price out while they still want you.",
    body: "The longer a quote takes, the more time they have to find someone else. Price the job from your own rates in a grid that feels like your spreadsheet, and see your margin before you send, not after you've built it.",
    points: ["Your real margin on screen as you price", "Markup set line by line, so risky items are covered", "Copy a similar job instead of starting again", "Notes that say what's included, and what isn't"],
    screen: "quote",
    url: "app.builder-os.co.uk/quotes/Q-1042",
  },
  {
    id: "library",
    icon: Library,
    eyebrow: "Service library and price list",
    title: "Stop carrying your prices in your head.",
    body: "If only you can price a job, you can never have a night off from it. Save your rates once and anyone you trust can put together a quote at your numbers. Materials gone up? Change it in one place.",
    points: ["A standard bathroom added as one bundle", "Upload the price list you already have", "Change a rate for one job without touching the rest", "The small items nobody forgets any more"],
    screen: "templates",
    url: "app.builder-os.co.uk/library",
  },
  {
    id: "takeoffs",
    icon: Scaling,
    eyebrow: "Takeoffs from drawings",
    more: ["More about takeoffs", siteLinks.takeoffs],
    title: "Stop losing your Sunday to a scale ruler.",
    body: "Pricing an extension from drawings takes hours, and one missed wall comes straight out of your profit. Upload the architect's PDF, trace each room once, and the boarding, skim, paint and flooring are all worked out from it. Then send the lot to a quote at your own rates.",
    points: ["Trace once and price every trade from it", "A second measurement proves the scale is right", "Doors and windows off, waste on, roof pitch allowed for", "New revision? See what moved, and keep your measurements"],
    screen: "takeoffs",
    url: "app.builder-os.co.uk/takeoffs",
  },
  {
    id: "floor-plans",
    icon: Ruler,
    eyebrow: "Floor plans",
    title: "Measure up once. Price it from the drawing.",
    body: "Sizes on the back of a receipt get lost, and a wrong one comes out of your margin. Draw the rooms to scale, drop in the bath, the units and the doors, and the floor, wall and skirting sizes work themselves out. Then put them straight on the quote.",
    points: ["Draw walls with the mouse or type the exact length", "Start from a ready-made bathroom, kitchen or house", "Each room becomes a section of the quote, already measured", "Your client sees the plan next to the price"],
    screen: "floorplans",
    url: "app.builder-os.co.uk/floor-plans",
  },
  {
    id: "kitchens",
    icon: CookingPot,
    eyebrow: "Kitchen planner",
    more: ["More about the kitchen planner", siteLinks.kitchens],
    title: "Let them see the kitchen, and you'll price it once.",
    body: "Clients who can't picture a kitchen change their minds after it's ordered. Plan it in 3D around the real room, let them try the colours you allow on their phone, and get a full list of units, doors, worktop and plinth to price. Then send it to the quote.",
    points: ["Standard UK unit sizes, or any size you type", "Tells you when a 600 won't fit a 590 space, and offers a fix", "Save your supplier's doors, codes and prices as a range", "A branded PDF with 3D views, measured walls and the full list"],
    screen: "kitchen",
    url: "app.builder-os.co.uk/floor-plans",
  },
  {
    id: "catalogue",
    icon: Store,
    eyebrow: "Product catalogue",
    title: "Let them pick before you price.",
    body: "Choosing taps over a chain of photos and texts takes weeks, and someone always orders the wrong one. Put everything you supply on one page in your own colours and share the link. They browse it on their phone, save a basket and give you the code. Type it in, and what they chose goes straight onto the quote.",
    points: ["Photos, sizes, colours, data sheets, price and stock", "Prices and stock are optional, so show what suits you", "Import your whole list from a spreadsheet", "Nothing to pay online, and nobody needs an account"],
    screen: "products",
    url: "www.builder-os.co.uk/catalogue/hale-and-sons",
  },
  {
    id: "portal",
    icon: Globe,
    eyebrow: "Client portal",
    more: ["More about the client portal", siteLinks.clientPortal],
    title: "Stop wondering what they thought of it.",
    body: "You send a PDF, then silence. With a private link you can see they've opened it, answer the question that's holding them up, and get a signature without another visit. Once you're on site, the same link shows them progress, so they don't need to ring.",
    points: ["See when it's been opened", "Questions answered on the line they're about", "Signed on a phone, with a dated record", "The 14-day cancellation notice included for homeowners", "Progress photos instead of “any news?” calls"],
    screen: "client",
    url: "www.builder-os.co.uk/q/hale-sons/1042",
  },
];

const after: Module[] = [
  {
    id: "payments",
    icon: Receipt,
    eyebrow: "Stage payments and invoicing",
    more: ["More about invoicing and stage payments", siteLinks.invoicing],
    title: "Don't be your client's bank.",
    body: "Buying materials for a job that hasn't paid you yet is a loan you never agreed to. Settle the deposit and stages on the quote, turn each one into an invoice in one click, and let the reminders do the chasing so you don't have to.",
    points: ["Stages agreed before you lift a tool", "Each stage becomes an invoice in one click", "Polite reminders before and after it's due", "Still not paid? The letter before action is already written", "Paid straight into your bank, no cut taken"],
    screen: "invoices",
    url: "app.builder-os.co.uk/payments",
  },
  {
    id: "contracts",
    icon: FilePenLine,
    eyebrow: "Building contracts",
    title: "Get it in writing before you pick up a tool.",
    body: "Most rows about money start with “I thought that was included”. Start from a contract that's already written, for a homeowner or a business. The client, the work, the price and the payments come from the job. Change any word you like, sign it, and your client signs on their phone.",
    points: ["Your quote goes in as the list of work", "Changes, delays, defects and cancelling all covered", "Upload the contract you use now and make it a template", "Signed copies locked and kept for both of you"],
    screen: "contracts",
    url: "app.builder-os.co.uk/contracts",
    note: "We're not solicitors, and our contracts aren't legal advice. Have one checked before you rely on it.",
  },
  {
    id: "projects",
    icon: SquareKanban,
    eyebrow: "Job management software",
    more: ["More about job management software", siteLinks.jobs],
    title: "Find out what's gone wrong before the client does.",
    body: "The sparky wasn't booked. The tiles went to the wrong address. You find out at 7:30 with four people standing about. Put each job's stages, tasks, drawings and diary in one place, and late things show up while you can still move them.",
    points: ["What's late, across every job", "Stages carried over from the signed quote", "A dated diary and photos if there's ever a dispute", "The current drawing, not last month's"],
    screen: "board",
    url: "app.builder-os.co.uk/projects/elm-road",
  },
  {
    id: "team",
    icon: HardHat,
    eyebrow: "Team and site app",
    title: "Fewer 7am phone calls.",
    body: "Everyone opens their phone and sees where they're going, what they're doing and what they need. They check in, take a photo and crack on. You get their hours without chasing a paper timesheet on Friday.",
    points: ["Today's site, tasks and directions", "Hours recorded when they check in", "Works in a basement with no signal", "They never see your prices or margins"],
    screen: "phone",
  },
  {
    id: "crm",
    icon: ChartColumn,
    eyebrow: "CRM and job costing",
    title: "Being busy isn't the same as making money.",
    body: "One bad job can eat the profit from three good ones, and you usually find out from your accountant. See what each job is costing against what you priced, and which enquiries turn into work, while there's still time to act.",
    points: ["Costs against your estimate, job by job", "Follow-up emails that go without you", "Where your won work really comes from", "Why you lose the ones you lose"],
    screen: "crm",
    url: "app.builder-os.co.uk/clients",
  },
];

const jump: [string, LucideIcon, string][] = [
  ["Quoting", FileSpreadsheet, "quoting"],
  ["Library", Library, "library"],
  ["Takeoffs", Scaling, "takeoffs"],
  ["Floor plans", Ruler, "floor-plans"],
  ["Kitchens", CookingPot, "kitchens"],
  ["Catalogue", Store, "catalogue"],
  ["Client portal", Globe, "portal"],
  ["Variations", FileDiff, "variations"],
  ["Payments", Receipt, "payments"],
  ["Accounts & VAT", BookCheck, "accounts"],
  ["Contracts", FilePenLine, "contracts"],
  ["Projects", SquareKanban, "projects"],
  ["Safety", ShieldCheck, "safety"],
  ["Finishing", ClipboardCheck, "finishing"],
  ["Team", HardHat, "team"],
  ["CRM & reporting", ChartColumn, "crm"],
];

const teamCards = [
  { icon: Users, title: "Employees tab", body: "Get told before a CSCS card or insurance runs out, not when someone's turned away at the gate." },
  { icon: CalendarDays, title: "Who's where this week", body: "See who's free and who's been booked twice before Monday morning does it for you." },
  { icon: Clock, title: "Timesheets", body: "Check-ins become the week's hours, so wages aren't worked out from memory." },
];

const safetyCards = [
  { icon: ShieldCheck, title: "A phase plan you'd put your name to", body: "Pick the kind of job and start from the usual risks: dust, asbestos, height, live cables. Then check it against the site and change it." },
  { icon: PenLine, title: "Read and signed before they start", body: "It's on everyone's phone. Subcontractors sign on one of yours. You can see who's on the job and hasn't read it." },
  { icon: BookCheck, title: "There when someone asks", body: "Every version is kept with its signatures and dates. Print it for an inspector, an insurer or a main contractor." },
];

const finishCards = [
  { icon: ClipboardCheck, title: "One snag list", body: "The office, the lads and the client all add to the same list. Each one gets a name against it and a photo when it's done." },
  { icon: PenLine, title: "Signed off, dated, done", body: "Your client walks round with the list on their phone and signs. It's hard to hold back the last payment on a job you've signed for." },
  { icon: PiggyBank, title: "Retention you don't forget", body: "What's held back comes off the invoice and gets a date. On the day, you're told to ask for it." },
];

function ModuleSection({ m }: { m: Module }) {
  return (
    <section id={m.id} className="scroll-mt-[100px] px-6 pt-28">
      <Container>
        <div className="mb-11 grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-x-16 gap-y-6">
          <div className="flex flex-col gap-3.5">
            <Eyebrow className="flex items-center gap-2">
              <m.icon className="size-3.5" />
              {m.eyebrow}
            </Eyebrow>
            <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05]">{m.title}</H2>
          </div>
          <div className="flex flex-col gap-[18px] pt-1">
            <p className="text-[17px] leading-[1.6] text-pretty text-ink-2">{m.body}</p>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-5 gap-y-2.5">
              {m.points.map((p) => (
                <CheckItem key={p} iconClassName="text-ink">
                  {p}
                </CheckItem>
              ))}
            </ul>
            {m.note && <p className="text-[13px] leading-normal text-subtle">{m.note}</p>}
            {m.more && <ArrowLink href={m.more[1]}>{m.more[0]}</ArrowLink>}
          </div>
        </div>
        {m.screen === "phone" ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] items-stretch gap-4">
            <div className="flex justify-center overflow-hidden rounded-[22px] bg-line px-5 pt-10 shadow-[inset_0_0_0_1px_var(--border)]">
              <div className="h-[520px] w-[300px] overflow-hidden rounded-t-[46px] bg-night px-[9px] pt-[9px]">
                <div className="overflow-hidden rounded-t-[38px]">
                  <Screenshot screen="mobile" chrome={false} baseWidth={390} baseHeight={844} />
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {teamCards.map((t) => (
                <div key={t.title} className="flex flex-1 flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                  <t.icon className="size-[19px]" strokeWidth={1.5} />
                  <h3 className="mt-1.5 text-[16.5px] font-semibold tracking-[-0.01em]">{t.title}</h3>
                  <p className="text-[14.5px] leading-[1.55] text-ink-2">{t.body}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Screenshot screen={m.screen} url={m.url} />
        )}
      </Container>
    </section>
  );
}

export default function FeaturesPage() {
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: "/features", name: "Builder OS features", description: "Quoting, variations, invoicing, job management and CRM software for UK building firms." }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Features", path: "/features" },
          ]),
          softwareSchema(),
        )}
      />
      <section className="px-6 pt-[88px] pb-12">
        <Container className="flex flex-col gap-5">
          <Eyebrow>Features</Eyebrow>
          <H1 className="max-w-[900px] text-[clamp(40px,5.6vw,68px)]">Software for building firms, from first quote to final payment</H1>
          <p className="max-w-[640px] text-lg leading-[1.55] text-ink-2">
            Fix the parts of the job that cost you money: slow quotes, unsigned extras, late payments, and never quite knowing which job is making any. Start with whichever one hurts most.
          </p>
        </Container>
      </section>

      <nav aria-label="Modules" className="sticky top-16 z-40 border-y border-hairline bg-surface/[0.88] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] gap-1.5 overflow-x-auto px-6 py-2.5">
          {jump.map(([label, Icon, id]) => (
            <Link
              key={id}
              href={`#${id}`}
              className="flex h-8 flex-none items-center gap-[7px] rounded-[9px] bg-card px-3 text-[13.5px] font-medium text-ink-3 shadow-ring hover:text-ink"
            >
              <Icon className="size-3.5 text-subtle" />
              {label}
            </Link>
          ))}
        </div>
      </nav>

      {before.map((m) => (
        <ModuleSection key={m.id} m={m} />
      ))}

      <section id="variations" className="mt-28 scroll-mt-[100px] bg-night px-6 py-28 text-night-ink">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-center gap-14">
          <div className="flex flex-col gap-4">
            <Eyebrow className="text-night-text flex items-center gap-2">
              <FileDiff className="size-3.5" />
              Variation orders
            </Eyebrow>
            <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05] text-white">Get paid for the extras. All of them.</H2>
            <p className="text-[17px] leading-[1.6] text-night-text">
              Most arguments over the final bill come down to one thing: nobody wrote it down. Price the change on the spot, send it with a photo, and wait for the signature before you start. It takes a minute, and it&apos;s the difference between an invoice and a favour.
            </p>
            <ul className="mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-5 gap-y-2.5">
              {["Priced on site, with photos", "Signed by the client on their phone", "A dated record of who agreed what", "Added to the next invoice with a tick"].map((p) => (
                <CheckItem key={p} className="text-night-ink">
                  {p}
                </CheckItem>
              ))}
            </ul>
            <ArrowLink href={siteLinks.variations} className="mt-2 text-night-ink hover:text-white">
              More about variation orders
            </ArrowLink>
          </div>
          <VariationCard />
        </Container>
      </section>

      <ModuleSection m={after[0]} />

      <section id="accounts" className="scroll-mt-[100px] px-6 pt-28">
        <Container>
          <div className="mb-11 grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-x-16 gap-y-6">
            <div className="flex flex-col gap-3.5">
              <Eyebrow className="flex items-center gap-2">
                <BookCheck className="size-3.5" />
                Accounts & VAT
              </Eyebrow>
              <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05]">Do it once, not twice.</H2>
            </div>
            <div className="flex flex-col gap-[18px] pt-1">
              <p className="text-[17px] leading-[1.6] text-pretty text-ink-2">
                Every invoice you retype into {BOOKS_NAMES} is a chance to get it wrong. Raise it here and it&apos;s there, with the right VAT code and the job it belongs to. When the money&apos;s matched in your books, it&apos;s marked paid here and the reminders stop. Working for a main contractor? The reverse charge is handled on every quote and invoice, with HMRC&apos;s wording.
              </p>
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-5 gap-y-2.5">
                {["Never type an invoice twice", "Payments matched both ways, never twice", "Reverse charge invoices right first time", `Real profit per job from ${BOOKS_NAMES}`].map((p) => (
                  <CheckItem key={p} iconClassName="text-ink">
                    {p}
                  </CheckItem>
                ))}
              </ul>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,360px),1fr))] items-start gap-4 rounded-[22px] bg-line p-[clamp(16px,3vw,32px)] shadow-[inset_0_0_0_1px_var(--border)]">
            <BooksFlow />
            <div className="flex flex-col gap-3">
              <ReverseChargeInvoice />
              <Link href="/integrations/xero" className="rounded-[14px] bg-card px-4 py-3 text-[14px] font-medium shadow-ring hover:bg-hover">
                How Builder OS works with Xero →
              </Link>
              <Link href="/integrations/quickbooks" className="rounded-[14px] bg-card px-4 py-3 text-[14px] font-medium shadow-ring hover:bg-hover">
                {QUICKBOOKS_LIVE ? "How Builder OS works with QuickBooks" : "QuickBooks: coming soon"} →
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <ModuleSection m={after[1]} />

      <section id="safety" className="scroll-mt-[100px] px-6 pt-28">
        <Container>
          <div className="mb-11 grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-x-16 gap-y-6">
            <div className="flex flex-col gap-3.5">
              <Eyebrow className="flex items-center gap-2">
                <ShieldCheck className="size-3.5" />
                Site safety
              </Eyebrow>
              <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05]">If someone gets hurt, what could you show?</H2>
            </div>
            <p className="pt-1 text-[17px] leading-[1.6] text-pretty text-ink-2">
              The law asks for a construction phase plan on every job, even a bathroom in someone&apos;s house. Most small firms know it and never get round to it. Get it done in one sitting, signed on site, and stop carrying that one around.
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
            {safetyCards.map((c) => (
              <div key={c.title} className="flex flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                <c.icon className="size-[19px]" strokeWidth={1.5} />
                <h3 className="mt-1.5 text-[16.5px] font-semibold tracking-[-0.01em]">{c.title}</h3>
                  <p className="text-[14.5px] leading-[1.55] text-ink-2">{c.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="finishing" className="scroll-mt-[100px] px-6 pt-28">
        <Container>
          <div className="mb-11 grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-x-16 gap-y-6">
            <div className="flex flex-col gap-3.5">
              <Eyebrow className="flex items-center gap-2">
                <ClipboardCheck className="size-3.5" />
                Finishing & final payment
              </Eyebrow>
              <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05]">The last 5% is your profit. Go and get it.</H2>
            </div>
            <p className="pt-1 text-[17px] leading-[1.6] text-pretty text-ink-2">
              You&apos;ve moved on to the next job. The client has six small things on their mind and your final invoice in a drawer. Get those six things written down, fixed and signed for, and there&apos;s nothing left to wait for.
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
            {finishCards.map((c) => (
              <div key={c.title} className="flex flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                <c.icon className="size-[19px]" strokeWidth={1.5} />
                <h3 className="mt-1.5 text-[16.5px] font-semibold tracking-[-0.01em]">{c.title}</h3>
                  <p className="text-[14.5px] leading-[1.55] text-ink-2">{c.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {after.slice(2).map((m) => (
        <ModuleSection key={m.id} m={m} />
      ))}

      <section className="px-6 pt-32 pb-28">
        <LightCtaCard className="flex flex-wrap items-center justify-between gap-7 py-[clamp(40px,6vw,72px)]">
          <div className="max-w-[560px]">
            <H2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.08]">Bring the quote that went wrong.</H2>
            <p className="mt-3 text-[16.5px] leading-[1.55] text-ink-2">We&apos;ll rebuild it with you on a 20-minute call and show you where the money got away.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <PrimaryCta href={siteLinks.demo} lifted={false}>
              Book a demo
            </PrimaryCta>
            <SecondaryCta href={siteLinks.pricing}>Start free</SecondaryCta>
          </div>
        </LightCtaCard>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarRange,
  ChartColumn,
  Check,
  Contact,
  CookingPot,
    FileDiff,
  FilePenLine,
  FileSpreadsheet,
  Globe,
  HardHat,
  Library,
  Link as LinkIcon,
  PenLine,
    Receipt,
  Ruler,
  Scaling,
  ShieldCheck,
  SquareKanban,
} from "lucide-react";
import { Avatar, Eyebrow } from "@/components/brand";
import { Screenshot } from "@/components/app/screenshot";
import { siteLinks } from "@/components/marketing/links";
import { FaqDetails } from "@/components/marketing/faq-details";
import { ArrowLink, Container, DarkCtaBand, H1, H2, PrimaryCta } from "@/components/marketing/pieces";
import { KitchenLooks } from "@/components/marketing/kitchen-looks";
import { PlanToQuote } from "@/components/marketing/plan-to-quote";
import { ProductTour } from "@/components/marketing/product-tour";
import { BOOKS_NAMES, BooksFlow, QuickBooksNote, ReverseChargeInvoice } from "@/components/marketing/books";
import { Button } from "@/components/ui/button";
import { FOUNDER } from "@/lib/content/founder";
import { plans } from "@/lib/content/pricing";
import { QUICKBOOKS_LIVE } from "@/core/quickbooks-live";
import { priceFor } from "@/lib/plan-price";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { faqSchema, graph, organizationSchema, pageMetadata, softwareSchema, webPageSchema, websiteSchema } from "@/lib/seo";

const library = [
  { name: "Plaster skim, walls", unit: "m²", rate: "£14.00", selected: true },
  { name: "Standard bathroom refit", unit: "bundle", rate: "£6,850" },
  { name: "Double socket, new circuit", unit: "point", rate: "£145" },
];

const activity = [
  { text: "Sarah signed the quote", when: "Just now", dot: "bg-success" },
  { text: "Ben commented on 3.2 Worktops", when: "2h ago", dot: "bg-brand" },
  { text: "Opened for the third time", when: "Yesterday", dot: "bg-faint" },
];

const pdfPlan = [
  ["Deposit", "£6,970"],
  ["Groundworks", "£10,455"],
  ["Watertight", "£10,455"],
  ["Completion", "£6,970"],
];

const variationFlow = [
  "Log the change on site, with photos",
  "Client sees the price and signs on their phone",
  "Nobody starts until it's signed",
  "Tick it onto the next invoice",
];

const leaks = [
  { said: "“While you’re here, could you just…”", cost: "You say yes, because you’re decent. A few of those a job, never written down, is a week’s work you did for nothing." },
  { said: "“We’ll pay the last bit once we’ve lived in it.”", cost: "The final payment is often your profit. Until it lands, you’ve worked for wages." },
  { said: "“We went with someone else in the end.”", cost: "Not always cheaper. Sometimes they just got their price across while yours was still on a scrap of plasterboard." },
];

const modules = [
  { icon: FileSpreadsheet, name: "Quoting software", desc: "Get your price out first, and know what you'll make before you send it.", href: siteLinks.quoting },
  { icon: FileDiff, name: "Variation orders", desc: "Extras priced and signed before anyone picks up a tool, so you're paid for all of them.", href: siteLinks.variations },
  { icon: Globe, name: "Client portal", desc: "Clients check progress themselves, so your phone stops ringing for updates.", href: siteLinks.clientPortal },
  { icon: CalendarRange, name: "Stage payments", desc: "Deposit and stages agreed before you start, so you're not funding the job.", href: siteLinks.invoicing },
  { icon: Receipt, name: "Invoicing and CIS", desc: "Late payers get reminded without you making the awkward call.", href: siteLinks.invoicing },
  { icon: SquareKanban, name: "Job management", desc: "Know what's late on every job without driving round to find out.", href: siteLinks.jobs },
  { icon: HardHat, name: "Team and site app", desc: "The right people on the right site, with their hours and tickets on record.", href: "/features#team" },
  { icon: ChartColumn, name: "Job costing", desc: "Spot the job that's losing money while you can still do something about it.", href: "/features#crm" },
  { icon: Contact, name: "CRM for builders", desc: "Every enquiry followed up, so work doesn't go to whoever rang back first.", href: "/features#crm" },
  { icon: FilePenLine, name: "Building contracts", desc: "The terms agreed in writing, before “I thought that was included”.", href: "/features#contracts" },
  { icon: Scaling, name: "Takeoffs from drawings", desc: "Trace the architect's PDF, and the quantities go onto the quote with your rates.", href: siteLinks.takeoffs },
  { icon: Ruler, name: "Floor plans", desc: "Measure once, and the sizes go straight onto the quote.", href: "/features#floor-plans" },
  { icon: CookingPot, name: "Kitchen design software", desc: "Show clients their kitchen in 3D, with every unit counted and priced.", href: siteLinks.kitchens },
  { icon: ShieldCheck, name: "Site safety", desc: "RAMS and phase plans done, signed and ready if anyone asks.", href: "/features#safety" },
];

function FeatureCard({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[22px] overflow-hidden rounded-[18px] bg-card p-7 shadow-card-soft">
      <div>
        <h3 className="text-lg font-semibold tracking-[-0.015em]">{title}</h3>
        <p className="mt-1.5 text-[15px] leading-[1.55] text-ink-2">{body}</p>
      </div>
      {children}
    </div>
  );
}

function MiniGridRow({ code, item, qty, rate, total, selected }: { code: string; item: string; qty: string; rate: string; total: string; selected?: boolean }) {
  return (
    <div className={cn("grid grid-cols-[1fr_40px_64px] border-b sm:grid-cols-[40px_1fr_54px_76px_84px] border-line px-3 py-[9px] last:border-0", selected && "bg-brand-tint")}>
      <span className="font-mono text-[11.5px] text-subtle max-sm:hidden">{code}</span>
      <span>{item}</span>
      <span className={cn("text-right", selected && "rounded-[3px] bg-card shadow-[0_0_0_2px_var(--brand)]")}>{qty}</span>
      <span className="text-right max-sm:hidden">{rate}</span>
      <span className="text-right font-medium">{total}</span>
    </div>
  );
}

const freebies = [
  { title: "Find out where your profit goes", body: "Answer a few quick questions and get a figure for what unpaid extras, late bills and thin prices could be costing you.", label: "Profit leak check", href: "/tools/profit-leak-check" },
  { title: "Price the next job properly", body: "A PDF guide and a spreadsheet for overheads, profit, and the money to put away for VAT and tax.", label: "Free pricing guide", href: "/guides/pricing-guide" },
  { title: "See a whole quote, line by line", body: "A 22m² kitchen extension, from the skips to the snag list, with the sums shown.", label: "Kitchen extension example", href: "/blog/how-to-quote-a-kitchen-extension" },
];

const faqs = [
  { q: "What is Builder OS?", a: "Builder OS is quoting, invoicing and job management software for UK building and renovation firms. It covers the quote, the contract, variations, stage payments, the job itself and the client's portal, so you get paid for all the work you do." },
  { q: "Who is it for?", a: "Firms doing extensions, lofts, kitchens, bathrooms and refurbishments, where jobs run for weeks and get paid in stages. If most of your work is same-day call-outs, a field service app will suit you better." },
  { q: "How much does it cost?", a: "Free covers 3 quotes a month for one person. Essentials is £49 a month and Pro is £89 (£119 after our first 100 companies), plus VAT. That's for your whole company, however many people you have." },
  { q: "Does it handle CIS and the VAT reverse charge?", a: "Yes. It works out CIS deductions for the subcontractors you pay and gives you the monthly figures and statements. Reverse charge quotes and invoices show the VAT without charging it. It doesn't file returns with HMRC." },
  { q: "Does it work with Xero or QuickBooks?", a: QUICKBOOKS_LIVE ? "Yes, both, on Essentials and Pro. Invoices and payments go across by themselves." : "It works with Xero on Essentials and Pro. Invoices and payments go across by themselves. QuickBooks is coming soon." },
  { q: "Can my clients sign online?", a: "Yes. They open a link on their phone to read and sign quotes, variations and contracts. You keep a dated record of what they agreed to." },
];

const HOME_TITLE = "Quoting and Job Software for UK Builders | Builder OS";
const HOME_DESCRIPTION =
  "Get paid for all the work you do. Quoting, variation, invoicing and job management software for UK building and renovation firms. Start free, no card.";

export const metadata: Metadata = pageMetadata({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/", absoluteTitle: true });

export default function HomePage() {
  return (
    <>
      <JsonLd data={graph(organizationSchema(), websiteSchema(), softwareSchema(), webPageSchema({ path: "/", name: HOME_TITLE, description: HOME_DESCRIPTION }), faqSchema(faqs))} />
      {/* Hero */}
      <section className="relative px-6 pt-[88px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[linear-gradient(var(--hairline)_1px,transparent_1px),linear-gradient(90deg,var(--hairline)_1px,transparent_1px)] bg-[size:56px_56px] bg-[position:center_-1px] opacity-70 [mask-image:radial-gradient(ellipse_60%_70%_at_50%_0%,#000_30%,transparent_75%)]"
        />
        <div className="relative mx-auto flex max-w-[900px] flex-col items-center text-center">
          <Link
            href={siteLinks.variations}
            className="inline-flex items-center gap-2 rounded-full bg-card py-[5px] pr-3 pl-1.5 text-[13px] text-ink-3 shadow-[0_0_0_1px_var(--input),0_1px_2px_rgb(16_16_15/0.04)] hover:text-ink"
          >
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11.5px] font-medium text-on-ink">New</span>
            Variation orders signed before you do the work
            <ArrowRight className="size-[13px] text-subtle" />
          </Link>
          <H1 className="mt-7 text-[clamp(42px,6.6vw,78px)]">
            Get paid for all <br /> the work you do. <span className="mt-4 block text-[clamp(21px,2.6vw,32px)] leading-[1.2] tracking-[-0.03em] text-subtle">Quoting and job management software for UK builders</span>
          </H1>
          <p className="mt-6 max-w-[640px] text-[clamp(17px,1.6vw,19px)] leading-[1.55] text-pretty text-ink-2">
            The extra sockets nobody wrote down. The quote that went out a week late. The final payment you&apos;re still chasing. Get your quotes out faster, your extras signed and every stage billed on time, so the money you&apos;ve earned ends up in your bank.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <PrimaryCta href={siteLinks.pricing}>Start free</PrimaryCta>
            <Button asChild variant="outline" size="lg" className="shadow-[0_0_0_1px_var(--input),0_1px_2px_rgb(16_16_15/0.05)]">
              <Link href={siteLinks.demo}>
                <Calendar className="text-ink-2" />
                Book a 20-min demo
              </Link>
            </Button>
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-subtle">
            {["Free plan, no card", "One price for the whole firm", "VAT, CIS and reverse charge built in"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-[13px]" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto mt-16 max-w-[1200px]">
          <div className="rounded-[22px] bg-card/60 p-2.5 shadow-[0_0_0_1px_rgb(16_16_15/0.06)]">
            <Screenshot screen="quote" url="app.builder-os.co.uk/quotes/Q-1042" />
          </div>
          <div className="absolute bottom-14 -left-2 flex w-[300px] max-w-[70%] items-start gap-3 rounded-[14px] bg-card px-4 py-3.5 shadow-[0_0_0_1px_var(--border),0_20px_40px_-16px_rgb(16_16_15/0.25)]">
            <span className="flex size-8 flex-none items-center justify-center rounded-full bg-success-soft text-success">
              <PenLine className="size-[15px]" />
            </span>
            <div className="text-[13.5px] leading-[1.45]">
              <div className="font-semibold">Sarah Okafor accepted Q-1042</div>
              <div className="text-subtle">Signed on their phone, 9:42pm</div>
            </div>
          </div>
        </div>
      </section>

      {/* Where it goes */}
      <section className="px-6 pt-28">
        <Container>
          <H2 className="max-w-[720px] text-[clamp(28px,3.4vw,40px)] leading-[1.1]">You can be flat out all year and still wonder where the money went.</H2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-[18px] bg-hairline shadow-ring md:grid-cols-3">
            {leaks.map((l) => (
              <div key={l.said} className="flex flex-col gap-3 bg-card p-7">
                <h3 className="text-lg leading-[1.35] font-semibold tracking-[-0.015em]">{l.said}</h3>
                <p className="text-[15px] leading-[1.6] text-ink-2">{l.cost}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 01 Quoting */}
      <section className="px-6 pt-32">
        <Container>
          <div className="flex max-w-[680px] flex-col gap-4">
            <Eyebrow className="tracking-[0.02em]">01 · Quoting software</Eyebrow>
            <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">Get your price in while they still want you.</H2>
            <p className="text-[17px] leading-[1.6] text-pretty text-ink-2">
              While you&apos;re finding a free Sunday to price it, someone else has already sent theirs. With your rates saved, you can quote the same day, see what you&apos;ll make before you press send, and get it signed online.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <FeatureCard title="Know what you'll make before you send it" body="It feels like your spreadsheet: sections, quantities, rates and markup on every line. But the sums and VAT are done for you, and your margin shows as you type, so you don't find out in week six that you priced it wrong.">
              <div className="overflow-hidden rounded-xl text-[13px] shadow-ring tabular">
                <div className="grid grid-cols-[1fr_40px_64px] border-b sm:grid-cols-[40px_1fr_54px_76px_84px] border-hairline bg-surface px-3 py-2 text-[11.5px] text-subtle">
                  <span className="max-sm:hidden">#</span>
                  <span>Item</span>
                  <span className="text-right">Qty</span>
                  <span className="text-right max-sm:hidden">Rate</span>
                  <span className="text-right">Total</span>
                </div>
                <MiniGridRow code="2.2" item="Cavity wall, facing brick" qty="28" rate="165.00" total="£5,313" />
                <MiniGridRow code="2.3" item="Warm flat roof, EPDM" qty="22" rate="138.00" total="£3,491" selected />
                <MiniGridRow code="2.4" item="Roof lantern 2.5 × 1m" qty="1" rate="2,400.00" total="£2,592" />
              </div>
            </FeatureCard>
            <FeatureCard title="Get your evenings back" body="Stop pricing the same bathroom twice. Save your rates and bundles in a price library, or upload the list you already have. The next quote starts from the last one.">
              <div className="flex flex-col gap-2">
                {library.map((l) => (
                  <div
                    key={l.name}
                    className={cn("flex items-center gap-3 rounded-xl bg-card px-3.5 py-[11px] text-sm", l.selected ? "shadow-selected" : "shadow-ring")}
                  >
                    <Library className="size-[15px] text-subtle" />
                    <span className="flex-1 font-medium">{l.name}</span>
                    <span className="text-[12.5px] text-subtle">{l.unit}</span>
                    <span className="w-16 text-right font-medium tabular">{l.rate}</span>
                  </div>
                ))}
              </div>
            </FeatureCard>
            <FeatureCard title="Stop wondering if they've read it" body="They get a link, not a PDF that goes quiet. See when they open the quote, answer their question on the line it's about, and get it signed from their sofa.">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5 rounded-xl bg-muted px-3 py-2.5 font-mono text-[12.5px] text-ink-3">
                  <LinkIcon className="size-3.5 text-subtle" />
                  <span className="flex-1 truncate">www.builder-os.co.uk/q/hale-sons/1042</span>
                  <span className="font-sans text-[13px] font-medium">Copy</span>
                </div>
                {activity.map((a) => (
                  <div key={a.text} className="flex items-center gap-2.5 p-0.5 text-[13.5px]">
                    <span className={cn("size-2 rounded-full", a.dot)} />
                    <span className="flex-1 text-ink-3">{a.text}</span>
                    <span className="text-[12.5px] text-subtle">{a.when}</span>
                  </div>
                ))}
              </div>
            </FeatureCard>
            <FeatureCard title="Win on trust, not just price" body="Homeowners worry about cowboys. A clear quote with your logo, your terms and the stage payments set out answers that worry before they ask.">
              <div className="flex items-end justify-center gap-3.5 pt-1.5" aria-hidden>
                <div className="flex h-[190px] w-[150px] -rotate-3 flex-col gap-[7px] rounded-lg bg-card p-3.5 shadow-[0_0_0_1px_var(--border),0_14px_28px_-14px_rgb(16_16_15/0.25)]">
                  <div className="flex items-center justify-between">
                    <span className="size-[22px] rounded-[5px] bg-[#2B3A33]" />
                    <span className="font-mono text-[8px] text-subtle">Q-1042</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-4/5 rounded-[3px] bg-ink" />
                  <div className="h-1 w-[55%] rounded-[2px] bg-pebble" />
                  <div className="my-1.5 h-px bg-hairline" />
                  <div className="h-1 rounded-[2px] bg-hairline" />
                  <div className="h-1 rounded-[2px] bg-hairline" />
                  <div className="h-1 w-[70%] rounded-[2px] bg-hairline" />
                  <div className="mt-auto flex items-center justify-between">
                    <span className="h-1 w-[30%] rounded-[2px] bg-pebble" />
                    <span className="text-[10px] font-semibold">£34,851</span>
                  </div>
                </div>
                <div className="flex h-[190px] w-[150px] translate-y-[-8px] rotate-2 flex-col gap-[7px] rounded-lg bg-card p-3.5 shadow-[0_0_0_1px_var(--border),0_14px_28px_-14px_rgb(16_16_15/0.25)]">
                  <div className="text-[9px] font-semibold">Payment schedule</div>
                  {pdfPlan.map(([l, a]) => (
                    <div key={l} className="flex justify-between border-b border-line py-[3px] text-[8.5px] text-ink-2">
                      <span>{l}</span>
                      <span>{a}</span>
                    </div>
                  ))}
                  <div className="mt-auto rounded bg-brand-soft p-1.5 text-[8px] leading-[1.4] text-brand-deep">
                    Note: worktop is a provisional sum until slab is chosen.
                  </div>
                </div>
              </div>
            </FeatureCard>
            <div className="md:col-span-2">
              <FeatureCard title="Measure once, and never drive back for a missing size" body="Sketch the floor plan to scale and the floor, wall and ceiling sizes go straight onto the quote. Attach the plan, and your client can see what they're paying for.">
                <PlanToQuote />
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="Price the extension without losing Sunday to a scale ruler" body="Upload the architect's PDF and trace each room once. Walls, floors and roofs become boarding, skim, flooring and tiles, with waste added and doors taken off, then go onto the quote at your rates. On Pro.">
                <Screenshot screen="takeoffs" chrome={false} baseHeight={700} className="rounded-xl shadow-ring" />
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="Show them the kitchen before they've paid for it" body="Plan it in 3D around their real walls, doors and windows. Your client walks round it on their phone, tries the door colours and worktops you allow, and sends you their favourite. Every unit, handle and metre of worktop is on the list, ready to price. Click a look to try it. On Essentials and Pro.">
                <KitchenLooks />
                <ArrowLink href={siteLinks.kitchens}>More about the kitchen planner</ArrowLink>
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="Order the right tap first time" body="Put the floors, taps, doors or kitchens you supply in an online product catalogue and share one link. Clients save what they like and give you the code. Type it in and their choices go onto the quote, so nobody's scrolling back through messages.">
                <Screenshot screen="products" chrome={false} baseHeight={760} className="rounded-xl shadow-ring" />
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="Settle “I thought that was included” before you start" body="Your building contract is already written. The client, the work, the price and the payments come straight from the quote they accepted. Change what you like, sign it, and they sign on their phone. We're not solicitors and it isn't legal advice, so have your version checked once, then use it on every job.">
                <Screenshot screen="contracts" chrome={false} baseHeight={620} className="rounded-xl shadow-ring" />
              </FeatureCard>
            </div>
          </div>
          <div className="mt-8">
            <ArrowLink href={siteLinks.quoting}>More about quoting software for builders</ArrowLink>
          </div>
        </Container>
      </section>

      {/* 02 Take a look around */}
      <section className="px-6 pt-32">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="flex max-w-[620px] flex-col gap-4">
              <Eyebrow>02 · Job management software</Eyebrow>
              <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">Know what&apos;s happening on every job, without driving round.</H2>
              <p className="text-[17px] leading-[1.6] text-pretty text-ink-2">
                One place for the quote, the drawings, the team, the costs and the payments, instead of six WhatsApp groups. Have a look round.
              </p>
            </div>
            <ArrowLink href={siteLinks.startFree} icon={ArrowUpRight}>
              Try it with example data
            </ArrowLink>
          </div>
          <ProductTour />
        </Container>
      </section>

      {/* 03 After the yes */}
      <section className="mt-32 bg-night px-6 py-28 text-night-ink">
        <Container>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-center gap-14">
            <div className="flex flex-col gap-[18px]">
              <Eyebrow className="text-night-text">03 · Variation orders</Eyebrow>
              <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05] text-white">&ldquo;I never agreed to that.&rdquo;</H2>
              <p className="max-w-[520px] text-[17px] leading-[1.6] text-night-text">
                You did the work. They forgot the conversation. So you knock it off the bill to keep the peace, and the margin goes with it. Price the change while you&apos;re standing in the room, and don&apos;t start until they&apos;ve signed. When the final bill lands, there&apos;s nothing to argue about.
              </p>
              <ol className="mt-2.5 flex flex-col gap-3">
                {variationFlow.map((t, i) => (
                  <li key={t} className="flex items-center gap-3.5">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-night-well font-mono text-xs text-night-text shadow-[inset_0_0_0_1px_#2E2E2B]">{i + 1}</span>
                    <span className="text-[15.5px] text-night-ink">{t}</span>
                  </li>
                ))}
              </ol>
              <ArrowLink href={siteLinks.variations} className="mt-2 text-night-ink hover:text-white">
                How variation orders work
              </ArrowLink>
            </div>
            <div className="relative flex min-h-[560px] items-center justify-center">
              <div aria-hidden className="absolute inset-x-0 inset-y-10 rounded-3xl bg-[radial-gradient(ellipse_at_50%_40%,#2A2A27,#111110_70%)]" />
              <div className="relative w-[290px] rounded-[46px] bg-black p-[9px] shadow-[0_0_0_1px_#34342F,0_40px_80px_-30px_rgb(0_0_0/0.8)]">
                <div className="overflow-hidden rounded-[38px]">
                  <Screenshot screen="mobile" chrome={false} baseWidth={390} baseHeight={844} />
                </div>
              </div>
            </div>
          </div>
          <div className="mt-24 mb-16 h-px bg-night-edge" />
          <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
            <h3 className="max-w-[560px] text-[clamp(26px,3vw,36px)] leading-[1.1] font-semibold tracking-[-0.03em] text-white">
              The other places a good job loses money.
            </h3>
            <ArrowLink href={siteLinks.features} className="text-night-ink hover:text-white">
              All features
            </ArrowLink>
          </div>
          <div className="grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-4 rounded-[18px] bg-night-edge shadow-[0_0_0_1px_#262624]">
            {modules.map((m) => (
              <Link
                key={m.name}
                href={m.href}
                className="flex min-h-[170px] flex-col gap-3 bg-night-tile px-6 py-[26px] text-night-ink transition-colors duration-[120ms] hover:bg-night-raised hover:text-night-ink"
              >
                <m.icon className="size-5" strokeWidth={1.5} />
                <h4 className="mt-auto text-base font-semibold tracking-[-0.01em]">{m.name}</h4>
                <p className="text-sm leading-normal text-night-text">{m.desc}</p>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 04 The paperwork */}
      <section className="px-6 pt-32">
        <Container>
          <div className="mb-10 flex max-w-[720px] flex-col gap-4">
            <Eyebrow>04 · Invoicing, CIS and VAT</Eyebrow>
            <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">Do the invoice once. Then leave it alone.</H2>
            <p className="text-[17px] leading-[1.6] text-ink-2">
              Typing it into {BOOKS_NAMES} again is an evening you don&apos;t get back. Getting the VAT wrong is worse. Raise it once in Builder OS and both are taken care of.
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-4">
            <FeatureCard
              title={`Your evenings aren't for typing into ${BOOKS_NAMES}`}
              body={`Every invoice lands in ${BOOKS_NAMES} with the right VAT code and its job. Paid in Builder OS, the payment's there too; matched in your books, it's marked paid here. Nothing typed twice, nothing counted twice.`}
            >
              <BooksFlow />
              <QuickBooksNote className="mt-4 block" />
            </FeatureCard>
            <FeatureCard
              title="Don't have an invoice bounced over VAT"
              body="Tick one box on the client and every quote, variation and invoice uses the VAT reverse charge: the VAT shown but not charged, with HMRC's exact wording. So a main contractor has no reason to send it back and pay you a month later."
            >
              <ReverseChargeInvoice />
            </FeatureCard>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            <ArrowLink href={siteLinks.invoicing}>Invoicing and stage payments for builders</ArrowLink>
            <ArrowLink href="/integrations/xero">How Builder OS works with Xero</ArrowLink>
          </div>
        </Container>
      </section>

      {/* Free help */}
      <section className="px-6 pt-32">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <H2 className="max-w-[620px] text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Not ready for software? Start with these. They&apos;re free.</H2>
            <ArrowLink href={siteLinks.tools}>All free tools</ArrowLink>
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {freebies.map((f) => (
              <li key={f.href} className="flex flex-col gap-2 rounded-[18px] bg-card p-7 shadow-ring">
                <h3 className="text-lg leading-[1.3] font-semibold tracking-[-0.015em]">{f.title}</h3>
                <p className="mb-3 text-[15px] leading-[1.55] text-ink-2">{f.body}</p>
                <ArrowLink href={f.href} className="mt-auto">
                  {f.label}
                </ArrowLink>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Founder note */}
      <section className="px-6 pt-32">
        <div className="mx-auto flex max-w-[780px] flex-col gap-[22px]">
          <Eyebrow>Why this exists</Eyebrow>
          <p className="text-[clamp(22px,2.4vw,28px)] leading-[1.35] font-medium tracking-[-0.02em] text-pretty">
            &ldquo;I co-own a renovation company: 25 employees, around £1.6 million a year. I know what it costs when an extra goes ahead on a handshake, or a quote sits in the van for a week.&rdquo;
          </p>
          <p className="text-base leading-[1.65] text-ink-2">
            My background is software engineering, so I built the system I wanted for a firm like ours. Most tools are made for call-outs and one-day jobs. Renovations run for weeks, change halfway through and get paid in stages. That&apos;s the part Builder OS looks after.
          </p>
          <p className="text-base leading-[1.65] text-ink-2">It&apos;s new, and we&apos;re looking for our first 100 companies. You won&apos;t find a wall of five-star reviews here yet. Try it on one real quote and judge it on that.</p>
          <div className="mt-1.5 flex items-center gap-3.5">
            <Avatar initials={FOUNDER.initials} size={44} className="text-base" />
            <div>
              <div className="font-semibold">{FOUNDER.name}</div>
              <div className="text-sm text-subtle">{FOUNDER.role}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing teaser */}
      <section className="px-6 pt-32">
        <Container>
          <div className="mx-auto mb-11 max-w-[620px] text-center">
            <H2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Take on another pair of hands. Pay the same.</H2>
            <p className="mt-3.5 text-[16.5px] text-ink-2">One price for the whole company. One extra signed off most months should cover it.</p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
            {plans.map((p) => (
              <div
                key={p.id}
                className={cn(
                  "flex flex-col gap-[18px] rounded-[18px] p-7",
                  p.featured ? "bg-slab text-white shadow-[0_20px_40px_-20px_rgb(16_16_15/0.45)]" : "bg-card text-ink shadow-ring",
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  <span className={cn("rounded-full px-[9px] py-[3px] text-xs font-medium", p.featured ? "bg-white/[0.09] text-night-ink" : "bg-line text-ink-2")}>
                    {p.homeTag}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[44px] font-semibold tracking-[-0.04em]">{p.price}</span>
                  <span className={cn("text-sm", p.featured ? "text-night-text" : "text-ink-2")}>{p.id === "free" ? "forever" : "/ month"}</span>
                </div>
                {p.id !== "free" && <div className={cn("-mt-3 text-[13px]", p.featured ? "text-night-text" : "text-ink-2")}>Or {priceFor(p.id, "year").price} a year, with 2 months free</div>}
                {p.launch && <div className={cn("-mt-3 text-[13px]", p.featured ? "text-night-text" : "text-ink-2")}>{p.launch}</div>}
                <div className={cn("min-h-11 text-[14.5px] leading-[1.55]", p.featured ? "text-night-text" : "text-ink-2")}>{p.homeDesc}</div>
                <Link
                  href={siteLinks.pricing}
                  className={cn(
                    "flex h-[42px] items-center justify-center rounded-[11px] text-[14.5px] font-medium",
                    p.featured ? "bg-white text-night hover:text-night" : "bg-ink text-on-ink hover:text-on-ink",
                  )}
                >
                  {p.homeCta}
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="px-6 pt-32">
        <Container className="max-w-[820px]">
          <H2 className="mb-6 text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Questions builders ask</H2>
          <FaqDetails faqs={faqs} />
        </Container>
      </section>

      <section className="px-6 pt-32 pb-28">
        <DarkCtaBand
          grid
          className="py-[clamp(48px,7vw,88px)]"
          title="There's a quote you still haven't sent."
          body="Do that one in Builder OS. It's free, there's no card, and we'll set up your first quote with you if you'd like a hand."
        />
      </section>
    </>
  );
}

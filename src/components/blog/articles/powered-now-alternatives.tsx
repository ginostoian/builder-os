import { MagnetCard } from "@/components/magnets/magnet-card";
import { blogArticle } from "@/lib/content/articles";
import {
  AnswerCapsule,
  ArticleCta,
  AuthorBio,
  Callout,
  Cite,
  DataTable,
  FaqList,
  Figure,
  In,
  References,
  TakeawayList,
  TocGrid,
  styles,
} from "@/components/blog/article-kit";

const article = blogArticle("powered-now-alternatives");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function PoweredNowAlternatives() {
  return (
    <>
      <AnswerCapsule>
        The best Powered Now alternative depends on the job you do. Builder OS suits renovation firms paid in stages, from £49 a month per company. YourTradebase is the
        simplest, at £29 plus £15 per extra user. Tradify is the closest match for short jobs, Fergus is strongest on job costing, and Buildxact on takeoffs.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "Powered Now costs £28 a month for one person. The £28 plan is single-user, so teams start at £32 each.",
          "Six people on Powered Now cost £192 to £240 a month before VAT. On YourTradebase it’s £104.",
          "Stay put if certificates, offline quoting or its low solo price are why you bought it.",
          "Look elsewhere if your jobs run for months and change along the way.",
          "Yearly plans save two months, but the terms give no pro-rated refund if you leave early.",
        ]}
      />

      <TocGrid items={article.toc} />

      <p className={styles.p}>
        We make Builder OS, one of the tools below, so read this with that in mind. We’ve tried to be useful anyway, which includes telling you when to stay where you are. Prices
        come from each company’s own UK pricing page on 26 December 2026, before VAT and on monthly billing. We’ve compared published features and prices. We haven’t run
        a full job through every tool.
      </p>

      <h2 id="what-it-does-well" className={styles.h2}>
        What Powered Now does well
      </h2>
      <p className={styles.lead}>
        Powered Now is a UK-built app for trades that covers quotes, invoices, scheduling and certificates. It’s strongest for small teams doing lots of visits, especially
        gas and electrical work, where a form has to be filled in and signed before you leave.
      </p>
      <p className={styles.p}>
        A few things stand out on <Cite href="https://powerednow.com/pricing/">its pricing page</Cite>. There’s no contract on monthly plans, and the 14-day trial doesn’t ask for a card. It’s HMRC-recognised for Making
        Tax Digital, and VAT returns can go in from the app on the Professional and Premium plans. You get more than 80 forms and certificates. Quotes can be{" "}
        <Cite href="https://powerednow.com/features/quoting/">written offline</Cite> and sync when the signal’s back, which matters if you’ve ever priced a basement.
      </p>
      <p className={styles.p}>
        It also handles deposits and <Cite href="https://powerednow.com/features/deposits/">part payments</Cite>, so it’s wrong to say it can’t do staged work. It can split a bigger
        job into several invoices. The question for a renovation firm is what happens in between, when the client moves a wall.
      </p>
      <Callout title="Don’t switch if…">
        you’re a sole trader who lives in certificates, or you quote offline every week. At £28 a month for one user, Powered Now is hard to beat on price.
      </Callout>

      <h2 id="pricing" className={styles.h2}>
        How much does Powered Now cost?
      </h2>
      <p className={styles.lead}>
        Powered Now costs £28 a month for Business, £32 per user for Professional and £40 per user for Premium, plus VAT. Paying yearly costs £280, £320 or £400, which is two
        months free. Business is for one person only, so a team of two starts at £64.
      </p>
      <DataTable
        caption="Powered Now plans, checked 26 December 2026, before VAT"
        head={["Plan", "Monthly", "Yearly", "What it adds"]}
        rows={[
          ["Business", "£28, one user only", "£280", "Quotes, invoices, projects, deposits and part payments"],
          ["Professional", "£32 per user", "£320 per user", "Certificates and forms, VAT returns, Xero and QuickBooks Online, team tools, time tracking"],
          ["Premium", "£40 per user", "£400 per user", "Customer portal, automatic quote and invoice chasing, drag-and-drop scheduling, AI receipts"],
        ]}
      />
      <p className={styles.p}>
        Two details are easy to miss. The first is what sits on Premium. Automatic chasing and the customer portal are the features a building firm tends to want, and
        they’re on the £40 plan. For six people that’s £240 a month, or £2,880 a year.
      </p>
      <p className={styles.p}>
        The second is the yearly discount. Powered Now’s <Cite href="https://powerednow.com/terms-conditions/">terms</Cite> say you can cancel without notice, but there’s no right to a
        pro-rated refund on payments made in advance. That’s a normal trade-off for a discount. Just stay monthly until you’re sure.
      </p>
      <p className={styles.p}>
        Extras cost more. The call-answering service starts at £29 a month. If you’re comparing totals, add up only what you’d really switch on.
      </p>

      <h2 id="why-builders-switch" className={styles.h2}>
        Four reasons builders look for an alternative
      </h2>
      <p className={styles.lead}>
        Powered Now is a trades app first. Most reasons to leave come from the shape of the work, not from faults in the software: longer jobs, more changes, more people on
        site, and clients who want to see what’s going on.
      </p>
      <h3 id="variations" className={styles.h3}>
        1. Your jobs change halfway through
      </h3>
      <p className={styles.p}>
        A boiler swap is agreed on Monday and done by Wednesday. A loft conversion isn’t. The client adds a rooflight, drops the fitted wardrobe and moves two sockets. You need
        each change priced, signed and added to the contract total. We read Powered Now’s pages on quoting, invoicing, deposits, jobs, the customer portal and construction, and
        didn’t find a variations feature described. It may be there under another name, so ask in your trial.
      </p>
      <h3 id="team-cost" className={styles.h3}>
        2. Half your logins are barely used
      </h3>
      <p className={styles.p}>
        A site lead who uploads three photos a day costs the same as the person pricing every job. At £32 to £40 each, that puts firms off giving everyone access. Then the
        photos end up on WhatsApp, and you’re paying for software that only the office uses.
      </p>
      <h3 id="margin" className={styles.h3}>
        3. You want to see margin while the job’s still running
      </h3>
      <p className={styles.p}>
        Finding out you lost £3,000 is only useful before the job ends. If that’s your problem, look for quoted cost against actual cost, updated as bills and hours come in.
      </p>
      <h3 id="leaving" className={styles.h3}>
        4. A bad experience with renewal or support
      </h3>
      <p className={styles.p}>
        Reviews are mostly good. Powered Now quotes 4.7 out of 5 from more than 1,200 reviews. Some reviewers on Trustpilot do complain about renewals and cancelling, and the
        company has replied by pointing to its renewal notices. Every tool here has complaints like that. The fix is the same for all of them: put the renewal date
        in your calendar the day you sign up.
      </p>

      <h2 id="cost-by-team-size" className={styles.h2}>
        Powered Now alternatives: cost for 1, 3, 6 and 12 people
      </h2>
      <p className={styles.lead}>
        For one person, Powered Now is the cheapest paid plan here, by £1. At three, Builder OS Essentials costs less than any per-user tool on this list. At six, Powered Now is £192 to £240 a
        month, against £104 for YourTradebase and £49 or £89 for Builder OS.
      </p>
      <Figure
        src={img("powered-now-alternatives-cost-by-team-size.png")}
        height={961}
        alt="Monthly cost before VAT for a six-person firm. Builder OS Essentials £49, Builder OS Pro £89 (£119 after our first 100 companies), YourTradebase £104, Buildxact Foundation £119, Powered Now Professional £192, Tradify Lite £204, Fergus Essentials £234."
        caption="Monthly billing before VAT, 26 December 2026. Plans differ in what they include, so compare features as well as price."
      />
      <DataTable
        caption="Monthly cost before VAT, cheapest to dearest plan that allows that many users"
        head={["Tool", "1 person", "3 people", "6 people", "12 people"]}
        rows={[
          ["Powered Now", "£28–£40", "£96–£120", "£192–£240", "£384–£480"],
          ["YourTradebase", "£29", "£59", "£104", "£194"],
          ["Tradify", "£34–£44", "£102–£132", "£204–£264", "£408–£528"],
          ["Fergus", "£39–£45", "£117–£135", "£234–£270", "Ask: 10+ is custom"],
          ["Buildxact", "£119–£349", "£119–£349", "£119–£349", "£119–£349"],
          ["Builder OS", "£49 or £89", "£49 or £89", "£49 or £89", "£49 or £89"],
        ]}
      />
      <p className={styles.p}>
        Builder OS Pro goes up to £119 after our first 100 companies, and there’s a free plan for one person sending up to three quotes a month. Fergus also sells timesheet-only logins from
        £12 a month, which can bring its total down a lot if most of your team only clock in.
      </p>
      <p className={styles.p}>
        Do your own version before you book any demos. Count the people who need to log in, not the people you employ. Then do it again for the size you want to be in two years.
        A per-user tool that’s cheap today can be the dearest one by the time you’ve settled into it.
      </p>

      <h2 id="alternatives" className={styles.h2}>
        The 5 best Powered Now alternatives for UK builders
      </h2>
      <p className={styles.lead}>
        Pick by the problem you’re trying to fix. There’s one tool below for each: stage payments and variations, simplicity, a like-for-like swap, job costing, and
        pricing from drawings.
      </p>
      <Figure
        src={img("which-powered-now-alternative.png")}
        height={696}
        alt="Which Powered Now alternative fits. Long jobs paid in stages: Builder OS. Fewer features and a lower bill: YourTradebase. Similar app for short jobs: Tradify. Knowing what each job made: Fergus. Pricing from drawings: Buildxact. Certificates and offline quotes: stay with Powered Now."
      />

      <h3 id="builder-os" className={styles.h3}>
        1. Builder OS: best for renovation firms paid in stages
      </h3>
      <p className={styles.p}>
        This is ours. It’s built around jobs that last weeks or months. The client signs the quote on their phone, and your{" "}
        <In href="/features/invoicing-and-stage-payments">payment plan</In> turns into stage invoices with reminders. When something changes, you price the{" "}
        <In href="/features/variation-orders">variation</In> and send it for approval. Work taken out shows as a credit. Both paid plans include projects, contracts, a client portal with progress photos, job costs and CIS deductions. Essentials covers two live projects at a time and Pro has no limit. <strong>Price:</strong> Free, £49 a month per company, or £89 for Pro (£119 after our first 100 companies).
      </p>
      <p className={styles.p}>
        <strong>You give up:</strong> gas and electrical certificates, a QuickBooks link (we’re working on it) and card payments. Clients pay you by bank transfer. We’re also much newer than everyone else here, so there are no reviews to go on yet.
      </p>

      <h3 id="yourtradebase" className={styles.h3}>
        2. YourTradebase: best for keeping it simple
      </h3>
      <p className={styles.p}>
        Quotes, jobs, invoices and certificates, without much else to learn. It connects to Xero and QuickBooks. The trial is 30 days, twice as long as most, and afterwards you drop
        to a limited free account instead of being locked out. <strong>Price:</strong>{" "}
        <Cite href="https://www.yourtradebase.com/pricing">£29 a month plus £15 for each extra user</Cite>. <strong>You give up:</strong> depth on long, multi-stage jobs.
      </p>

      <h3 id="tradify" className={styles.h3}>
        3. Tradify: closest match for short jobs
      </h3>
      <p className={styles.p}>
        If you like how Powered Now works but want a different app, start here. Tradify covers the same ground and has a deep set of integrations. Progress invoicing,
        including deposits and retentions, starts on the £37 Pro plan. <strong>Price:</strong>{" "}
        <Cite href="https://www.tradifyhq.com/uk/pricing">£34, £37 or £44 per user a month</Cite>. <strong>You give up:</strong> money. It’s dearer per head at every
        level. We’ve compared it in detail in <In href="/blog/tradify-alternatives-for-builders">Tradify alternatives</In>.
      </p>

      <h3 id="fergus" className={styles.h3}>
        4. Fergus: best for knowing what each job made
      </h3>
      <p className={styles.p}>
        Fergus is the one to try if you’re busy and can’t see where the money goes. Its strength is live job costing. Onboarding includes a free hour with their team.{" "}
        <strong>Price:</strong> <Cite href="https://fergus.com/uk/pricing/">from £39 or £45 per user a month</Cite>. <strong>You give up:</strong> phone support on the cheaper
        plan, which is email and chat only.
      </p>

      <h3 id="buildxact" className={styles.h3}>
        5. Buildxact: best for pricing from drawings
      </h3>
      <p className={styles.p}>
        Buildxact measures from PDF plans and turns the quantities into an estimate. If takeoffs eat your weekends, no trades app will fix that and this might.{" "}
        <strong>Price:</strong> £119 to £349 a month with unlimited users. <strong>You give up:</strong> the low entry price, and UK tax features we could find no mention of. See
        our full <In href="/blog/buildxact-uk">Buildxact UK guide</In>.
      </p>

      <h2 id="compare" className={styles.h2}>
        Powered Now vs the alternatives: features side by side
      </h2>
      <p className={styles.lead}>
        On quotes and invoices they’re all fine. The differences that cost you money are who can use it, which accounts package it talks to, and what you have to pay extra to
        unlock.
      </p>
      <DataTable
        caption="From each vendor’s UK pages, December 2026. “Ask” means we couldn’t confirm it there"
        head={["", "Powered Now", "Builder OS", "YourTradebase", "Tradify"]}
        rows={[
          ["Charged by", "User", "Company", "User", "User"],
          ["Free trial", "14 days, no card", "14 days, no card, then Free", "30 days, then limited free", "14 days"],
          ["Staged invoices", "✓", "✓ from Essentials", "Ask", "✓ from Pro"],
          ["Client-approved variations", "Ask", "✓ from Essentials", "Ask", "Ask"],
          ["Certificates and forms", "80+, from Professional", "✕", "✓", "✓ from Pro"],
          ["CIS", "✓", "✓ from Essentials", "Ask", "Ask"],
          ["Xero", "✓ from Professional", "✓ from Essentials", "✓", "✓"],
          ["QuickBooks", "✓ from Professional", "Coming soon", "✓", "✓"],
        ]}
      />
      <h3 id="vs-tradify" className={styles.h3}>
        Powered Now vs Tradify
      </h3>
      <p className={styles.p}>
        This is the pair people compare most. Powered Now is cheaper per person on every plan, was built for UK rules, and has MTD filing. Tradify’s site shows a bigger review base,
        with more than 9,000 ratings. For two or three people doing small works, let the trial decide. Give both the same real job
        and see which one you’d rather use in the rain.
      </p>

      <MagnetCard guide="get-paid-pack" from={`blog/${article.slug}`} />

      <h2 id="how-to-switch" className={styles.h2}>
        How to switch without losing a job
      </h2>
      <p className={styles.lead}>
        Don’t move live jobs. Finish them where they started, and put every new enquiry into the new tool from a set date. Allow about four weeks, and avoid your VAT quarter end.
      </p>
      <Figure
        src={img("powered-now-trial-test-checklist.png")}
        height={785}
        alt="A one-job trial test for any Powered Now alternative, in six steps: price a real job, get it accepted on a phone, change the job, invoice stage two, add everyone who needs a login, and export your data."
      />
      <p className={styles.p}>
        That test takes an evening and tells you more than a demo, because a demo never shows you the awkward bits. The third step is the one that sorts tools for builders from tools for
        call-outs.
      </p>
      <p className={styles.p}>
        Before you cancel anything, download your customers, price list, quotes, invoices and signed certificates. Keep the certificates and VAT records somewhere you control.{" "}
        <Cite href="https://www.gov.uk/charge-reclaim-record-vat/keeping-vat-records">VAT records have to be kept for at least 6 years</Cite>, and that job is yours, not your old software’s.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "Working alone with lots of certificates: stay with Powered Now.",
          "Long jobs with changes and stages: try Builder OS.",
          "Lowest bill for a small team on a per-user tool: YourTradebase.",
          "Price it for the team you’ll have in two years, not just today’s.",
          "Test with one real job, and change it halfway through.",
        ]}
      />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        Powered Now is a good trades app at a fair price. If your week is boilers, boards and callouts, the best alternative may be no alternative. If your work is kitchens,
        lofts and extensions, you need something that copes with a job changing shape for four months, and that’s a different kind of tool.
      </p>
      <p className={styles.p}>
        So start with last month. How many extras did you do, and how many were signed before the work started? If the answer’s uncomfortable, fix that first. Our free{" "}
        <In href="/blog/variation-order-template-uk">variation order template</In> costs nothing and works with whatever software you keep. For a wider list, see the{" "}
        <In href="/blog/best-quoting-software-for-builders-uk">best quoting software for UK builders</In>.
      </p>

      <ArticleCta title="Try it on your next renovation" body="Send a quote, change the job and invoice the next stage. One price for the whole company, and 14 days free." label="Start free" />

      <FaqList faqs={article.faqs} />

      <References items={article.references} />

      <AuthorBio author={article.author} />
    </>
  );
}

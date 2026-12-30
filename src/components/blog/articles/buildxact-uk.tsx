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

const article = blogArticle("buildxact-uk");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function BuildxactUk() {
  return (
    <>
      <AnswerCapsule>
        Buildxact costs £119, £209 or £349 a month in the UK, plus VAT, with unlimited users on every plan. Paying yearly brings that down to £1,060, £1,917 or £3,141 a year. It’s worth it
        if you price from drawings several times a month. If you rarely do takeoffs, you’ll pay for its best feature and not use it.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "Foundation covers estimating. Schedules and job management start on Pro, at £209 a month.",
          "Adding the AI estimate tool to Foundation costs £218 a month, £9 more than Pro, which includes it.",
          "The page says yearly plans save 15%. The prices listed work out at 24% to 26%.",
          "We found no mention of CIS or the VAT reverse charge on the Buildxact UK pages we read. Ask before you buy.",
          "Users are unlimited, so it gets better value as your team grows.",
        ]}
      />

      <TocGrid items={article.toc} />

      <p className={styles.p}>
        We make Builder OS, which competes with part of what Buildxact does, so weigh our view accordingly. Everything about Buildxact here comes from{" "}
        <Cite href="https://www.buildxact.com/uk/pricing/">its own UK pages</Cite>, checked on 26 December 2026. We haven’t used it on a live job, and we say where something needs
        asking.
      </p>

      <h2 id="what-is-buildxact" className={styles.h2}>
        What is Buildxact, and is it built for the UK?
      </h2>
      <p className={styles.lead}>
        Buildxact is estimating and job management software for small residential builders. It comes from Australia and launched in the UK in 2022. You upload a PDF plan, measure
        on screen, and turn the quantities into a priced estimate and quote letter.
      </p>
      <p className={styles.p}>
        The <Cite href="https://www.buildxact.com/uk/features/construction-takeoff-software/">takeoff</Cite> is the reason to look at it. If you’ve ever measured a roof off an A3 print
        with a scale rule, then found the architect changed the pitch, you’ll see the appeal. Change the measurement and the materials follow.
      </p>
      <p className={styles.p}>
        It has a proper UK presence: UK prices in pounds, a UK phone line and a UK site. You’ll still notice the accent. Its{" "}
        <Cite href="https://www.buildxact.com/uk/features/construction-accounting-software/">accounting page</Cite> lists MYOB, which is an Australian package, next to Xero and
        QuickBooks. That’s cosmetic. The tax questions further down aren’t.
      </p>

      <h2 id="pricing" className={styles.h2}>
        How much does Buildxact cost per month in the UK?
      </h2>
      <p className={styles.lead}>
        Foundation is £119 a month, Pro is £209 and Master is £349, all before VAT. With VAT that’s £142.80, £250.80 and £418.80. Yearly billing works out at £89, £160 and £262 a
        month, but you commit to 12 months.
      </p>
      <Figure
        src={img("buildxact-uk-pricing-monthly-vs-annual.png")}
        height={767}
        alt="Buildxact UK cost over a year before VAT, monthly billing compared with annual billing. Foundation: £1,428 or £1,060. Pro: £2,508 or £1,917. Master: £4,188 or £3,141."
        caption="Twelve months before VAT, from Buildxact’s UK pricing page on 26 December 2026."
      />
      <DataTable
        caption="Before VAT. Every plan has unlimited users"
        head={["Plan", "Pay monthly", "Pay yearly", "You save", "Who it’s for"]}
        rows={[
          ["Foundation", "£119 (£1,428 a year)", "£1,060", "£368 (26%)", "Takeoffs, estimates and quote letters"],
          ["Pro", "£209 (£2,508 a year)", "£1,917", "£591 (24%)", "Running the job too: schedules, site app, AI estimates"],
          ["Master", "£349 (£4,188 a year)", "£3,141", "£1,047 (25%)", "Several estimators, tighter access, priority support"],
        ]}
      />
      <p className={styles.p}>
        The page describes the yearly discount as 15%, but the prices beside it work out bigger. Get the figure in writing before you pay. And treat the discount as the
        price of certainty. Three months of Foundation at full price is £357. If you’d have quit by then, the yearly plan would have cost you £703 more.
      </p>

      <h2 id="plans" className={styles.h2}>
        Which Buildxact plan do you need?
      </h2>
      <p className={styles.lead}>
        Choose Foundation if you only want faster, better estimates. Choose Pro if you want to run jobs in it as well. Master only makes sense if you’d buy both of its AI tools,
        or need to control who sees what.
      </p>
      <h3 id="foundation" className={styles.h3}>
        Foundation: estimating and winning work
      </h3>
      <p className={styles.p}>
        This has digital takeoffs, quote letters with digital signatures, supplier integration, purchase orders and lead management. For a two-person firm quoting from drawings, it may be all
        you need. It isn’t a job management tool. Job management, schedules and the Onsite app start on Pro.
      </p>
      <h3 id="pro" className={styles.h3}>
        Pro: estimating plus the job
      </h3>
      <p className={styles.p}>
        Pro adds job management, schedules, the <Cite href="https://www.buildxact.com/uk/features/onsite/">Onsite mobile app</Cite> and the AI Estimate Generator. It’s £90 a month more than
        Foundation, which is £1,080 a year. The test is simple: will your site team open the app? If they won’t, you’re paying for a schedule only you can see.
      </p>
      <h3 id="master" className={styles.h3}>
        Master: two more AI tools and access controls
      </h3>
      <p className={styles.p}>
        Master includes the AI Takeoff Assistant and Estimate Reviewer, plus access controls and priority support. If staff shouldn’t see your margins, access control isn’t a
        luxury, and it’s worth knowing it’s listed only at £349.
      </p>

      <h2 id="add-ons" className={styles.h2}>
        The add-on trap: when the next plan up is cheaper
      </h2>
      <p className={styles.lead}>
        Buildxact sells its AI tools separately at £99 to £149 a month each. That can make the smaller plan the dearer one. Foundation with the Estimate Generator is £218. Pro includes
        that tool, plus job management, for £209.
      </p>
      <Figure
        src={img("buildxact-add-ons-vs-next-plan.png")}
        height={767}
        alt="Buildxact add-on costs compared with the next plan. Foundation plus Estimate Generator is £218 a month against £209 for Pro. Pro plus Estimate Reviewer is £358 against £349 for Master. Pro plus Estimate Reviewer and Takeoff Assistant is £457 against £349 for Master."
        caption="Monthly billing before VAT, 26 December 2026."
      />
      <p className={styles.p}>
        The same thing happens higher up. Pro with the Estimate Reviewer comes to £358, and Master is £349 with the Takeoff Assistant thrown in. So the rule is easy: <strong>never add
        the Estimate Generator to Foundation, or the Estimate Reviewer to Pro</strong>. Move up instead.
      </p>
      <p className={styles.p}>
        The only add-on that can make sense is the Takeoff Assistant on Pro, at £308 together. Try it on three of your own drawings first. AI measuring is only useful if checking it is
        quicker than doing it, and that depends on how clean your architect’s PDFs are.
      </p>

      <h2 id="worth-it" className={styles.h2}>
        Is Buildxact worth it? Work out your cost per quote
      </h2>
      <p className={styles.lead}>
        Divide the monthly price by the number of drawings you price. Foundation at £119 is £119 a quote if you price one a month, £29.75 at four, and £14.88 at eight. Then
        compare that with the hours it saves.
      </p>
      <DataTable
        caption="Foundation at £119 a month, with your time valued at £35 an hour"
        head={["Drawings priced a month", "Software cost per quote", "Time it must save per quote"]}
        rows={[
          ["1", "£119.00", "3 hours 24 minutes"],
          ["2", "£59.50", "1 hour 42 minutes"],
          ["4", "£29.75", "51 minutes"],
          ["8", "£14.88", "26 minutes"],
        ]}
      />
      <p className={styles.p}>
        The £35 is an example, so use your own rate. At four or more drawings a month, the bar is low. At one, you’d need to save most of a morning every time, and you’ll also be relearning the
        software each month, because nobody remembers a tool they use twelve times a year.
      </p>
      <p className={styles.p}>
        Set-up time is the cost that isn’t on the pricing page. An estimate is only as good as the rates behind it. Budget a couple of quiet days to load your materials, labour
        and usual build-ups. If you haven’t got those numbers yet, start with our guide to <In href="/blog/how-to-price-building-work">pricing building work</In>. Software makes a wrong day
        rate faster, not right.
      </p>

      <h2 id="uk-gaps" className={styles.h2}>
        CIS, VAT and variations: what to ask Buildxact
      </h2>
      <p className={styles.lead}>
        We searched six Buildxact UK pages, covering pricing, invoicing, accounting, quoting, takeoffs and the site app. None mentioned CIS or the VAT reverse charge. That
        doesn’t prove it can’t handle them, but get an answer before you commit.
      </p>
      <p className={styles.p}>
        It matters because these aren’t optional. If you pay subcontractors for construction work, you’ll usually have to register as a contractor and{" "}
        <Cite href="https://www.gov.uk/what-is-the-construction-industry-scheme">deduct money from their payments under CIS</Cite>. If you work for a main contractor, some invoices may need{" "}
        <Cite href="https://www.gov.uk/guidance/vat-domestic-reverse-charge-for-building-and-construction-services">the domestic reverse charge</Cite>. Plenty of firms do both in Xero or
        QuickBooks, and that’s fine as long as you’ve planned for it.
      </p>
      <p className={styles.p}>
        Variations look better covered. Its{" "}
        <Cite href="https://www.buildxact.com/uk/features/construction-invoicing-software/">invoicing page</Cite> says invoices show how variations affect the total. Here’s what we’d ask on the demo:
      </p>
      <DataTable
        head={["Ask them", "Why it matters"]}
        rows={[
          ["Can you show me a CIS deduction on a subcontractor’s bill?", "If not, someone does it by hand each month"],
          ["Can one invoice mix 20% and 5% VAT?", "Some renovation work can be at the reduced rate"],
          ["Which plan has invoicing, change orders and the client portal?", "They’re in the comparison chart, so check the tick for your plan"],
          ["Which UK merchants’ prices come through, and how often?", "“Supplier integration” is only useful with your supplier"],
          ["What can I export if I leave?", "Your rates and assemblies are the valuable part"],
        ]}
      />
      <Callout title="Ask to see it, not to be told.">
        “Yes, we do that” and “here it is on the screen” are different answers. Share your own drawing before the call and ask them to price that one.
      </Callout>

      <h2 id="alternatives" className={styles.h2}>
        Buildxact alternatives for UK builders
      </h2>
      <p className={styles.lead}>
        If you want takeoffs with UK prices built in, look at HBXL’s Take-off and Estimate Kit. If you also need help after the quote is signed, look at Builder OS. For design-led work,
        Houzz Pro. For larger firms wanting everything in one place, Buildertrend.
      </p>
      <Figure
        src={img("buildxact-alternatives-uk.png")}
        height={696}
        alt="Buildxact and four alternatives for UK builders. Buildxact: £119 to £349, cloud takeoffs with unlimited users. HBXL Take-off and Estimate Kit: from £109, UK estimating with 3D models. Builder OS: £49 or £89, stage payments and signed variations, with takeoffs on Pro. Houzz Pro: £89 or £139 plus £47 per extra user, design-led firms. Buildertrend: price on request, larger residential builders."
        caption="Prices per month before VAT. Rechecked 26 December 2026."
      />
      <h3 id="hbxl" className={styles.h3}>
        HBXL: the UK option for takeoffs
      </h3>
      <p className={styles.p}>
        HBXL sells EstimatorXpress from £69 a month plus VAT, and a{" "}
        <Cite href="https://hbxl.co.uk/pricing/">kit that adds on-screen takeoff from £109</Cite>. Trace a plan and it works out materials, labour and plant, and gives you a 3D model. There’s
        a 14-day trial without a card. It’s the obvious one to test against Buildxact, with the same drawing in both.
      </p>
      <h3 id="builder-os" className={styles.h3}>
        Builder OS: for what happens after the quote
      </h3>
      <p className={styles.p}>
        Ours. On Pro you can <In href="/features/construction-takeoff-software">trace an architect’s PDF</In> and send the quantities to a quote. It’s simpler than Buildxact at that end: no AI measuring, and no price book or merchant prices, so you use your own rates. Then the client signs on their phone and the job runs from there:{" "}
        <In href="/features/invoicing-and-stage-payments">stage payments</In>, <In href="/features/variation-orders">signed variations</In>, reminders, retention, job costing and CIS on Essentials at £49, for up to
        two ongoing projects. Pro has no project limit, at £89 (£119 after our first 100 companies). It syncs with Xero but not QuickBooks yet. If estimating is all you want, a dedicated tool goes further.
      </p>
      <h3 id="vs-houzz-pro" className={styles.h3}>
        Buildxact vs Houzz Pro
      </h3>
      <p className={styles.p}>
        They start in different places. Buildxact begins with a drawing and a quantity. Houzz Pro begins with a client and a look, with a{" "}
        <Cite href="https://www.houzz.co.uk/houzz-pro/pricing">3D floor planner on both UK plans</Cite> and selections boards. Houzz Pro is £89 or £139 a month with one seat, then £47 for each extra user, so
        six people cost £324 to £374. Estimates are only on the £139 plan. For a team of builders, Buildxact is usually the better value. For a kitchen designer working with a
        partner, it’s probably Houzz.
      </p>
      <h3 id="vs-buildertrend" className={styles.h3}>
        Buildxact vs Buildertrend
      </h3>
      <p className={styles.p}>
        Buildertrend does more once the job’s running, and you can’t see a price without asking for one. Third-party estimates put it well above Buildxact. If your firm is under about ten people,
        Buildxact is the gentler start. We’ve gone through the detail in <In href="/blog/buildertrend-uk">Buildertrend UK</In>.
      </p>

      <MagnetCard guide="pricing-guide" from={`blog/${article.slug}`} />

      <h2 id="trial" className={styles.h2}>
        How to get a real answer from the 14-day trial
      </h2>
      <p className={styles.lead}>
        Use a job you’ve already finished. You know what it really cost, so you’ll see straight away whether the estimate is sensible. Pricing a new job only tells you that the software
        gives you a number.
      </p>
      <p className={styles.p}>
        On day one, upload the drawing and measure one element, such as the roof. Compare it with what you ordered. By day three, load twenty of your real rates and price the whole
        job. Around day seven, send the quote letter to yourself and open it on a phone, because that’s where your client will read it. Then put the end date in your calendar and decide the day
        before.
      </p>
      <p className={styles.p}>
        Time yourself throughout. If your usual method takes six hours and this takes four on your first go, it’ll probably pay for itself. If it takes nine, be honest about whether
        you’ll stick with it. Lots of software dies in week three, and it’s rarely the software’s fault.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "Four or more drawings a month: Buildxact is worth a trial.",
          "Only want estimating: Foundation. Running jobs in it too: Pro.",
          "Compare the add-on price with the next plan before you tick the box.",
          "Get CIS, reverse charge and mixed VAT shown on screen.",
          "Test it on a finished job, where you already know the answer.",
        ]}
      />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        Buildxact makes sense for one kind of builder: someone who gets sent drawings every week and loses evenings to measuring them. Unlimited users at a flat price is fair, and the
        plans are clear once you’ve spotted the add-on overlap.
      </p>
      <p className={styles.p}>
        But look at where your money really leaks. If quotes go out late, it’s estimating, and this helps. If quotes go out fine and the trouble is unsigned extras and slow
        payments, a better takeoff won’t touch it. Our{" "}
        <In href="/blog/best-quoting-software-for-builders-uk">comparison of quoting software for UK builders</In> covers more tools on both sides.
      </p>

      <ArticleCta title="Sorted on estimating?" body="Look after the rest of the job: quotes signed on a phone, stage payments and approved extras. One price for the whole company." label="Start free" />

      <FaqList faqs={article.faqs} />

      <References items={article.references} />

      <AuthorBio author={article.author} />
    </>
  );
}

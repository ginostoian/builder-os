import { MagnetCard, ProfitCheckCard } from "@/components/magnets/magnet-card";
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

const article = blogArticle("how-to-price-building-work");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function HowToPriceBuildingWork() {
  return (
    <>
      <AnswerCapsule>
        To price building work, add up labour, materials, subcontractors and site running costs, then add contingency, a share of your yearly overheads and your profit. Divide
        by one minus your profit margin instead of adding a percentage on top. In our worked example, £16,822 of direct costs becomes a price of £23,551 before VAT.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "An employee on £200 a day costs about £274 for each day they’re actually on site.",
          "Adding 20% to your costs gives you a 16.7% margin, not 20%. To keep 20%, add 25%.",
          "Overheads aren’t profit. Work out your yearly figure once and recover a share on every job.",
          "At a 10% profit margin, a 5% discount gives away half your profit.",
          "Use price per square metre to check a quote, never to build one.",
        ]}
      />

      <TocGrid items={article.toc} />

      <h2 id="formula" className={styles.h2}>
        The formula for pricing a building job
      </h2>
      <p className={styles.lead}>
        Price = (direct costs + contingency + overheads) ÷ (1 − profit margin). Direct costs are everything you’d only spend because of this job. Overheads are what you’d spend
        anyway. Profit is what’s left after both, including after paying yourself a proper wage.
      </p>
      <p className={styles.p}>Work through it in the same order every time, and you’ll stop missing things:</p>
      <DataTable
        head={["Step", "What goes in", "Where it goes wrong"]}
        rows={[
          ["1. Labour", "Days for each task × true day cost", "Using the wage instead of the full cost"],
          ["2. Materials", "Measured quantities plus waste", "Pricing from memory"],
          ["3. Subcontractors", "Written quotes for this job", "Last year’s price"],
          ["4. Site running costs", "Skips, scaffold, fees, supervision", "Leaving them out altogether"],
          ["5. Contingency", "An allowance for what you can’t see", "Handing it over as a discount"],
          ["6. Overheads", "A share of your yearly running costs", "Calling them profit"],
          ["7. Profit", "Your margin on the final price", "Mixing up markup and margin"],
        ]}
      />
      <p className={styles.p}>
        We’ll price one example job all the way through: a single garage converted into a home office, about four weeks’ work, with an electrician and plasterer brought in. The
        rates are made up to show the method. Put your own in.
      </p>

      <h2 id="labour" className={styles.h2}>
        Step 1: work out what a day of labour really costs
      </h2>
      <p className={styles.lead}>
        Take a year of wages, add employer National Insurance and pension, then divide by the days that person is on site. For someone on £200 a day that comes to £274. Price
        their time at £200 and you lose £74 every day before you’ve bought a screw.
      </p>
      <Figure
        src={img("true-cost-of-employee-per-day-builder.png")}
        height={803}
        alt="What a £200-a-day employee costs a UK builder in 2026/27: wages £52,000, employer National Insurance £7,050 and pension £1,321, a total of £60,371. Paid for 260 days, on site for 220 after 28 days of holiday and 12 days of sickness, training and gaps. £60,371 divided by 220 is £274 a day."
      />
      <p className={styles.p}>
        For 2026 to 2027,{" "}
        <Cite href="https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027">employer National Insurance is 15% on pay above £5,000 a year</Cite>. Most
        five-day workers are due <Cite href="https://www.gov.uk/holiday-entitlement-rights">28 days’ paid holiday</Cite>, which can include bank holidays. The minimum employer
        pension contribution is 3% of qualifying earnings. The 12 days for sickness, training and gaps between jobs is our assumption, so look back at your own year.
      </p>
      <p className={styles.p}>
        That’s before vans, fuel, tools and phones, which we’ll count as overheads. Employment Allowance can cut or wipe out the National Insurance bill for a small firm, so ask your
        accountant what you really pay. The <In href="/tools/day-rate-calculator">day rate calculator</In> will do the sum for each person.
      </p>
      <h3 id="your-own-time" className={styles.h3}>
        Count your own time as well
      </h3>
      <p className={styles.p}>
        If you’re on the tools, you go in as labour at what it would cost to replace you. If you’re running the job, your time goes in as supervision. Our example has 22 days of
        labour at £274, which is <strong>£6,028</strong>, plus 3 days of supervision that we’ll add under site running costs.
      </p>
      <p className={styles.p}>
        Estimate the days task by task: strip out, floor, walls, insulation, boarding, second fix, decorating. “About a month for two lads” is how a four-week job becomes six.
      </p>

      <h2 id="materials" className={styles.h2}>
        Step 2: price materials from a list, not from memory
      </h2>
      <p className={styles.lead}>
        Measure what you need, price it at what you’ll pay this month, then add waste. Somewhere around 5% to 10% covers offcuts and breakages on most materials. In the example,
        £5,900 of materials plus 8% waste comes to £6,372.
      </p>
      <p className={styles.p}>
        Waste isn’t the same for everything. Plain bricks and studwork lose a little. Patterned tiles, herringbone flooring and sheet materials cut around awkward shapes lose a
        lot more. Allow for each one on its own line.
      </p>
      <p className={styles.p}>
        Prices move as well, so put an expiry date on your quote. Thirty days is common. If a client comes back in month four, you can check your prices again rather than
        honour one you worked out before the last increase. For anything the client hasn’t chosen yet, use a{" "}
        <In href="/blog/provisional-sum-vs-pc-sum">PC sum or provisional sum</In> and say what it covers.
      </p>
      <p className={styles.p}>
        Don’t forget the fixings: adhesive, screws, sealant, blades, dust sheets. Each one is too small to list and together they can cost hundreds. Give them a line of their own.
      </p>

      <h2 id="subcontractors-prelims" className={styles.h2}>
        Steps 3 and 4: subcontractors and site running costs
      </h2>
      <p className={styles.lead}>
        Get a written quote from each subcontractor for this job, then price the cost of running the site. Builders call these preliminaries, or prelims. They’re the lines most
        likely to be missing from a quote, and in our example they add £2,372.
      </p>
      <DataTable
        caption="Subcontractors and site running costs for the example garage conversion"
        head={["Item", "Cost"]}
        rows={[
          ["Electrician", "£950"],
          ["Plasterer", "£1,100"],
          ["Two skips at £280", "£560"],
          ["Building control fees", "£650"],
          ["Protection and final clean", "£180"],
          ["Parking and deliveries", "£160"],
          ["Supervision, 3 days at £274", "£822"],
          ["Total", "£4,422 (£2,050 subcontractors + £2,372 running costs)"],
        ]}
      />
      <p className={styles.p}>
        On bigger jobs, add scaffolding, a toilet, temporary power, plant hire and a parking suspension. Many of these cost more the longer you’re there. If the job overruns by
        two weeks, so do the scaffold hire and your supervision, which is why it helps to list them separately.
      </p>
      <p className={styles.p}>
        Ask subcontractors what their price leaves out. An electrician’s £950 may not include chasing walls or making good. If nobody has priced the making good, it’ll be you
        doing it on a Saturday.
      </p>
      <p className={styles.p}>
        Our direct costs are now £6,028 + £6,372 + £2,050 + £2,372 = <strong>£16,822</strong>.
      </p>

      <h2 id="contingency-overheads" className={styles.h2}>
        Steps 5 and 6: contingency and overheads
      </h2>
      <p className={styles.lead}>
        Add contingency for what you can’t see, then recover a share of your yearly overheads. The example uses 5% contingency (£841) and 20% for overheads (£3,533). Your
        overhead figure should come from your own accounts, because someone else’s percentage pays someone else’s bills.
      </p>
      <h3 id="contingency" className={styles.h3}>
        How much contingency to allow
      </h3>
      <p className={styles.p}>
        Published guides suggest anything from 5% to 20%, which shows how much it depends on the house. A garage with clear walls and a sound slab might need 5%. A Victorian terrace
        with nobody’s idea of what’s under the floor needs a good deal more. Better still, reduce the unknown: open up a floorboard, or list your assumptions so that a surprise
        becomes a <In href="/blog/variation-order-template-uk">signed variation</In>.
      </p>
      <h3 id="overheads" className={styles.h3}>
        How to work out your overhead percentage
      </h3>
      <p className={styles.p}>
        Add up what you’d still pay in a year if you had no jobs on: vans, insurance, yard, phones, software, accountant, marketing, office wages and the part of your own pay
        that isn’t charged to jobs. Then divide by the direct costs you expect to spend on jobs that year.
      </p>
      <p className={styles.p}>
        If your overheads are £60,000 and you expect £300,000 of direct job costs, that’s 20%. So every £100 of cost on a job needs another £20 to keep the business open. Do half
        the work and the same overheads need 40%, which is how a quiet year hurts twice.
      </p>
      <p className={styles.p}>
        The Federation of Master Builders says overheads are{" "}
        <Cite href="https://www.fmb.org.uk/resource/how-builders-can-raise-prices-without-losing-work.html">often the part builders leave out</Cite>. Do this sum once a year,
        when your accounts come back, and use the figure on every quote.
      </p>

      <MagnetCard guide="pricing-guide" from={`blog/${article.slug}`} title="Get this as a workbook you can type your own figures into" body="The garage job from this article, set up in Excel, with a 15-page guide to overheads, profit and keeping your tax money safe." />

      <h2 id="profit-margin" className={styles.h2}>
        Step 7: add profit, and don’t mix up markup and margin
      </h2>
      <p className={styles.lead}>
        Markup is a percentage of your cost. Margin is a percentage of your price. Add 20% to a £10,000 cost and you charge £12,000, but £2,000 is only 16.7% of that. To keep a
        20% margin you divide £10,000 by 0.8 and charge £12,500.
      </p>
      <Figure
        src={img("markup-vs-margin-chart-builders.png")}
        height={927}
        alt="Markup needed for each profit margin: 10% margin needs 11.1% markup, 15% needs 17.6%, 20% needs 25%, 25% needs 33.3% and 30% needs 42.9%. Price equals cost divided by one minus margin."
      />
      <p className={styles.p}>
        Mixing the two up on a £300,000 year costs thousands, and nothing looks wrong until the accounts arrive. The{" "}
        <In href="/tools/markup-margin-calculator">markup and margin calculator</In> converts either way.
      </p>
      <h3 id="how-much-profit" className={styles.h3}>
        How much profit should a builder make?
      </h3>
      <p className={styles.p}>
        Advice varies because people measure different things. Gross margin is what’s left after the direct job costs. Net margin is what’s left after overheads too. On the{" "}
        <Cite href="https://www.fmb.org.uk/resource/building-business-profitability-how-to-protect-your-profits-and-improve-financial-resilience.html">FMB’s Build Up podcast</Cite>, a
        builder said a firm making 10% net is doing really well. The business coach on the same episode called 10% to 15% okay and anything over 15% really good.
      </p>
      <p className={styles.p}>
        Our example uses 10% net profit, the bottom of that range, so treat it as a floor. Profit is what pays for the month with no work, the client who
        doesn’t settle and the next van. If you want to start from the income you need, use the{" "}
        <In href="/tools/revenue-profit-calculator">turnover and profit calculator</In>.
      </p>

      <h2 id="worked-example" className={styles.h2}>
        The worked example, start to finish
      </h2>
      <p className={styles.lead}>
        The full price for the garage conversion is £23,551 before VAT, or £28,261 with VAT at 20%. Direct costs make up about 71% of that, contingency and overheads 19%,
        and profit 10%.
      </p>
      <Figure
        src={img("how-to-price-building-work-example-uk.png")}
        height={941}
        alt="Worked example of pricing a garage conversion before VAT: labour £6,028, materials £6,372, subcontractors £2,050, site running costs £2,372, contingency £841, overheads £3,533 and profit £2,355, giving a price of £23,551."
        caption="Example figures, rounded to the nearest pound. Use your own rates."
      />
      <p className={styles.p}>Now here’s the same job priced the quick way: wages, materials, subbies, skips and “15% on top”.</p>
      <DataTable
        head={["", "The quick way", "The full way"]}
        rows={[
          ["Labour and supervision", "25 days at £200 = £5,000", "25 days at £274 = £6,850"],
          ["Materials", "£5,900", "£6,372 with waste"],
          ["Subcontractors", "£2,050", "£2,050"],
          ["Skips, fees, protection, parking", "£1,550", "£1,550"],
          ["Added on top", "15% = £2,175", "Contingency, overheads and 10% profit"],
          ["Price before VAT", "£16,675", "£23,551"],
        ]}
      />
      <p className={styles.p}>
        The quick price looks like it makes £2,175. It doesn’t. The job really costs £16,822 before overheads, so it’s already £147 down. Take off the £3,364 it should have put
        towards overheads and you’ve <strong>lost £3,511</strong>, even if nothing goes wrong. You’d win plenty of work at that price, too. That’s how a firm ends up busy and broke.
      </p>
      <Callout title="If your price comes out much higher than you’d normally charge,">
        don’t cut it yet. Check the days first, then the overheads. If both are right, your old prices were the problem.
      </Callout>

      <h2 id="square-metre" className={styles.h2}>
        Should you price building work per square metre?
      </h2>
      <p className={styles.lead}>
        Use it as a check, not as a price. Published rates for the same kind of extension can differ by £1,000 or more per square metre, depending on region and finish. Build your price from the
        bottom up, divide by the floor area, and ask why if it looks far off your last few jobs.
      </p>
      <p className={styles.p}>
        Small jobs break the rule fastest. A 12m² extension needs the same skip deliveries, the same building control visits and nearly as many steels as a 20m² one, spread over
        fewer metres. The best benchmark is your own: after each job, write down the final cost per square metre. Ten finished jobs will tell you more than any
        published table.
      </p>
      <p className={styles.p}>
        For a first conversation with a client, a range is fine. Our <In href="/tools/renovation-cost-calculator">renovation cost calculator</In> gives a ballpark, as long as you
        call it one.
      </p>

      <h2 id="too-expensive" className={styles.h2}>
        What to do when the client says it’s too expensive
      </h2>
      <p className={styles.lead}>
        Change the work, not the margin. At a 10% profit margin, taking 5% off a £23,551 price costs you £1,178, which is exactly half your profit. You’d do the same job, with the
        same risk, for half the money.
      </p>
      <p className={styles.p}>
        Ask what they were hoping to spend, then offer a smaller version. Cheaper flooring, client does the decorating, built-in storage left for later. Each one has a price,
        so they’re choosing what to give up and you’re not paying for it.
      </p>
      <p className={styles.p}>
        It also helps to show your working. A quote broken into clear sections is easier to defend than one big number, and it makes a cheaper quote easier to compare. If theirs
        doesn’t mention building control or waste, your client can see why it’s lower. Our guide to{" "}
        <In href="/blog/how-to-quote-a-kitchen-extension">quoting a kitchen extension</In> shows how to lay it out, and the{" "}
        <In href="/tools/builders-quote-template">builder’s quote template</In> gives you a starting point.
      </p>

      <h2 id="check-after" className={styles.h2}>
        Check your price against what the job really cost
      </h2>
      <p className={styles.lead}>
        After every job, compare the days, materials and running costs you priced with what you used. It takes about half an hour. Three or four jobs in, you’ll know which
        tasks you always underestimate, and your next quote gets better without any new software.
      </p>
      <p className={styles.p}>
        Look at days before money. If second fix always takes seven days and you always price five, that’s one number to change, and it improves every quote from now on. Then
        look for costs that weren’t in the quote at all, and add them to your standard list.
      </p>
      <p className={styles.p}>
        In Builder OS you price in a spreadsheet-style grid from your own <In href="/features/quoting-software">saved rates</In>, and your margin updates as you type, so you see it before
        the client sees the price. It’s free for three quotes a month. Job costs against the quote come with projects, on Essentials (two at a time) and Pro.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "Work out your true day cost once a year for each person.",
          "List site running costs on every quote, even small ones.",
          "Divide by one minus your margin. Don’t just add a percentage.",
          "Cut the scope before you cut the price.",
          "Compare your estimate with the real cost after each job.",
        ]}
      />

      <ProfitCheckCard from={`blog/${article.slug}`} />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        Pricing building work isn’t about finding the right percentage. It’s about knowing three numbers of your own: what a day of labour really costs, what the business costs to run,
        and what you need to keep. Most underpriced quotes get at least one of them wrong, and it’s usually the first.
      </p>
      <p className={styles.p}>
        Try it on the last job you finished. Put your real figures through the seven steps and compare the answer with what you charged. If there’s a gap, you’ve found next year’s
        pay rise. Then, once your price is right, protect it: agree{" "}
        <In href="/blog/stage-payments-for-building-work">stage payments</In> that keep you in funds, and get every extra signed before you do it.
      </p>

      <ArticleCta title="See your margin before you send the quote" body="Free plan, no card. Import your rates from Excel and price your next job line by line." />

      <FaqList faqs={article.faqs} />
      <References items={article.references} />
      <AuthorBio author={article.author} />
    </>
  );
}

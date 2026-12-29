import Link from "next/link";
import type { GuideId } from "@/lib/content/guides";

type Content = { intro: string; Body: () => React.ReactNode; faqs: { q: string; a: string }[]; disclaimer: string };

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j === 0 ? "font-medium text-ink" : undefined}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Say({ children }: { children: React.ReactNode }) {
  return <blockquote className="mt-4 rounded-r-xl border-l-[3px] border-brand bg-brand-tint px-5 py-3.5 text-[17px] leading-[1.55] text-ink">{children}</blockquote>;
}

function Pricing() {
  return (
    <>
      <div>
        <h2>The sum behind a price that makes money</h2>
        <p>Start with what the job costs you. Add something for surprises, add your share of overheads, then divide to get your profit.</p>
        <Say>(direct costs + contingency + overheads) ÷ (1 − profit)</Say>
        <p>
          On a garage conversion with £16,822 of direct costs, 5% contingency and 20% overheads, that comes to £21,196. Divide by 0.9 for 10% profit and the price is{" "}
          <strong>£23,551 before VAT</strong>. The quick way, wages and materials with 15% on top, gives £16,675. That doesn&apos;t even cover the job. The whole sum is in{" "}
          <Link href="/blog/how-to-price-building-work">how to price building work</Link>.
        </p>
      </div>
      <div>
        <h2>Work out your overheads first</h2>
        <p>
          Overheads are what you&apos;d still pay next month with no jobs on: vans, insurance, the yard, your accountant, and the days you spend quoting. Add up a year of them and
          divide by a year of job costs. £60,000 of overheads on £300,000 of job costs is <strong>20%</strong>.
        </p>
        <p>If work halves and your overheads don&apos;t, that 20% becomes 40%. So base it on work you&apos;re confident of getting.</p>
      </div>
      <div>
        <h2>Then keep the money apart</h2>
        <p>When everything sits in one account, it all looks like yours. Use three:</p>
        <Table
          head={["Account", "What goes in", "From a £12,000 payment"]}
          rows={[
            ["VAT and tax", "All of the VAT, plus tax on your pay and profit", "£2,500"],
            ["Profit", "Your profit, less the tax on it", "£800"],
            ["Everyday", "Job costs, overheads and your own pay", "£8,700"],
          ]}
        />
        <p className="mt-4">
          That&apos;s for a sole trader on a £10,000 plus VAT job with 10% profit and 15% for their own time, putting away 20% for tax. Move the money{" "}
          <strong>the day it lands</strong>: VAT first, then tax, then profit. Live on what&apos;s left. If the everyday account runs short, your prices or overheads need fixing,
          and you&apos;ve found out early.
        </p>
        <h3>How much should you put away for tax?</h3>
        <p>
          As a starting point, a sole trader could put away 20% of their pay and profit if the business makes about £30,000 a year, 25% at £50,000 and 30% at £70,000. That&apos;s a
          little more than the tax itself, because the first big bill often comes with a payment towards next year&apos;s.
        </p>
      </div>
      <div>
        <h2>What&apos;s in the workbook</h2>
        <Table
          head={["Sheet", "What it tells you"]}
          rows={[
            ["Overheads", "The percentage to add to every job"],
            ["Labour", "What each person costs you for a day on site"],
            ["Job price", "A price with everything in it, and what a discount would do to your profit"],
            ["Pots", "How to split any payment you receive"],
            ["Job review", "What a finished job really made, and where it went over"],
          ]}
        />
      </div>
    </>
  );
}

function GetPaid() {
  return (
    <>
      <div>
        <h2>Same job, same profit, very different bank balance</h2>
        <p>We worked out a £60,000 extension three ways. Every version makes £6,000. What changes is how much of your own money is tied up on the way.</p>
        <Table
          head={["How you're paid", "The most you're ever down"]}
          rows={[
            ["Seven stages, from deposit to snags", "£14,000"],
            ["Four equal payments", "£23,000"],
            ["10%, then 40%, then half at the end", "£32,000"],
          ]}
        />
        <p className="mt-4">
          That&apos;s the case for stages. They also limit the damage: if a client stops paying, you lose roughly one stage and not half the job. There&apos;s more in our article
          on <Link href="/blog/stage-payments-for-building-work">stage payments</Link>.
        </p>
      </div>
      <div>
        <h2>Five rules for getting paid</h2>
        <ol>
          <li>
            <strong>Agree the stages before you start.</strong> Put them in the quote.
          </li>
          <li>
            <strong>Name things people can see.</strong> “Roof on, windows in” works. “Halfway through” doesn&apos;t.
          </li>
          <li>
            <strong>Bill the same day.</strong> Send photos with it.
          </li>
          <li>
            <strong>No yes, no extra.</strong> Price it, get it agreed in writing, then do it.
          </li>
          <li>
            <strong>Chase on day one.</strong> It&apos;s a friendly nudge then. A month later, it&apos;s a row.
          </li>
        </ol>
      </div>
      <div>
        <h2>What to send when a bill is late</h2>
        <Table
          head={["When", "What to do"]}
          rows={[
            ["1 day late", "Send a short, friendly nudge with the bill attached"],
            ["3 days late", "Ring, and ask “What day will it be paid?”"],
            ["7 days late", "Give written notice that you'll pause in 7 days, if your contract allows it"],
            ["14 days late", "Pause the work, leave it safe, and confirm it in writing"],
            ["28 days late", "Send a formal letter, the last step before a claim"],
          ]}
        />
        <h3>The first message</h3>
        <Say>
          “Hi Sam, quick one: the £9,000 for the foundations was due yesterday and I can&apos;t see it yet. Has it gone through? I&apos;ve attached the bill again in case it got
          lost. Thanks, Dave”
        </Say>
        <p className="mt-4">The pack has the rest, including what to say on the phone and when a client gives you a reason.</p>
      </div>
      <div>
        <h2>What&apos;s in the pack</h2>
        <ul>
          <li>A payment plan to fill in and sign, with example stages for bathrooms, kitchens, lofts and extensions</li>
          <li>A one-page form for extras, with the new total and finish date on it</li>
          <li>Six messages, from sending the bill to pausing the work</li>
          <li>Your options if they still won&apos;t pay, in order</li>
          <li>A checklist to stick inside the van door</li>
        </ul>
      </div>
    </>
  );
}

function FirstCall() {
  return (
    <>
      <div>
        <h2>What a bad lead really costs</h2>
        <p>
          Say you price six jobs a month, spend four hours on each with the visit, and win one in three. That&apos;s <strong>192 hours a year</strong> on quotes you didn&apos;t
          win. Drop just two bad fits a month and you get about 96 of those hours back. You can put your own numbers into the{" "}
          <Link href="/tools/profit-leak-check?from=guides/first-call-guide">profit leak check</Link>.
        </p>
      </div>
      <div>
        <h2>Ten questions to ask on the first call</h2>
        <Table
          head={["Ask this", "Because"]}
          rows={[
            ["What are you hoping to do?", "It gets them talking. Listen for what matters most to them"],
            ["What's prompted it now?", "It tells you how serious they are, and how soon"],
            ["Have you got drawings, or permission?", "Without them, they may not be ready for a price"],
            ["Will you be living there while we work?", "It changes how long the job takes"],
            ["What would make you say it went really well?", "Their answer is what your quote should talk about"],
            ["Will anyone else be deciding with you?", "If so, you want them both there when you visit"],
            ["When would you like it finished, and why?", "A wedding is a real deadline. “As soon as possible” isn't"],
            ["Are you getting other quotes?", "Two or three is sensible. Six means it's all about price"],
            ["Have you got a figure in mind?", "If it's miles from yours, a visit won't close the gap"],
            ["How did you hear about us?", "You'll know what's bringing in work"],
          ]}
        />
      </div>
      <div>
        <h2>How to bring up money</h2>
        <p>Ask on every call. Most people won&apos;t mention it, and they&apos;ll be glad you did.</p>
        <Say>“Have you got a figure in mind that you don&apos;t want to go over?”</Say>
        <p className="mt-4">If they don&apos;t know, give them a range from your last few finished jobs, then listen:</p>
        <Say>“That&apos;s fine, most people aren&apos;t sure. Jobs like yours usually come out between X and Y. How does that sound?”</Say>
        <p className="mt-4">“That&apos;s about what we thought” means book the visit. “We were hoping for half that” means you&apos;ve just saved a day.</p>
      </div>
      <div>
        <h2>Is this client a good fit?</h2>
        <Table
          head={["Sign", "What to do"]}
          rows={[
            ["They own it, have a budget near your range, and like your start date", "Book the visit"],
            ["No drawings yet, or their partner isn't sure", "Ask more before you go"],
            ["They won't talk about money, or want cash and no paperwork", "Think hard, or say no"],
          ]}
        />
        <p className="mt-4">The guide has the full list, a score out of 12, and polite ways to turn down a job without losing the next one.</p>
      </div>
    </>
  );
}

export const GUIDE_CONTENT: Record<GuideId, Content> = {
  "pricing-guide": {
    intro: "How to work out a price that covers everything, and how to stop the profit getting spent once it's in the bank. With a workbook that does the sums.",
    Body: Pricing,
    faqs: [
      {
        q: "How much should I add to a job for overheads and profit?",
        a: "Work out your own overhead rate: a year of overheads divided by a year of job costs. Many quotes then aim for at least 10% profit on top. To keep 10% of the price, divide your full cost by 0.9, which is the same as adding 11.1%.",
      },
      {
        q: "Should I keep VAT and tax in a separate bank account?",
        a: "It's a good habit. The money isn't yours, and in a separate account you won't spend it by accident. Move the VAT and a share for tax on the day a client pays you, so the bill is already covered when it's due.",
      },
      {
        q: "How much should a self-employed builder put away for tax?",
        a: "It depends on what the business makes. For 2026 to 2027 in England, 20% of your pay and profit is a sensible start at around £30,000 a year, 25% at £50,000 and 30% at £70,000. Your accountant can give you a closer figure.",
      },
      { q: "Does the workbook work in Google Sheets?", a: "Yes. Upload the Excel file to Google Drive and open it with Google Sheets. It has no macros, only normal formulas." },
    ],
    disclaimer:
      "Examples are worked sums, not averages. Tax figures are for 2026 to 2027 and were checked on GOV.UK on 28 December 2026. Scotland has different Income Tax rates. This is general information, not financial or tax advice.",
  },
  "get-paid-pack": {
    intro: "Doing good work isn't enough to get paid on time. Agree when, write it down, and ask. This pack gives you the forms and the words for all three.",
    Body: GetPaid,
    faqs: [
      {
        q: "What should a builder's payment plan include?",
        a: "A name for each stage, what will be finished, the share of the price, the amount with VAT and how many days they have to pay. Say what happens if a payment is late, and have both sides sign it. The pack has one ready to fill in.",
      },
      {
        q: "Can I stop work if a homeowner doesn't pay?",
        a: "Usually only if your contract says so. The Construction Act's right to stop work doesn't cover people having work done on their own home, so write it into your agreement. With business clients you usually have the right after at least 7 days' written notice.",
      },
      {
        q: "Can I charge interest on a late payment?",
        a: "If your client is a business, yes: 8% a year over the Bank of England rate, plus £40, £70 or £100 for each bill, depending on its size. That law doesn't cover homeowners. With them, you can charge what your contract says, if it's fair. If you take the bill to court, you can also ask the court to add interest.",
      },
      {
        q: "How much deposit should I ask for?",
        a: "Around 10% is common on larger jobs. Ask for more when you need to order something made to measure, and make that its own stage so the client can see what it's for.",
      },
    ],
    disclaimer: "General information for England and Wales, not legal advice. Have your standard terms checked by a solicitor.",
  },
  "first-call-guide": {
    intro: "A visit and a quote can take the best part of a day. Ten good minutes on the phone tell you which ones deserve it.",
    Body: FirstCall,
    faqs: [
      {
        q: "What should a builder ask a new customer?",
        a: "Ask what they want done and why now, whether they own the place, who else is deciding, when they need it finished, and whether they have a budget in mind. Then ask about drawings, permission and whether they'll be living there. It takes about ten minutes.",
      },
      {
        q: "Should I give a rough price over the phone?",
        a: "Give a range, not a price. “Jobs like yours usually come out between X and Y” tells you both whether it's worth carrying on, and doesn't tie you to a figure before you've seen the job.",
      },
      {
        q: "Should builders charge for quotes?",
        a: "Most first visits are free. If someone wants a detailed price with drawings, measurements and options, it's fair to charge for that work and take it off the bill if they go ahead. Tell them before you visit.",
      },
      {
        q: "How do I turn down a job politely?",
        a: "Do it quickly, give one honest reason, and point them to someone better suited if you can. For example: “That's a bit small for us, and you'd pay more than you need to. A good handyman would be a better fit.”",
      },
    ],
    disclaimer: "Names and jobs are made up, and the 192 hours is a worked example, not an average.",
  },
};

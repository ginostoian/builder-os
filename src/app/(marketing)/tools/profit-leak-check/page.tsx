import type { Metadata } from "next";
import Link from "next/link";
import { ProfitLeakCheck } from "@/components/tools/profit-leak-check";
import { ToolPage, type Faq } from "@/components/tools/tool-page";
import { toolBySlug, toolPath } from "@/lib/content/tools";
import { pageMetadata } from "@/lib/seo";

const tool = toolBySlug("profit-leak-check")!;

export const metadata: Metadata = pageMetadata({ title: tool.title, description: tool.description, path: toolPath(tool.slug), ownImage: true });

const faqs: Faq[] = [
  {
    q: "Why is my building business busy but not making money?",
    a: "It's usually a few small things on every job, not one big mistake: extras that never get billed, going back for free, prices that don't cover your overheads, and bills that never get paid. Each one looks too small to worry about. Multiply it by a year of jobs and it can be most of your profit.",
  },
  {
    q: "How does the profit leak check work?",
    a: "It multiplies your own figures. Unbilled extras are your jobs × extras per job × what each is worth. Return visits are your jobs × free days × what a day costs you. It adds what you wrote off, then checks separately whether your markup covers your overheads and profit goal.",
  },
  {
    q: "What if I don't know some of the answers?",
    a: "Leave them blank. We don't fill gaps with averages, so anything you leave out just isn't counted, and the result tells you what's missing. A rough figure is better than none, and you can change it any time.",
  },
  {
    q: "How much profit should a building firm make?",
    a: "It depends on the work, but we'd aim for at least 10% of the price after overheads and a proper wage for you. On the Federation of Master Builders' podcast, a builder said a firm making 10% is doing really well, and a business coach called anything over 15% really good.",
  },
  {
    q: "Do you keep my figures?",
    a: "Not unless you ask for the report by email. The check runs in your browser. If you ask for the report, we save your answers so your private link can show them, and delete them after a year.",
  },
];

export default function ProfitLeakCheckPage() {
  return (
    <ToolPage
      tool={tool}
      heading="Profit leak check: where is your building firm losing money?"
      intro={
        <p>
          Busy all year and not much to show for it? Answer a few questions about your own jobs. In about three minutes you&apos;ll see what&apos;s getting out, and which hole to
          plug first.
        </p>
      }
      calculator={<ProfitLeakCheck />}
      cta={{
        title: "Plug the leaks for good.",
        body: "Builder OS gets extras signed before you start them, bills each stage when it's finished, and shows what each job really made.",
        points: [
          "Extras priced and signed on the client's phone",
          "Stage bills, with polite reminders when they're late",
          "What each job is costing, next to what you quoted",
          "Free for 3 quotes a month, with no card",
        ],
      }}
      faqs={faqs}
      disclaimer="This is an estimate from the figures you type in, not financial advice. Real jobs vary, so check your own accounts before making big changes."
    >
      <div>
        <h2>The four places builders lose money</h2>
        <h3>1. Extras nobody billed</h3>
        <p>
          “While you&apos;re here, could you just…” Two extras a job at £250 each, over 12 jobs, is <strong>£6,000 a year</strong>. You don&apos;t have to say no. Say “Yes,
          I&apos;ll send you a price tonight”, and start once they&apos;ve agreed. Our <Link href="/blog/variation-order-template-uk">variation order guide</Link> has a form you
          can use.
        </p>
        <h3>2. Going back for free</h3>
        <p>
          A day going back costs you the wages, the fuel, and the job you should have been on. Someone on £200 a day really costs about <strong>£274 for each day on site</strong>,
          once you count holidays, National Insurance and pension. Check yours with the <Link href={toolPath("day-rate-calculator")}>day rate calculator</Link>.
        </p>
        <h3>3. Prices that don&apos;t cover your overheads</h3>
        <p>
          Adding 20% to your costs doesn&apos;t leave you 20%. It leaves 16.7% of the price, and your van, insurance and rent still have to come out of that. The{" "}
          <Link href="/guides/pricing-guide">pricing guide</Link> shows how to work out the number you need.
        </p>
        <h3>4. Bills that get paid late, or never</h3>
        <p>
          In a survey by the Federation of Master Builders and the Chartered Institute of Building, only{" "}
          <a href="https://www.fmb.org.uk/resource/construction-smes-face-mounting-cost-pressures-and-insolvencies-despite-continuous-growth-report-warns.html">
            57% of firms said their bills were paid on the terms they&apos;d agreed
          </a>
          . Billing in stages means nobody can ever owe you for a whole job. The <Link href="/guides/get-paid-pack">get paid pack</Link> has a plan to fill in.
        </p>
      </div>
      <div>
        <h2>What we don&apos;t add to your total</h2>
        <p>
          <strong>Time spent on quotes you didn&apos;t win</strong> and <strong>money that&apos;s late but still coming</strong> are both real problems, but they aren&apos;t cash
          you&apos;ve lost. We show them next to the total, so it stays honest.
        </p>
        <p>We also keep the pricing check apart. If your prices are too low, that&apos;s money you never asked for, not money that got away.</p>
      </div>
      <div>
        <h2>What to do with your result</h2>
        <ol>
          <li>
            <strong>Pick the biggest one.</strong> Leave the rest for now.
          </li>
          <li>
            <strong>Change one habit</strong> on your next job, like getting every extra agreed by text.
          </li>
          <li>
            <strong>Do the check again in three months</strong> with new figures.
          </li>
        </ol>
      </div>
    </ToolPage>
  );
}

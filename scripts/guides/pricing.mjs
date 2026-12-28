/** "Price It Right": pricing, overheads, profit and keeping the money apart. Figures match the pricing article and the workbook. */
import { BRAND, back, card, cover, head, page, say, steps, table, toc, ul } from "./kit.mjs";

const T = "Price It Right";
let n = 1;
const p = (body, o) => page(T, ++n, body, o);

const seg = (w, c, t, s, light) =>
  `<div style="width:${w}%;background:${c};color:${light ? "#fff" : "#111110"};padding:2.6mm 1.9mm;font-size:8.2pt;line-height:1.3;border-radius:1.8mm;overflow:hidden"><b style="font-weight:600;display:block;font-size:8.8pt;color:inherit">${t}</b>${s}</div>`;

const markupBars = [
  [10, 11.1],
  [15, 17.6],
  [20, 25],
  [25, 33.3],
  [30, 42.9],
]
  .map(
    ([m, k]) =>
      `<div style="display:grid;grid-template-columns:34mm 1fr 30mm;gap:4mm;align-items:center"><span style="font-weight:600;color:var(--ink)">To keep ${m}%</span><div style="background:var(--surface);border-radius:1.6mm"><div class="bar" style="width:${(k / 45) * 100}%;background:${m === 20 ? BRAND : "#111110"}"></div></div><span class="r" style="font-weight:600;color:var(--ink)">add ${k}%</span></div>`,
  )
  .join("");

const pot = (name, amount, text, dark, o) =>
  `<div class="card" style="${dark ? "background:#111110;color:#c9c8c2" : o ? `background:${BRAND};color:#fff` : ""};display:flex;flex-direction:column;gap:2mm"><h3 style="${dark || o ? "color:#fff" : ""};margin:0">${name}</h3><div class="big" style="font-size:23pt;${dark || o ? "color:#fff" : ""}">${amount}</div><p style="font-size:9.6pt;line-height:1.42">${text}</p></div>`;

export const pricing = {
  file: "builder-os-price-it-right.pdf",
  title: "Price It Right: a builder's guide to pricing, overheads and keeping your profit",
  preview: { dir: "pricing-guide", pages: [1, 3, 8, 11, 12] },
  pages: [
    cover({
      kind: "FREE GUIDE FOR UK BUILDERS",
      title: "Price<br>It Right",
      sub: "What to charge, what to put away, and how to make sure some of it is still there at the end of the year.",
      rows: [
        [50, { c: "", w: 62 }, 46, 70],
        [60, { c: "o", w: 58, t: "Your profit" }, 74, 60],
        [44, { c: "w", w: 66, t: "Your overheads" }, { c: "w", w: 58, t: "Your time" }, 60],
        [70, { c: "w", w: 88, t: "Materials, labour, subbies" }, 76],
      ],
    }),
    p(`${head("START HERE", "What's inside", "Busy isn't the same as making money. This guide shows you how to work out a price that covers everything, then how to stop the profit getting spent.")}
      ${toc([
        ["1", "Where the money goes", "One real-sized job, taken apart", "3"],
        ["2", "What a day really costs you", "Why a £200 day costs £274", "4"],
        ["3", "Overheads", "The number most quotes are missing", "5"],
        ["4", "Profit, markup and margin", "Why adding 20% doesn't leave 20%", "7"],
        ["5", "Money that isn't yours", "VAT, tax, and when each one is due", "10"],
        ["6", "The pots", "Three accounts that keep your profit safe", "11"],
        ["7", "The monthly money hour", "Five numbers to look at, and a checklist", "14"],
      ])}
      ${card("soft", "Use it with the workbook", `<p>The pricing workbook came with this guide. It has six sheets: Start here, Overheads, Labour, Job price, Pots and Job review. Look for <span class="pill">WORKBOOK</span> to see which one to open.</p>`)}
      <p class="small">All prices are before VAT unless we say so. The examples use made-up jobs with real sums, so put your own figures in.</p>`),
    p(`${head("1 · WHERE THE MONEY GOES", "One job, taken apart", "A garage turned into a home office. About four weeks' work, priced at £23,551 before VAT.")}
      <div style="display:flex;gap:1mm;height:26mm">${seg(25.6, "#111110", "£6,028", "Labour", 1)}${seg(27.1, "#3e3d39", "£6,372", "Materials", 1)}${seg(8.7, "#6f6e69", "£2,050", "Subbies", 1)}${seg(10.1, "#c9c8c2", "£2,372", "Site costs")}${seg(18.5, "#f3c3ab", "£4,374", "Contingency and overheads")}${seg(10, BRAND, "£2,355", "Profit", 1)}</div>
      <p>The first four are the <strong>direct costs</strong>: money you only spend because of this job. They come to £16,822. Then there's the part that's easy to miss.</p>
      <div class="two">${card("line", "The quick way", `<p>Wages, materials, subbies and skips, with 15% on top.</p><div class="big" style="margin:3mm 0">£16,675</div><p>It looks like £2,175 of profit. But the job really costs £16,822 before overheads. <strong>You'd be £147 down before paying for the van.</strong></p>`)}
      ${card("soft", "The full way", `<p>True labour cost, waste, site costs, contingency, overheads and profit.</p><div class="big" style="margin:3mm 0">£23,551</div><p>Everything's paid for, and there's <strong>£2,355 left that's actually profit</strong>.</p>`)}</div>
      <div class="dark"><h3>The sum behind every good price</h3><p style="font-size:14pt;line-height:1.4;color:#fff;margin:2.5mm 0">(direct costs + contingency + overheads) ÷ (1 − profit)</p><p>For 10% profit, divide by 0.9. For 15%, divide by 0.85. For 20%, divide by 0.8.</p></div>
      <p><span class="pill">WORKBOOK</span>&ensp;The <strong>Job price</strong> sheet has this exact job filled in. Type over it with yours.</p>`),
    p(`${head("2 · YOUR TIME", "What a day really costs you", "You pay someone £200 a day. They cost you £274 for every day they're on site.")}
      ${table(
        ["What you pay in a year", "How it's worked out", "Cost"],
        [
          ["Wages", "260 paid days × £200", "£52,000"],
          ["Employer National Insurance", "15% of pay above £5,000", "£7,050"],
          ["Pension", "3% of pay between £6,240 and £50,270", "£1,321"],
          ["Total for the year", "", "£60,371"],
        ],
        { right: [2], sum: true },
      )}
      <div class="two">${card("", "But they're not on site for 260 days", `<p>Take off 28 days of paid holiday, and 12 for sickness, training and gaps between jobs.</p><div class="big" style="margin-top:3mm">220 days</div>`)}
      ${card("soft", "So each day on site costs", `<p>£60,371 divided by 220 days. Price them at £200 and you lose £74 every single day.</p><div class="big" style="margin-top:3mm">£274</div>`)}</div>
      <h2>Count yourself in</h2>
      ${ul("dot", [
        "<strong>On the tools?</strong> Price your time at what it would cost to pay someone else to do it.",
        "<strong>Running the job?</strong> Put it in as supervision. Our garage job has three days of it.",
        "<strong>Quoting, ordering, chasing?</strong> That's an overhead. It goes in the next chapter.",
      ])}
      <p><span class="pill">WORKBOOK</span>&ensp;The <strong>Labour</strong> sheet works this out for up to eight people.</p>
      <p class="small" style="margin-top:auto">2026 to 2027 rates. Many small firms can claim Employment Allowance, which can cut the National Insurance bill, so ask your accountant what you really pay. The 12 days is our example. Check your own diary.</p>`),
    p(
      `${head("3 · OVERHEADS", "The number most quotes are missing", "Overheads are what you'd still pay next month if you had no jobs on.")}
      <p>Get out three months of bank statements. Go down the list and write in what you spend <strong>in a year</strong>. If you pay it monthly, times it by 12.</p>
      <div class="two" style="gap:3mm 9mm">${["Vans: lease, tax, insurance, MOT, repairs", "Fuel you don't charge to a job", "Insurance: liability, tools, anything else", "Yard, storage or office rent", "Phones and internet", "Software and subscriptions", "Accountant and bookkeeping", "Tools and replacements", "Marketing, website, sign writing", "Workwear and safety kit", "Training, cards and memberships", "Bank and card charges, loan interest", "Office wages, or your partner's time", "Your own pay for time not on jobs"].map((x) => `<div style="display:flex;gap:3mm;align-items:flex-end;justify-content:space-between;border-bottom:.3mm solid #c4c3bc;padding:0 0 1.6mm;min-height:10.5mm"><span style="font-size:9.8pt;line-height:1.3;color:var(--ink)">${x}</span><span style="width:23mm;flex:none;color:var(--subtle)">£</span></div>`).join("")}</div>
      <div class="dark" style="display:flex;justify-content:space-between;align-items:center"><div><h3>My overheads for the year</h3><p>Add up every line above</p></div><div style="width:56mm;height:14mm;border-radius:2.4mm;background:#fff;color:#111110;padding:0 4mm;display:flex;align-items:center;font-size:15pt;font-weight:600">£</div></div>
      ${card("amber", "The one people leave out", "<p>If you spend two days a week quoting, ordering and doing paperwork, that time has to be paid for by somebody. If it isn't in your overheads, you're doing it for free.</p>")}
      <p><span class="pill">WORKBOOK</span>&ensp;The <strong>Overheads</strong> sheet adds it up and turns it into a percentage for you.</p>`,
      { form: true },
    ),
    p(`${head("3 · OVERHEADS", "Turn it into a percentage", "Now spread your overheads across a year of jobs, so every quote pays its share.")}
      <div class="dark"><p style="font-size:14pt;line-height:1.4;color:#fff">yearly overheads ÷ yearly direct job costs = your overhead rate</p><p style="margin-top:2.5mm">£60,000 of overheads ÷ £300,000 of job costs = <strong>20%</strong>. So every £100 of cost needs another £20 to keep the business open.</p></div>
      <h2>Why a quiet year hurts twice</h2>
      <p>Your overheads don't shrink when work does. Here's the same £60,000 spread over three different years.</p>
      <div class="three">${[
        ["Busy year", "£300,000", "20%", ""],
        ["Quieter year", "£200,000", "30%", ""],
        ["Half the work", "£150,000", "40%", "soft"],
      ]
        .map(([a, b, c, k]) => card(k, a, `<p>${b} of job costs</p><div class="big" style="margin-top:4mm">${c}</div>`))
        .join("")}</div>
      <p>If you price at 20% and end up having the third year, half your overheads never get paid for. So base your rate on the work you're <strong>confident</strong> of getting, not the work you're hoping for.</p>
      <h2>Two ways to put it in a quote</h2>
      <div class="two">${card("line", "Show it", "<p>A line called “Overheads and profit”. Clear, and common on bigger jobs. Some clients will try to bargain it down.</p>")}${card("line", "Spread it", "<p>Add it to each item's price before the client sees it. Nothing to argue with. Most smaller jobs are priced this way.</p>")}</div>
      ${card("green", "Do this once a year", "<p>When your accounts come back, work out your rate again and use the new one on every quote. If something big changes, like a second van or a yard, don't wait.</p>")}`),
    p(`${head("4 · PROFIT", "Adding 20% doesn't leave 20%", "Markup is what you add to your cost. Margin is what you keep from your price. They're never the same number.")}
      <div class="two">${card("line", "Add 20% to a £10,000 cost", `<p>You charge £12,000. The £2,000 you keep is only</p><div class="big" style="margin-top:3mm">16.7%</div><p style="margin-top:2mm">of the price.</p>`)}${card("soft", "Divide £10,000 by 0.8", `<p>You charge £12,500. The £2,500 you keep really is</p><div class="big" style="margin-top:3mm">20%</div><p style="margin-top:2mm">of the price.</p>`)}</div>
      <h2>What to add to your costs</h2>
      <div style="display:flex;flex-direction:column;gap:3mm">${markupBars}</div>
      <h2>How much profit is enough?</h2>
      <p>On the Federation of Master Builders' own podcast, a builder said a firm making 10% after overheads is doing really well. A business coach on the same episode called 10% to 15% okay, and anything over 15% really good.</p>
      <p>We'd treat <strong>10% after overheads as the least to aim for</strong>. That's after paying yourself a proper wage. Your wage is for the work you do. Profit is for the risk you take, the month with no jobs, and the next van.</p>`),
    p(`${head("4 · PROFIT", "What a discount really costs", "“Can you knock a bit off?” It's always your profit that gets knocked off, because nobody else is taking less.")}
      <p>Take a £10,000 job with 10% profit in it. You stand to make £1,000.</p>
      ${table(
        ["Discount", "New price", "Profit left", "Profit lost", "Jobs to make the same £1,000"],
        [
          ["None", "£10,000", "£1,000", "", "1"],
          ["3%", "£9,700", "£700", "30%", "1½ (nearly)"],
          ["5%", "£9,500", "£500", "Half", "2"],
          ["8%", "£9,200", "£200", "80%", "5"],
          ["10%", "£9,000", "£0", "All of it", "Never"],
        ],
        { right: [1, 2, 3, 4] },
      )}
      <h2>Take something out instead</h2>
      <p>If the price is too high for them, change the job and not your rate. They pay less, and you still earn your money on what's left.</p>
      ${say("SAY THIS", "“I can't do the same job for less, but I can look at what's in it. If you did the painting yourselves, that would bring it down by about £900. Shall I price it both ways?”")}
      ${say("OR THIS", "“That's the price for doing it properly. If you've had a cheaper one, I'm happy to go through it with you and see what's different.”")}
      ${card("amber", "Never give away the contingency", "<p>It's there for what you can't see behind the wall. If you hand it over as a discount on Monday, you'll be paying for the rotten joist yourself on Thursday.</p>")}`),
    p(
      `${head("4 · PROFIT", "Ten checks before you send it", "Two minutes with this list is cheaper than two days for free.")}
      <div class="card" style="padding:6mm 7mm">${ul("tick", [
        "<strong>Labour is at the true day cost</strong>, not the wage.",
        "<strong>My own time is in</strong>, on the tools and running the job.",
        "<strong>Materials are at this month's prices</strong>, with waste added.",
        "<strong>Subbies have priced this job in writing</strong>, and I know what they've left out.",
        "<strong>Skips, scaffold, parking, toilet, protection and final clean</strong> are all in.",
        "<strong>There's a day for snags</strong>, so going back is already paid for.",
        "<strong>Contingency is in</strong>, and it's bigger for an older house.",
        "<strong>Overheads are at my own rate</strong>, not a guess.",
        "<strong>Profit is worked out by dividing</strong>, not by adding a percentage.",
        "<strong>What's not included is written down</strong>, along with how long the price lasts.",
      ])}</div>
      <h2>Then ask yourself one more thing</h2>
      <p style="font-size:13pt;line-height:1.45;color:var(--ink)">If this job overran by a week, would I still be glad I took it?</p>
      <p>If the answer's no, the price is too low or the job's too risky. Both are good reasons to change the quote before you send it.</p>
      <div class="dark"><h3>If you win every quote, you're too cheap</h3><p style="margin-top:1.5mm">Losing a few on price is normal. Put your next three quotes up by 5% and see whether anything changes. If it doesn't, you've just given yourself a pay rise.</p></div>`,
      { form: true },
    ),
    p(`${head("5 · MONEY THAT ISN'T YOURS", "It's in your account, but it's not yours", "Some of every payment belongs to HMRC from the moment it lands. Know how much, and when they'll want it.")}
      ${table(
        ["What", "How much", "When it's due"],
        [
          ["VAT", "Usually 20% on top of your price. You must register once turnover passes £90,000 in any 12 months.", "Usually 1 month and 7 days after each VAT quarter ends"],
          [
            "Tax on your profit (sole trader)",
            "20% Income Tax plus 6% National Insurance on profit between £12,570 and £50,270. More above that.",
            "31 January, plus a payment towards next year's bill on 31 January and 31 July",
          ],
          ["Corporation Tax (limited company)", "19% on profits up to £50,000, rising to 25%.", "9 months and 1 day after your year ends"],
          ["CIS you've taken off subbies", "Usually 20% of their labour. 30% if HMRC can't verify them.", "The 22nd of each month"],
          ["PAYE for your team", "Their tax and National Insurance, plus yours.", "The 22nd of each month"],
        ],
        { widths: ["36mm", "72mm"] },
      )}
      ${card("red", "The January shock", "<p>The first time a sole trader's tax bill passes £1,000, HMRC usually asks for that bill <strong>plus half as much again towards next year's</strong> on the same day. So a £6,000 bill can become £9,000, with another £3,000 in July. Put money away from month one and it's just a payment.</p>")}
      <div class="two">${card("", "Has CIS been taken off you?", "<p>It counts towards your own tax bill. Keep every statement so you can claim it.</p>")}${card("", "Making Tax Digital", "<p>Sole traders with income over £50,000 have had to use it since April 2026. It's over £30,000 from April 2027, and over £20,000 from April 2028.</p>")}</div>
      <p class="small" style="margin-top:auto">Rates for the 2026 to 2027 tax year in England, Wales and Northern Ireland. Income Tax rates are different in Scotland. This is general information, not tax advice, so check yours with an accountant. PAYE and CIS dates are for paying online.</p>`),
    p(`${head("6 · THE POTS", "Split every payment the day it lands", "If it's all in one account, it all looks like yours. Three accounts fix that.")}
      <p>A client pays you <strong>£12,000</strong>, which is £10,000 plus VAT. Here's where it goes for a sole trader on this example job.</p>
      <div class="three">${pot("Everyday account", "£7,500", "Job costs of £6,000 and £1,500 towards overheads. Bills come out of here and nowhere else.")}${pot("VAT and tax pot", "£2,500", "All £2,000 of the VAT, and £500 for tax. You don't touch this one.", 1)}${pot("Profit pot", "£800", "Your £1,000 profit, less the tax on it. This is what the risk was for.", 0, 1)}</div>
      <div class="card line row" style="align-items:center"><div class="big" style="flex:none;font-size:23pt">£1,200</div><div><strong>goes to you, as pay.</strong> That's the £1,500 of your own time in the price, less tax. Move it to your personal account on the same day each week or month.</div></div>
      <h2>Do it in this order</h2>
      ${steps([
        ["VAT first", "It was never yours. Move the whole amount, even though you'll claim some back on materials. What's left over at the end of the quarter is a nice surprise."],
        ["Then tax", "See the next page for how much."],
        ["Then profit", "Before the bills, not after. If you wait to see what's left, there won't be anything."],
        ["Live on the rest", "If the everyday account runs short, your prices or your overheads need fixing. The pots have just shown you early."],
      ])}
      <p><span class="pill">WORKBOOK</span>&ensp;Type any payment into the <strong>Pots</strong> sheet and it splits it for you.</p>`),
    p(`${head("6 · THE POTS", "How much to put away", "Good starting points. Your accountant can give you a closer figure.")}
      <h2>The tax pot</h2>
      <p>Add up what's yours from a job: your own pay plus the profit. Put away this much of it.</p>
      ${table(
        ["Sole trader's profit in a year", "Income Tax and National Insurance", "As a share", "Put away"],
        [
          ["£30,000", "£4,532", "15%", "20%"],
          ["£50,000", "£9,732", "19%", "25%"],
          ["£70,000", "£18,089", "26%", "30%"],
        ],
        { right: [1, 2, 3] },
      )}
      <p>“Profit” here is what HMRC taxes: everything you earn less your business costs, including what you pay yourself. The extra covers a good year and that first January bill. <strong>In a limited company</strong>, put away 25% of the profit after wages, and keep some back for tax on your dividends.</p>
      <h2>The profit pot</h2>
      <p>Can't manage 10% today? Start with 1%. It's the habit that matters. Then go up a little every three months.</p>
      <div class="three" style="grid-template-columns:repeat(5,1fr);gap:2.4mm">${[
        ["Now", 1],
        ["3 months", 2],
        ["6 months", 4],
        ["9 months", 6],
        ["1 year", 8],
      ]
        .map(
          ([a, b]) =>
            `<div style="display:flex;flex-direction:column;justify-content:flex-end;height:40mm"><b style="font-weight:600;color:var(--ink);font-size:12.5pt;margin-bottom:1mm">${b}%</b><div style="background:${b === 8 ? BRAND : "#111110"};border-radius:1.4mm;height:${b * 3.3}mm"></div><span style="font:500 8pt/1.2 GeistMono;color:var(--subtle);margin-top:2mm">${a}</span></div>`,
        )
        .join("")}</div>
      <h2>What's the profit pot for?</h2>
      ${ul("dot", [
        "<strong>First, a cushion.</strong> Build up to three months of overheads, and leave it there for a quiet spell or a client who won't pay.",
        "<strong>Then share it.</strong> Every three months, take half as a bonus for you. Leave the other half for the next van, tools or training.",
        "<strong>Never for bills.</strong> If you have to dip in, write down why. The same reason twice is the thing to fix.",
      ])}`),
    p(
      `${head("6 · THE POTS", "Set it up this week", "It takes about an hour, and most of that is opening the accounts.")}
      ${steps(
        [
          [
            "Monday: open two more accounts",
            "One called “VAT and tax”, one called “Profit”. Lots of business banks let you add pots in the app for free. If yours doesn't, any other business account will do.",
          ],
          ["Tuesday: get rid of the cards", "Don't carry a card for either one. You want it to be a small nuisance to spend."],
          ["Wednesday: catch up", "Work out what you owe in VAT and tax today. Move what you can. If it isn't all there, don't panic, just move something every week until it is."],
          ["Thursday: pick your starting numbers", "All of the VAT. Your tax percentage from the last page. 1% for profit, or more if you can."],
          ["Friday: split your first payment", "Do it in the same five minutes that you see the money arrive."],
        ],
        true,
      )}
      ${card("soft", "My numbers", `<div class="three" style="margin-top:3mm">${["Tax pot", "Profit pot, now", "Profit pot, in a year"].map((x) => `<label class="field"><span>${x}</span><i style="display:flex;align-items:flex-end;justify-content:flex-end;font-style:normal;color:var(--subtle);padding-bottom:1mm">%</i></label>`).join("")}</div>`)}
      <div class="two">${card("line", "“There's nothing left to put away”", "<p>Then the job was priced without profit. Go back to page 3, and put your next quote up. You don't need to fix the old ones.</p>")}${card("line", "“I can't pay HMRC on time”", "<p>Tell them before the deadline. HMRC can often agree a payment plan, and it's much easier to sort out early.</p>")}</div>
      <p class="small" style="margin-top:auto">Taking profit first instead of last was made popular by Mike Michalowicz's book Profit First. It's worth a read if this chapter makes sense to you.</p>`,
      { form: true },
    ),
    p(
      `${head("7 · THE MONTHLY MONEY HOUR", "One hour, once a month", "Put it in the diary for the same morning every month. Make a tea. Do it before you look at your phone.")}
      <div class="card" style="padding:6mm 7mm">${ul("tick", [
        "<strong>Bill anything that's finished.</strong> Stages reached, extras agreed.",
        "<strong>Chase anything late.</strong> Oldest first.",
        "<strong>Check the VAT and tax pot</strong> against what you owe so far.",
        "<strong>Move the profit</strong> if you missed any.",
        "<strong>Review one finished job:</strong> what you quoted, and what it really cost.",
        "<strong>Look eight weeks ahead.</strong> What's coming in, and what's going out?",
      ])}</div>
      <h2>The five numbers to write down</h2>
      ${table(
        ["Every month", "Month 1", "Month 2", "Month 3"],
        [
          ["Money owed to me", "£", "£", "£"],
          ["Of that, how much is late", "£", "£", "£"],
          ["In the VAT and tax pot", "£", "£", "£"],
          ["In the profit pot", "£", "£", "£"],
          ["Profit on the last job, as a % of its price", "%", "%", "%"],
        ],
        { widths: ["76mm"] },
      )}
      ${card("green", "Watch which way they're going", "<p>You're not looking for perfect numbers. You want less owed to you, less of it late, and both pots getting bigger.</p>")}
      <p><span class="pill">WORKBOOK</span>&ensp;The <strong>Job review</strong> sheet shows what a finished job really made, and where it went over.</p>`,
      { form: true },
    ),
    back({
      title: "Now put it on every quote",
      body: "Builder OS builds your overheads and profit into each quote, sends it for the client to sign online, and bills each stage as you reach it.",
      points: [
        "Your own price list, with your own markup",
        "Extras priced and signed before the work starts",
        "See what each job really made, on Pro",
        "The Free plan covers 3 quotes a month, with no card needed",
      ],
      sources: `<p>Tax rates, thresholds and dates checked on GOV.UK on 28 December 2026: VAT registration, VAT returns, Income Tax rates, National Insurance for the self-employed, payments on account, Corporation Tax rates and payment, rates for employers 2026 to 2027, holiday entitlement, workplace pensions, paying CIS deductions, and Making Tax Digital for Income Tax. Profit levels: FMB Build Up podcast. The £23,551 garage conversion, the £274 day and all other jobs are worked examples, not averages. This guide is general information and isn't financial, tax or legal advice. © 2026 Builder OS.</p>`,
    }),
  ],
};

import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { ContactForm } from "@/components/marketing/contact-form";
import { Container, H1, H2 } from "@/components/marketing/pieces";
import { FOUNDER } from "@/lib/content/founder";
import { LEGAL } from "@/lib/content/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ title: "About & contact", description: "Builder OS is made by the co-owner of a UK renovation company. Ask about pricing, moving your data across, or whether it suits your firm.", path: "/about" });

const values = [
  ["01", "It has to beat the spreadsheet", "If something takes longer here than in Excel, that's our fault, and we want to hear about it."],
  ["02", "Your client sees your name", "Quotes, invoices and the client portal carry your logo and your colours. You did the work."],
  ["03", "No surprises", "The price is on the website. You can leave any month and take all your data with you."],
];

const contacts = [{ icon: Mail, label: "Email", value: LEGAL.supportEmail, href: `mailto:${LEGAL.supportEmail}` }];

export default function AboutPage() {
  return (
    <>
      <section className="px-6 pt-[88px]">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,440px),1fr))] items-end gap-x-16 gap-y-10">
          <div className="flex flex-col gap-[18px]">
            <Eyebrow>About</Eyebrow>
            <H1 className="text-[clamp(40px,5.6vw,64px)]">Made by someone who co-owns a building company.</H1>
          </div>
          <p className="text-lg leading-[1.6] text-pretty text-ink-2">
            Not a software company guessing what builders need.
          </p>
        </Container>
        <Container className="mt-14">
          <div className="flex max-w-[760px] flex-col gap-5 text-[17px] leading-[1.65] text-ink-2">
            <p>
              I&apos;m {FOUNDER.name}. I co-own a renovation company in the UK with 25 employees and around £1.6 million a year in revenue. My background is in software engineering, which turns out to be a useful thing to have when your business runs on spreadsheets, WhatsApp and memory.
            </p>
            <p>
              Good firms don&apos;t usually lose money on the building. They lose it around the edges: a quote that went out too late, an extra nobody wrote down, a final payment that drags on for months. None of those are hard to fix. They&apos;re just hard to keep on top of when you&apos;re also running the site.
            </p>
            <p>So that&apos;s what Builder OS does. It&apos;s new, it&apos;s made for UK renovation firms, and we&apos;re looking for the first 100 to use it. If something&apos;s missing, tell me and there&apos;s a good chance it gets built.</p>
          </div>
        </Container>
      </section>

      <section className="px-6 pt-28">
        <Container>
          <H2 className="mb-9 text-[clamp(28px,3.4vw,40px)] leading-[1.1]">What we care about</H2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-px overflow-hidden rounded-[18px] bg-border shadow-ring">
            {values.map(([n, t, b]) => (
              <div key={n} className="flex flex-col gap-2.5 bg-card px-7 py-8">
                <Eyebrow>{n}</Eyebrow>
                <h3 className="mt-3 text-[19px] font-semibold tracking-[-0.015em]">{t}</h3>
                <p className="text-[15.5px] leading-[1.6] text-ink-2">{b}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="contact" className="scroll-mt-20 px-6 py-28">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,400px),1fr))] items-start gap-x-16 gap-y-12">
          <div className="flex flex-col gap-5">
            <Eyebrow>Contact</Eyebrow>
            <H2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.05]">Ask us anything.</H2>
            <p className="max-w-[440px] text-[16.5px] leading-[1.6] text-ink-2">
              Questions about pricing, moving your data across, or whether Builder OS suits your firm? If it doesn&apos;t suit you, we&apos;ll say so. We usually reply within one working day.
            </p>
            <div className="mt-2 flex flex-col gap-0.5 border-t border-border">
              {contacts.map((c) => (
                <div key={c.label} className="flex items-center gap-3.5 border-b border-border py-4">
                  <c.icon className="size-[17px] text-ink-2" />
                  <div className="flex-1">
                    <div className="text-[13px] text-subtle">{c.label}</div>
                    {c.href ? (
                      <a href={c.href} className="text-[15.5px] font-medium text-ink hover:text-ink-2">
                        {c.value}
                      </a>
                    ) : (
                      <div className="text-[15.5px] font-medium">{c.value}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[20px] bg-card p-[clamp(24px,4vw,36px)] shadow-[0_0_0_1px_var(--border),0_20px_40px_-24px_rgb(16_16_15/0.18)]">
            <ContactForm />
          </div>
        </Container>
      </section>
    </>
  );
}

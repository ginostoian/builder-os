import type { Metadata } from "next";
import Link from "next/link";
import { siteLinks } from "@/components/marketing/links";
import { H1, PrimaryCta, SecondaryCta } from "@/components/marketing/pieces";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";
import { Sheet404 } from "@/components/plan-404";

export const metadata: Metadata = { title: "Page not found" };

const ROOMS = [
  { label: "Features", href: siteLinks.features },
  { label: "Pricing", href: siteLinks.pricing },
  { label: "Free tools", href: siteLinks.tools },
  { label: "Blog", href: siteLinks.blog },
];

/** Any address that doesn't exist. The app, the site app and clients' links have their own. */
export default function NotFound() {
  return (
    <div className="overflow-x-clip bg-surface text-ink">
      <SiteNav />
      <main className="mx-auto flex max-w-[1000px] flex-col items-center px-6 pt-10 pb-24 text-center sm:pt-14">
        <Sheet404 className="w-full" />
        <H1 className="mt-10 text-[clamp(34px,5.4vw,60px)]">This page isn&apos;t on the plan</H1>
        <p className="mt-4 max-w-[480px] text-[17px] leading-[1.55] text-ink-2">The link may be old, or the address may have a typo in it. Everything else is still standing.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <PrimaryCta href={siteLinks.home}>Back to the home page</PrimaryCta>
          <SecondaryCta href="/help">Visit the help centre</SecondaryCta>
        </div>
        <nav aria-label="Popular pages" className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px]">
          {ROOMS.map((r) => (
            <Link key={r.href} href={r.href} className="font-medium text-ink-2 underline decoration-faint underline-offset-4 hover:text-ink">
              {r.label}
            </Link>
          ))}
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}

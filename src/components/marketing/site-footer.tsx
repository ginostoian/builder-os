import Link from "next/link";
import { Logo } from "@/components/brand";
import { TOOLS, toolPath } from "@/lib/content/tools";
import { siteLinks } from "./links";

const cols = [
  {
    title: "Product",
    links: [
      ["Quoting", "/features#quoting"],
      ["Floor plans", "/features#floor-plans"],
      ["Contracts", "/features#contracts"],
      ["Product catalogue", "/features#catalogue"],
      ["Variations", "/features#variations"],
      ["Client portal", "/features#portal"],
      ["Payments & invoicing", "/features#payments"],
      ["Xero integration", "/integrations/xero"],
      ["QuickBooks integration", "/integrations/quickbooks"],
      ["Projects", "/features#projects"],
      ["Team app", "/features#team"],
      ["CRM & reporting", "/features#crm"],
    ],
  },
  {
    title: "Free tools",
    links: [...TOOLS.slice(0, 6).map((t) => [t.name, toolPath(t.slug)]), ["All free tools", siteLinks.tools]],
  },
  {
    title: "Company",
    links: [
      ["About", siteLinks.about],
      ["Blog", siteLinks.blog],
      ["Roadmap", "/roadmap"],
      ["What's new", "/whats-new"],
      ["Contact", siteLinks.contact],
    ],
  },
  {
    title: "Get started",
    links: [
      ["Pricing", siteLinks.pricing],
      ["Book a demo", siteLinks.demo],
      ["Sign in", siteLinks.signIn],
      ["Help centre", "/help"],
      ["Support", "/support"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline bg-surface text-ink print:hidden">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-14 px-6 pt-16 pb-8">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-10">
          <div className="flex min-w-[220px] flex-col gap-3.5">
            <Logo />
            <p className="max-w-[260px] text-sm leading-[1.55] text-ink-2">
              For UK renovation firms who want paying for all the work they do.
            </p>
          </div>
          {cols.map((c) => (
            <div key={c.title} className="flex flex-col gap-2.5">
              <div className="mb-1 text-[13px] font-medium text-subtle">{c.title}</div>
              {c.links.map(([label, href]) => (
                <Link key={label} href={href} className="text-sm text-ink-3 hover:text-ink-2">
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6 text-[13px] text-subtle">
          <span>© 2026 Builder OS Ltd · Registered in England &amp; Wales</span>
          <div className="flex gap-5">
            {[
              ["Terms", "/terms"],
              ["Privacy", "/privacy"],
              ["Cookies", "/cookies"],
              ["Support", "/support"],
            ].map(([l, href]) => (
              <Link key={l} href={href} className="text-subtle hover:text-ink-2">
                {l}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

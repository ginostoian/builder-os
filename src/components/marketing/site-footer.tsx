import { COMPANY, COMPANY_LINE } from "@/core/company";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { GUIDES, guidePath } from "@/lib/content/guides";
import { TOOLS, toolPath } from "@/lib/content/tools";
import { siteLinks } from "./links";

const cols = [
  {
    title: "Product",
    links: [
      ["Quoting software", siteLinks.quoting],
      ["Takeoff software", siteLinks.takeoffs],
      ["Kitchen design software", siteLinks.kitchens],
      ["Variation orders", siteLinks.variations],
      ["Client portal", siteLinks.clientPortal],
      ["Invoicing & stage payments", siteLinks.invoicing],
      ["Job management", siteLinks.jobs],
      ["Floor plans", "/features#floor-plans"],
      ["Contracts", "/features#contracts"],
      ["Product catalogue", "/features#catalogue"],

      ["Xero integration", "/integrations/xero"],
      ["QuickBooks integration", "/integrations/quickbooks"],

      ["Team app", "/features#team"],
      ["CRM & reporting", "/features#crm"],
    ],
  },
  {
    title: "Free tools",
    links: [...TOOLS.slice(0, 6).map((t) => [t.name, toolPath(t.slug)]), ["All free tools", siteLinks.tools]],
  },
  {
    title: "Free guides",
    links: [...GUIDES.map((g) => [g.name, guidePath(g.slug)]), ["All free guides", siteLinks.guides]],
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
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:grid-cols-[1.45fr_repeat(5,1fr)]">
          <div className="flex flex-col gap-3.5 max-lg:col-span-full">
            <Logo />
            <p className="max-w-[260px] text-sm leading-[1.55] text-ink-2">Quoting and job management software for UK building and renovation firms who want paying for all the work they do.</p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="mb-3 text-[13px] font-medium text-subtle">{c.title}</p>
              <ul className="flex flex-col gap-2.5 text-sm">
                {c.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-ink-3 hover:text-ink-2">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6 text-[13px] text-subtle">
          <span className="max-w-[640px] leading-normal">
            © 2026 {COMPANY_LINE} VAT number {COMPANY.vatNumber}.
          </span>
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

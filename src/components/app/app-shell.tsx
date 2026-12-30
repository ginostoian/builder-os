import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartColumn,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Contact,
  FileDiff,
  FilePenLine,
  FileSpreadsheet,
  Globe,
  HardHat,
  LayoutDashboard,
  Library,
  Lock,
  Plus,
  Receipt,
  Ruler,
  Search,
  Settings,
  ShoppingCart,
  Smartphone,
  Sparkles,
  SquareKanban,
  Store,
  Target,
  type LucideIcon,
  DraftingCompass,
} from "lucide-react";
import { LogoMark, Avatar } from "@/components/brand";
import { ThemeRow } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { company, currentUser } from "@/lib/demo-data";
import { cn } from "@/lib/utils";
import { appRoutes, type AdminScreen } from "./routes";
import { FeedbackLink } from "./shell/feedback-link";
import { MobileNav } from "./shell/mobile-nav";

type NavItem = { id: string; label: string; icon: LucideIcon; href: string; badge?: string; screen?: AdminScreen };

const nav: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, href: appRoutes.dashboard, screen: "dashboard" },
  { id: "pipeline", label: "Pipeline", icon: Target, href: appRoutes.pipeline, screen: "pipeline" },
  { id: "quote", label: "Quotes", icon: FileSpreadsheet, href: appRoutes.quote, badge: "4", screen: "quote" },
  { id: "templates", label: "Service library", icon: Library, href: appRoutes.library, screen: "templates" },
  { id: "products", label: "Product catalogue", icon: Store, href: appRoutes.products, screen: "products" },
  { id: "variations", label: "Variations", icon: FileDiff, href: appRoutes.variations, badge: "2", screen: "variations" },
  { id: "board", label: "Projects", icon: SquareKanban, href: appRoutes.projects, badge: "7", screen: "board" },
  { id: "contracts", label: "Contracts", icon: FilePenLine, href: appRoutes.contracts, screen: "contracts" },
    { id: "takeoffs", label: "Takeoffs", icon: DraftingCompass, href: appRoutes.takeoffs, screen: "takeoffs" },
  { id: "floorplans", label: "Floor plans", icon: Ruler, href: appRoutes.floorPlans, screen: "floorplans" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, href: appRoutes.calendar, screen: "calendar" },
  { id: "invoices", label: "Payments", icon: Receipt, href: appRoutes.payments, screen: "invoices" },
  { id: "purchases", label: "Purchases", icon: ShoppingCart, href: appRoutes.purchases, screen: "purchases" },
  { id: "crm", label: "Clients", icon: Contact, href: appRoutes.clients, badge: "23", screen: "crm" },
  { id: "team", label: "Team", icon: HardHat, href: appRoutes.people, screen: "people" },
  { id: "reports", label: "Reports", icon: ChartColumn, href: appRoutes.reports, screen: "reports" },
];

const portals = [
  { label: "Client portal", icon: Globe, href: appRoutes.clientQuote },
  { label: "Site app", icon: Smartphone, href: appRoutes.employee },
];

/** The help centre opens in a new tab, so you keep your place in the app. */
const help = { label: "Help centre", icon: CircleHelp, href: "/help" };

const crumbs: Record<AdminScreen, [string, string]> = {
  dashboard: [company.name, "Dashboard"],
  quote: ["Quotes", "Q-1042"],
  templates: ["Quotes", "Service library"],
  variations: ["Variations", "In progress"],
  board: ["Projects", "14 Elm Road"],
  invoices: ["Payments", "14 Elm Road"],
  crm: ["Clients", "Pipeline"],
  people: ["Team", "People"],
  purchases: ["Purchases", "Expenses"],
  reports: ["Reports", "Job costing"],
  pipeline: ["Pipeline", "Board"],
  calendar: ["Calendar", "This month"],
    floorplans: ["Floor plans", "All plans"],
  takeoffs: ["Takeoffs", "All takeoffs"],
  contracts: ["Contracts", "14 Elm Road"],
  products: ["Product catalogue", "Products"],
  settings: ["Settings", "Company"],
  feedback: ["Help", "Bugs and requests"],
  roadmap: ["Help", "What's new"],
};

/** The signed-in account, rendered by `LiveAppShell`. Screenshots leave it out and show demo data. */
export type ShellAccount = {
  company: React.ReactNode;
  user: React.ReactNode;
  crumbs?: [string, string];
  /** The live search box, notification bell and New menu. */
  search: React.ReactNode;
  bell: React.ReactNode;
  newMenu: React.ReactNode;
  /** Screens the company's plan doesn't include (shown with a lock). */
  locked?: AdminScreen[];
  /** Trial days left, or an upgrade nudge, in the top bar. */
  banner?: React.ReactNode;
  /** Getting started: the checklist pill, guide and tour. */
  guide?: React.ReactNode;
  /** Updates they haven't seen, for the dot on "What's new". */
  news?: number;
};

/**
 * Admin app frame: 228px sidebar, 52px top bar. Dense by design (13px body, 32px controls).
 * `embedded` makes it fill its parent (used by marketing screenshots) instead of the viewport.
 */
export function AppShell({
  active,
  embedded = false,
  account,
  children,
}: {
  active: AdminScreen;
  embedded?: boolean;
  account?: ShellAccount;
  children: React.ReactNode;
}) {
  const [crumbA, crumbB] = account?.crumbs ?? crumbs[active];
  // Live pages adapt to phones (menu in a drawer); marketing screenshots always show the desktop layout.
  const live = Boolean(account) && !embedded;
  const sidebar = (
    <>
      {account ? (
        account.company
      ) : (
        <button type="button" className="flex items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-accent">
          <LogoMark size="md" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold tracking-[-0.01em]">{company.name}</span>
            <span className="block text-[11.5px] text-subtle">{company.place}</span>
          </span>
          <ChevronsUpDown className="size-3.5 text-subtle" />
        </button>
      )}
      {account ? (
        <div data-tour="search">{account.search}</div>
      ) : (
        <button type="button" className="flex h-8 items-center gap-2 rounded-md bg-card px-2.5 text-subtle shadow-ring">
          <Search className="size-3.5" />
          <span className="flex-1 text-left">Search</span>
          <kbd className="rounded bg-line px-[5px] py-px font-mono text-[10.5px] text-ink-2">⌘K</kbd>
        </button>
      )}
      <nav className="flex flex-col gap-px" aria-label="Main" data-tour="nav">
        {nav.map((n) => {
          const isActive = n.screen === active;
          return (
            <Link
              key={n.id}
              prefetch={embedded ? false : undefined}
              href={n.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-2.5 rounded-md px-2.5 transition-colors duration-[120ms]",
                isActive
                  ? "bg-card font-medium text-ink shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(16_16_15/0.05)]"
                  : "text-ink-2 hover:bg-accent hover:text-ink",
              )}
            >
              <n.icon className="size-[15px] w-4" strokeWidth={1.75} />
              <span className="flex-1">{n.label}</span>
              {/* Badges are demo counts: only the marketing screenshots show them. */}
              {n.badge && !account && <span className="text-[11px] text-subtle tabular">{n.badge}</span>}
              {n.screen && account?.locked?.includes(n.screen) && <Lock className="size-3 text-faint" aria-label="Not on your plan" />}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-col gap-px">
        <div className="px-2.5 py-1 text-[11px] font-medium text-subtle">Portals</div>
        {portals.map((p) => (
          <Link key={p.label} prefetch={embedded ? false : undefined} href={account && p.label === "Client portal" ? "/portal" : p.href} className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-ink-2 hover:bg-accent hover:text-ink">
            <p.icon className="size-[15px] w-4" strokeWidth={1.75} />
            <span className="flex-1">{p.label}</span>
            <ArrowUpRight className="size-3 text-faint-2" />
          </Link>
        ))}
        {account && (
          <a href={help.href} target="_blank" rel="noopener" className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-ink-2 hover:bg-accent hover:text-ink">
            <help.icon className="size-[15px] w-4" strokeWidth={1.75} />
            <span className="flex-1">{help.label}</span>
            <ArrowUpRight className="size-3 text-faint-2" />
          </a>
        )}
        {account && (
          <>
            <FeedbackLink className={cn("flex h-8 items-center gap-2.5 rounded-md px-2.5", active === "feedback" ? "bg-card font-medium text-ink shadow-ring" : "text-ink-2 hover:bg-accent hover:text-ink")}>Report or request</FeedbackLink>
            <Link prefetch={embedded ? false : undefined} href="/app/roadmap" className={cn("flex h-8 items-center gap-2.5 rounded-md px-2.5", active === "roadmap" ? "bg-card font-medium text-ink shadow-ring" : "text-ink-2 hover:bg-accent hover:text-ink")}>
              <Sparkles className="size-[15px] w-4" strokeWidth={1.75} />
              <span className="flex-1">What&apos;s new</span>
              {account.news ? <span className="size-2 rounded-full bg-brand" role="img" aria-label={`${account.news} new`} /> : null}
            </Link>
          </>
        )}
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        {/* Marketing screenshots only, until billing exists. */}
        {!account && (
          <div className="rounded-[10px] bg-card p-3 shadow-ring">
            <div className="text-[12.5px] font-medium">Pro trial · 9 days left</div>
            <div className="my-2 h-1 rounded bg-line">
              <div className="h-1 w-[36%] rounded bg-ink" />
            </div>
            <div className="text-xs text-ink-2">Upgrade to keep CRM &amp; projects</div>
          </div>
        )}
        {account && <ThemeRow className="px-2.5 text-[12.5px] text-ink-2" />}
        {account ? (
          <div data-tour="account">{account.user}</div>
        ) : (
          <div className="flex items-center gap-2.5 p-1.5">
            <Avatar initials={currentUser.initials} size={28} className="text-[11px]" />
            <div className="flex-1">
              <div className="text-[12.5px] font-medium">{currentUser.name}</div>
              <div className="text-[11.5px] text-subtle">{currentUser.role}</div>
            </div>
            <Settings className="size-[15px] text-subtle" />
          </div>
        )}
      </div>
    </>
  );
  return (
    <div
      className={cn(
        "flex w-full overflow-hidden bg-background font-sans text-[13px] leading-[1.4] text-ink antialiased",
        embedded ? "h-full" : live ? "h-dvh lg:h-[max(100vh,800px)] lg:min-w-[1280px]" : "h-[max(100vh,800px)] min-w-[1280px]",
      )}
    >
      <aside className={cn("w-[228px] flex-none flex-col gap-3.5 border-r border-hairline bg-surface px-2.5 py-3", live ? "hidden overflow-y-auto lg:flex" : "flex")}>{sidebar}</aside>

      <main className="flex min-w-0 flex-1 flex-col bg-background">
        <div className={cn("flex h-[52px] flex-none items-center gap-2 border-b border-hairline", live ? "px-3 lg:px-5" : "px-5")}>
          {live && <MobileNav>{sidebar}</MobileNav>}
          <span className={cn("text-subtle", live && "hidden sm:inline")}>{crumbA}</span>
          <ChevronRight className={cn("size-[13px] text-faint", live && "hidden sm:block")} />
          <span className="min-w-0 truncate font-medium">{crumbB}</span>
          <div className="flex-1" />
          {account ? (
            <div className="flex items-center gap-1.5">
              {account.guide}
              <div className="hidden md:block">{account.banner}</div>
              <div data-tour="bell">{account.bell}</div>
              <div data-tour="new">{account.newMenu}</div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Notifications" className="relative flex size-8 items-center justify-center rounded-md text-ink-2 hover:bg-accent">
                <Bell className="size-4" />
                <span className="absolute top-2 right-2 size-1.5 rounded-full bg-brand" />
              </button>
              <Button>
                <Plus />
                New
              </Button>
            </div>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}

/** Page title block used at the top of most app screens. */
export function ScreenTitle({
  title,
  subtitle,
  children,
  picture = false,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  /** A picture of the app on the marketing site, where the page has its own H1. */
  picture?: boolean;
}) {
  const Title = picture ? "div" : "h1";
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <Title className="text-[19px] font-semibold tracking-[-0.02em]">{title}</Title>
        {subtitle && <div className="mt-0.5 text-subtle">{subtitle}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** White card with the 1px ring, the default container in the app. */
export function Panel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl bg-card shadow-ring", className)} {...props} />;
}

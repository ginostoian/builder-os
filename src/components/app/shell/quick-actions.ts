/**
 * What the "+ New" menu and the ⌘K search offer, and who may use each. `LiveAppShell` filters this by role
 * and passes the result down, so nobody is shown a shortcut to a page that would turn them away.
 */
import type { Feature } from "@/core/plans";
import { can, type Permission, type Role } from "@/core/roles";

export type QuickActionIcon = "quote" | "lead" | "client" | "project" | "order" | "person" | "calendar" | "page";
export type QuickAction = { id: string; label: string; href: string; icon: QuickActionIcon; group: "new" | "go"; keywords?: string; feature?: Feature };

const ACTIONS: (QuickAction & { needs: Permission })[] = [
  { id: "new-quote", label: "New quote", href: "/app/quotes/new", icon: "quote", group: "new", needs: "quotes.edit", keywords: "estimate price" },
  { id: "new-lead", label: "New lead", href: "/app/pipeline?new=1", icon: "lead", group: "new", feature: "pipeline", needs: "leads.edit", keywords: "enquiry prospect" },
  { id: "new-client", label: "New client", href: "/app/clients/new", icon: "client", group: "new", needs: "clients.manage", keywords: "customer" },
  { id: "new-project", label: "New project", href: "/app/projects/new", icon: "project", group: "new", feature: "projects", needs: "projects.edit", keywords: "job" },
    { id: "new-takeoff", label: "New takeoff", href: "/app/takeoffs?new=1", icon: "page", group: "new", feature: "takeoffs", needs: "projects.edit", keywords: "measure drawing pdf quantities estimate architect scale" },
  { id: "new-floor-plan", label: "New floor plan", href: "/app/floor-plans?new=1", icon: "page", group: "new", feature: "floor_plans", needs: "projects.edit", keywords: "drawing layout room 2d sketch" },
  { id: "new-kitchen", label: "Plan a kitchen", href: "/app/floor-plans?kitchen=1", icon: "page", group: "new", feature: "floor_plans", needs: "projects.edit", keywords: "kitchen planner design 3d units cabinets worktop" },
  { id: "new-product", label: "New product", href: "/app/products/new", icon: "page", group: "new", needs: "products.edit", keywords: "catalogue shop item photo" },
  { id: "new-contract", label: "New contract", href: "/app/contracts?new=1", icon: "page", group: "new", feature: "contracts", needs: "contracts.edit", keywords: "agreement terms sign" },
  { id: "new-order", label: "New purchase order", href: "/app/purchases/orders/new", icon: "order", group: "new", feature: "costs", needs: "costs.edit", keywords: "po materials supplier" },
  { id: "new-person", label: "Add someone to the team", href: "/app/team/new", icon: "person", group: "new", feature: "team", needs: "team.edit", keywords: "worker subcontractor employee" },
  { id: "go-calendar", label: "Calendar", href: "/app/calendar", icon: "calendar", group: "go", feature: "calendar", needs: "projects.view", keywords: "diary schedule visits" },
  { id: "go-pipeline", label: "Pipeline", href: "/app/pipeline", icon: "page", group: "go", feature: "pipeline", needs: "leads.view", keywords: "leads sales" },
  { id: "go-quotes", label: "Quotes", href: "/app/quotes", icon: "page", group: "go", needs: "quotes.edit" },
  { id: "go-projects", label: "Projects", href: "/app/projects", icon: "page", group: "go", feature: "projects", needs: "projects.view", keywords: "jobs" },
    { id: "go-takeoffs", label: "Takeoffs", href: "/app/takeoffs", icon: "page", group: "go", feature: "takeoffs", needs: "projects.view", keywords: "measure drawing pdf quantities estimate" },
  { id: "go-floor-plans", label: "Floor plans", href: "/app/floor-plans", icon: "page", group: "go", feature: "floor_plans", needs: "projects.view", keywords: "drawing layout" },
  { id: "go-products", label: "Product catalogue", href: "/app/products", icon: "page", group: "go", needs: "products.edit", keywords: "shop items stock share" },
  { id: "go-baskets", label: "Saved baskets", href: "/app/products/baskets", icon: "page", group: "go", needs: "products.edit", keywords: "code catalogue selection" },
  { id: "go-contracts", label: "Contracts", href: "/app/contracts", icon: "page", group: "go", feature: "contracts", needs: "contracts.edit", keywords: "agreement terms template sign" },
  { id: "go-payments", label: "Invoices & payments", href: "/app/payments", icon: "page", group: "go", feature: "invoicing", needs: "invoices.manage", keywords: "money owed" },
  { id: "go-purchases", label: "Purchases & receipts", href: "/app/purchases", icon: "page", group: "go", feature: "costs", needs: "costs.view", keywords: "expenses" },
  { id: "go-reports", label: "Job costing report", href: "/app/reports", icon: "page", group: "go", feature: "reports", needs: "costs.view", keywords: "margin profit" },
  { id: "go-team", label: "Team", href: "/app/team", icon: "page", group: "go", feature: "team", needs: "team.view", keywords: "people certificates timesheets" },
  { id: "go-import-clients", label: "Import clients", href: "/app/clients/import", icon: "client", group: "go", needs: "clients.manage", keywords: "csv spreadsheet upload" },
  { id: "go-bug", label: "Report a bug", href: "/app/feedback?kind=bug", icon: "page", group: "go", needs: "app.office", keywords: "problem broken help support feedback" },
  { id: "go-idea", label: "Request a feature", href: "/app/feedback?kind=idea", icon: "page", group: "go", needs: "app.office", keywords: "idea suggestion feedback" },
  { id: "go-news", label: "What's new and what's next", href: "/app/roadmap", icon: "page", group: "go", needs: "app.office", keywords: "roadmap updates changelog" },
  { id: "go-settings", label: "Settings", href: "/app/settings", icon: "page", group: "go", needs: "settings.view", keywords: "company branding" },
];

export function quickActionsFor(role: Role): QuickAction[] {
  return ACTIONS.filter((a) => can(role, a.needs)).map(({ needs: _, ...a }) => a);
}

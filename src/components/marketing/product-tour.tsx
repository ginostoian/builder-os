"use client";

import * as React from "react";
import { ChartColumn, Contact, CookingPot, FilePenLine, FileSpreadsheet, Globe, Library, Receipt, Ruler, Scaling, SquareKanban, Store } from "lucide-react";
import { Screenshot } from "@/components/app/screenshot";
import type { ScreenId } from "@/components/app/routes";
import { cn } from "@/lib/utils";

const tabs: { label: string; icon: typeof Globe; screen: ScreenId; url: string; caption: string }[] = [
  { label: "Quote builder", icon: FileSpreadsheet, screen: "quote", url: "app.builder-os.co.uk/quotes/Q-1042", caption: "See what you'll make on every quote before you send it." },
  { label: "Service library", icon: Library, screen: "templates", url: "app.builder-os.co.uk/library", caption: "Price the next job from the last one, at rates you trust." },
  { label: "Takeoffs", icon: Scaling, screen: "takeoffs", url: "app.builder-os.co.uk/takeoffs", caption: "Trace the architect's drawing once, and price every trade from it." },
  { label: "Floor plans", icon: Ruler, screen: "floorplans", url: "app.builder-os.co.uk/floor-plans", caption: "Measure once. The sizes and the plan go out with your quote." },
  { label: "Kitchen planner", icon: CookingPot, screen: "kitchen", url: "app.builder-os.co.uk/floor-plans", caption: "Show them the kitchen in 3D, and price every unit in it." },
  { label: "Contracts", icon: FilePenLine, screen: "contracts", url: "app.builder-os.co.uk/contracts", caption: "Agreed in writing before you start. Your client signs it online." },
  { label: "Product catalogue", icon: Store, screen: "products", url: "www.builder-os.co.uk/catalogue/hale-and-sons", caption: "Clients choose from what you supply, so the right one gets ordered." },
  { label: "Client quote", icon: Globe, screen: "client", url: "www.builder-os.co.uk/q/hale-sons/1042", caption: "What your client sees: a clear, branded quote they can sign on their phone." },
  { label: "Projects", icon: SquareKanban, screen: "board", url: "app.builder-os.co.uk/projects/elm-road", caption: "See what's late on every job while you can still move it." },
  { label: "Payments", icon: Receipt, screen: "invoices", url: "app.builder-os.co.uk/payments", caption: "Stage payments ready to bill the day the stage is done, extras included." },
  { label: "CRM", icon: Contact, screen: "crm", url: "app.builder-os.co.uk/clients", caption: "No enquiry forgotten, from first call to signed contract." },
  { label: "Reporting", icon: ChartColumn, screen: "dashboard", url: "app.builder-os.co.uk", caption: "Know what's coming in, what you're owed and what you're making." },
];

/** Home §02: segmented tabs that switch the product screenshot. */
export function ProductTour() {
  const [active, setActive] = React.useState(0);
  const tab = tabs[active];
  return (
    <>
      <div role="tablist" aria-label="Product screens" className="mt-9 mb-5 flex w-fit max-w-full flex-wrap gap-1.5 rounded-[14px] bg-line p-[5px]">
        {tabs.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={cn(
              "flex h-9 items-center gap-[7px] rounded-[10px] px-3.5 text-sm font-medium transition-colors duration-[120ms]",
              i === active ? "bg-card text-ink shadow-[0_1px_2px_rgb(16_16_15/0.08),0_0_0_1px_rgb(16_16_15/0.04)]" : "text-ink-2 hover:text-ink",
            )}
          >
            <t.icon className="size-3.5" />
            {t.label}
          </button>
        ))}
      </div>
      <Screenshot key={tab.screen} screen={tab.screen} url={tab.url} />
      <p className="mt-[18px] text-center text-[15px] text-ink-2">{tab.caption}</p>
    </>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, CircleAlert, CircleCheck, FileSpreadsheet, LayoutGrid, MessageSquareText, Palette as PaletteIcon, Printer, Redo2, Ruler, Share2, Undo2, X } from "lucide-react";
import { copyFloorPlanAction } from "@/app/app/floor-plans/actions";
import { saveKitchenAction } from "@/app/app/floor-plans/kitchen-actions";
import type { PlanDoc } from "@/core/floorplan/plan";
import { wallViews } from "@/core/kitchen/elevation";
import { autoKitchen, KITCHEN_LAYOUTS, layoutNeedsRoom } from "@/core/kitchen/layouts";
import { partsOf, priceParts, type Pricing } from "@/core/kitchen/parts";
import { checkKitchen } from "@/core/kitchen/checks";
import { convertible, fromItems, hasKitchen, kitchenOf, nudge } from "@/core/kitchen/place";
import { turn } from "@/core/floorplan/geometry";
import { applyStyle, type KitchenRange, type ShareSettings } from "@/core/kitchen/share";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave } from "@/components/app/use-autosave";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { KitchenEditor, useKitchen } from "./editor";
import { WallSvg } from "./elevation-svg";
import { KitchenInspector } from "./inspector";
import { UnitPalette } from "./palette";
import { DropNotice, problemCount } from "./problems";
import { KitchenPlanView } from "./plan-view";
import { PriceList } from "./price-list";
import { KitchenToQuote } from "./quote-dialog";
import { KitchenReplies, ShareKitchen, type Feedback, type Shared } from "./share-dialog";
import { StageView } from "./stage-view";
import { useSize } from "./use-size";
import { StylePanel } from "./style-panel";
import { usePricing } from "./use-pricing";

type View = "3d" | "plan" | "walls" | "list";
type Side = "units" | "style";
type Plan = { id: string; name: string; clientId: string | null; isTemplate: boolean; revision: number; content: PlanDoc };

const IconButton = ({ label, className, ...props }: { label: string } & React.ComponentProps<"button">) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={cn("flex size-8 flex-none items-center justify-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink disabled:opacity-35 [&_svg]:size-4", className)}
    {...props}
  />
);

/** All the walls, one under another. */
function WallsView({ ed }: { ed: KitchenEditor }) {
  useKitchen(ed);
  const ref = useRef<HTMLDivElement>(null);
  const { w } = useSize(ref);
  const views = wallViews(ed.doc, ed.kitchen);
  return (
    <div ref={ref} tabIndex={0} role="region" aria-label="Walls" className="size-full overflow-auto bg-surface-2 p-3 sm:p-5">
      {!views.length && <p className="py-20 text-center text-subtle">Add some units and each wall appears here, with its measurements.</p>}
      <div className="mx-auto flex max-w-[980px] flex-col gap-4">
        {views.map((v) => (
          <figure key={v.id} className="rounded-xl bg-(--plan-paper) p-3 shadow-ring">
            <figcaption className="mb-1 text-[12.5px] font-medium">{v.label}</figcaption>
            <WallSvg
              doc={ed.doc}
              k={ed.kitchen}
              view={v}
              selected={ed.selected}
              onPick={ed.select}
              width={Math.min(950, Math.max(260, w - 24))}
              className="block max-h-[430px] w-full"
            />
          </figure>
        ))}
      </div>
    </div>
  );
}

/** The first thing to do in an empty kitchen: choose a layout, or bring the plan's simple units across. */
function Start({ ed }: { ed: KitchenEditor }) {
  useKitchen(ed);
  const [away, setAway] = useState(false);
  if (away || hasKitchen(ed.doc)) return null;
  const old = convertible(ed.doc).length;
  return (
    <div className="absolute inset-0 flex items-end justify-center overflow-auto bg-night/10 p-3 sm:items-center">
      <div className="relative w-full max-w-[520px] rounded-2xl bg-card p-5 shadow-pop">
        <IconButton label="Close" className="absolute top-3 right-3" onClick={() => setAway(true)}>
          <X />
        </IconButton>
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{layoutNeedsRoom(ed.doc) ? "Draw a room first" : "How should it start?"}</h2>
        {layoutNeedsRoom(ed.doc) ? (
          <p className="mt-1 text-[13px] text-ink-2">This plan has no closed room yet. Go back to the floor plan, draw the walls, and the kitchen can be fitted to them.</p>
        ) : (
          <>
            <p className="mt-1 text-[13px] text-ink-2">We&apos;ll fit units to your walls, around the doors and windows. You can change all of it.</p>
            {old > 0 && (
              <Button className="mt-4 w-full" onClick={() => ed.commitDoc(fromItems(ed.saved))}>
                Use the units already on the plan
              </Button>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {KITCHEN_LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => ed.commit(autoKitchen(ed.saved, ed.kitchen, l.id))}
                  className="rounded-xl bg-card p-3 text-left shadow-ring hover:bg-hover"
                >
                  <span className="block text-[13px] font-medium">{l.label}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-subtle">{l.hint}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setAway(true)} className="mt-4 text-[12.5px] text-ink-2 underline underline-offset-2 hover:text-ink">
              Start with an empty room
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function KitchenPlanner({
  plan,
  ranges,
  pricing: startPricing,
  share,
  shared: startShared,
  feedback,
  canPrice,
  showPrices,
  showReplies,
}: {
  plan: Plan;
  ranges: KitchenRange[];
  pricing: Pricing;
  share: ShareSettings | null;
  shared: Shared;
  feedback: Feedback[];
  /** May change prices and put things on quotes. */ canPrice: boolean;
  /** May see what things cost. */ showPrices: boolean;
  showReplies: boolean;
}) {
  const router = useRouter();
  const [ed] = useState(() => new KitchenEditor(plan.content));
  useKitchen(ed);
  const { state, flush, letGo } = useAutosave(ed, plan.revision, (revision, doc) => saveKitchenAction({ planId: plan.id, revision, doc }));
  const prices = usePricing(plan.id, startPricing);
  const [view, setView] = useState<View>("3d");
  const [side, setSide] = useState<Side>("units");
  const [sheet, setSheet] = useState<Side | "info" | null>(null);
  const [dialog, setDialog] = useState<"quote" | "share" | "replies" | null>(showReplies ? "replies" : null);
  const [shared, setShared] = useState<{ link: Shared; settings: ShareSettings | null }>({ link: startShared, settings: share });
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  const doc = ed.doc;
  const saved = ed.saved;
  const k = ed.kitchen;
  const range = ranges.find((r) => r.id === k.rangeId) ?? null;
  const parts = useMemo(() => (saved.kitchen ? priceParts(partsOf(saved, saved.kitchen), prices.pricing.prices, range?.prices) : []), [saved, prices.pricing, range]);
  const empty = !k.units.length;
  const checks = useMemo(() => checkKitchen(saved, kitchenOf(saved)), [saved]);
  const problems = useMemo(() => checks.filter((c) => c.serious), [checks]);
  const wrong = useMemo(() => [...new Set(problems.flatMap((c) => c.units))], [problems]);
  const showProblems = () => {
    setDialog(null);
    ed.select(null);
    if (window.matchMedia("(max-width: 1023px)").matches) setSheet("info");
  };
  const flushAll = async () => (await Promise.all([flush(), canPrice ? prices.flush() : true])).every(Boolean);
  const leave = async (href: string) => {
    // A full page load, so the next page starts from what was just saved.

    if (await flushAll()) window.location.href = href;
    else setMessage("The kitchen hasn't saved yet. Check your connection and try again.");
  };
  const print = async () => {
    const tab = window.open("", "_blank");
    if ((await flushAll()) && tab) tab.location.href = `/app/floor-plans/${plan.id}/kitchen/print`;
    else {
      tab?.close();
      setMessage("The kitchen hasn't saved yet, so there's nothing up to date to print.");
    }
  };

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [role=dialog]")) return;
      const cmd = e.metaKey || e.ctrlKey;
      const u = ed.unit;
      const step = e.shiftKey ? 100 : 10;
      const arrow = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } }[e.key];
      if (cmd && e.key.toLowerCase() === "z") (e.shiftKey ? ed.redo : ed.undo)();
      else if (cmd && e.key.toLowerCase() === "y") ed.redo();
      else if (cmd && e.key.toLowerCase() === "d" && u) ed.duplicate();
      else if (cmd) return;
      else if ((e.key === "Delete" || e.key === "Backspace") && u) ed.remove();
      else if (e.key === "Escape") ed.select(null);
      else if (e.key.toLowerCase() === "r" && u) ed.patch(u.id, { r: turn(u.r + 90) });
      else if (arrow && u) ed.commit(nudge(ed.kitchen, [u.id], arrow), `nudge-${u.id}`);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [ed]);

  const copyMine = () =>
    start(async () => {
      const r = await copyFloorPlanAction({ planId: plan.id, name: `${plan.name.slice(0, 180)} (my version)`, doc: ed.saved, isTemplate: false });
      if (!r.ok) return setMessage(r.message);
      letGo();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a fresh start from the copy
      window.location.assign(`/app/floor-plans/${r.id}/kitchen`);
    });
  const trouble = state.status === "conflict" || state.status === "failed";
  const unit = ed.unit;
  const inspector = (
    <KitchenInspector ed={ed} checks={checks} ranges={ranges} parts={parts} markupBps={prices.pricing.markupBps} showPrices={showPrices} onPrices={() => (setView("list"), setSheet(null))} />
  );
  const views: { id: View; label: string }[] = [
    { id: "3d", label: "3D" },
    { id: "plan", label: "Plan" },
    { id: "walls", label: "Walls" },
    { id: "list", label: showPrices ? "Prices" : "List" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-1.5 border-b border-hairline px-3 lg:px-4">
        <IconButton label="Back to the floor plan" onClick={() => void leave(`/app/floor-plans/${plan.id}`)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="min-w-0 truncate text-[14px] font-semibold tracking-[-0.01em]">{plan.name}</h1>
        <SaveStatus state={state} />
        <span className="flex-1" />
        <IconButton label="Undo" disabled={!ed.canUndo} onClick={ed.undo}>
          <Undo2 />
        </IconButton>
        <IconButton label="Redo" disabled={!ed.canRedo} onClick={ed.redo}>
          <Redo2 />
        </IconButton>
        {feedback.length > 0 && (
          <Button variant="secondary" aria-label={`Replies, ${feedback.length}`} onClick={() => setDialog("replies")}>
            <MessageSquareText />
            {feedback.length}
          </Button>
        )}
        {!plan.isTemplate && (
          <Button variant="secondary" disabled={empty} aria-label="Share with client" onClick={() => setDialog("share")}>
            <Share2 />
            <span className="max-xl:hidden">Share</span>
          </Button>
        )}
        <Button variant="secondary" disabled={empty} aria-label="Print or PDF" onClick={() => void print()}>
          <Printer />
          <span className="max-xl:hidden">Print or PDF</span>
        </Button>
        {canPrice && !plan.isTemplate && (
          <Button disabled={empty} aria-label="Add to a quote" onClick={() => setDialog("quote")}>
            <FileSpreadsheet />
            <span className="max-lg:hidden">Add to a quote</span>
          </Button>
        )}
      </header>

      {(trouble || message) && (
        <div role="alert" className="flex flex-none flex-wrap items-center gap-2 bg-danger-soft px-4 py-2 text-danger">
          <span className="flex-1">{trouble ? state.message : message}</span>
          {state.status === "conflict" ? (
            <>
              <Button variant="secondary" disabled={pending} onClick={copyMine}>
                Keep mine as a copy
              </Button>
              <Button variant="secondary" onClick={() => (letGo(), window.location.reload())}>
                Load theirs
              </Button>
            </>
          ) : state.status === "failed" ? (
            <Button variant="secondary" onClick={() => void flush()}>
              Try now
            </Button>
          ) : (
            <button type="button" aria-label="Dismiss" onClick={() => setMessage("")}>
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <aside aria-label="Units and style" className="flex w-[264px] flex-none flex-col border-r border-hairline bg-surface max-lg:hidden">
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2" role="group" aria-label="Show">
            {(["units", "style"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={side === s}
                onClick={() => setSide(s)}
                className={cn("h-8 rounded-lg text-[12.5px] font-medium", side === s ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover")}
              >
                {s === "units" ? "Units" : "Style"}
              </button>
            ))}
          </div>
          {side === "units" ? <UnitPalette ed={ed} /> : <StylePanel ed={ed} ranges={ranges} />}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-11 flex-none items-center gap-1 border-b border-line px-3" role="group" aria-label="View">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={view === v.id}
                onClick={() => setView(v.id)}
                className={cn("h-8 rounded-lg px-3 text-[12.5px] font-medium", view === v.id ? "bg-muted text-ink" : "text-ink-2 hover:bg-hover")}
              >
                {v.label}
              </button>
            ))}
            {!empty && (
              <button
                type="button"
                onClick={showProblems}
                aria-label={problems.length ? `${problemCount(problems.length)}, show them` : "Everything fits, show the checks"}
                className={cn("ml-auto flex h-7 flex-none items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium", problems.length ? "bg-danger-soft text-danger" : "text-ink-2 hover:bg-hover")}
              >
                {problems.length ? <CircleAlert className="size-3.5" /> : <CircleCheck className="size-3.5 text-success" />}
                <span className="sm:hidden">{problems.length || ""}</span>
                <span className="max-sm:hidden">{problems.length ? problemCount(problems.length) : "Everything fits"}</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Edit the room"
              onClick={() => void leave(`/app/floor-plans/${plan.id}`)}
              className={cn("flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] text-ink-2 hover:bg-hover hover:text-ink", empty && "ml-auto")}
            >
              <Ruler className="size-3.5" />
              <span className="max-sm:hidden">Edit the room</span>
            </button>
          </div>
          <div ref={box} data-kitchen-view className="relative min-h-0 flex-1 overflow-hidden">
            {view === "3d" && (
              <StageView
                doc={doc}
                selected={ed.selected}
                problems={wrong}
                hint="Drag a unit to move it, or the room to turn it. Double-click opens the doors."
                onReady={(s) => {
                  ed.setPointer(s && ((x, y) => s.floorAt(x, y)));
                }}
                events={{
                  onPick: (id) => ed.select(id),
                  onDrag: (id, to, done) => {
                    ed.drag(id, to);
                    if (done) ed.drop();
                  },
                }}
              />
            )}
            {view === "plan" && <KitchenPlanView ed={ed} problems={wrong} />}
            {view === "walls" && <WallsView ed={ed} />}
            {view === "list" && (
              <PriceList
                parts={parts}
                pricing={prices.pricing}
                onChange={prices.update}
                range={range}
                canPrice={canPrice && showPrices}
                showPrices={showPrices}
                error={prices.error}
              />
            )}
            {view !== "list" && <DropNotice ed={ed} />}
            <Start ed={ed} />
          </div>
        </div>

        <aside aria-label="Details" className="w-[272px] flex-none overflow-auto border-l border-hairline bg-surface max-lg:hidden">
          {inspector}
        </aside>

        {unit && view !== "list" && (
          <div className="relative max-h-[40%] flex-none overflow-auto border-t border-hairline bg-surface lg:hidden">
            <IconButton label="Close" className="absolute top-3 right-3" onClick={() => ed.select(null)}>
              <X />
            </IconButton>
            {inspector}
          </div>
        )}
        <nav aria-label="Planner" className="grid flex-none grid-cols-3 border-t border-hairline bg-surface lg:hidden">
          {(
            [
              ["units", "Add units", LayoutGrid],
              ["style", "Style", PaletteIcon],
              ["info", "Overview", Ruler],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => (id === "info" && ed.select(null), setSheet(id))}
              className="flex h-12 items-center justify-center gap-2 text-[12.5px] font-medium text-ink-2"
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      <Dialog open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
        <DialogContent
          className={cn("flex flex-col p-0 pt-4 lg:hidden", sheet === "style" ? "top-auto bottom-3 h-[56dvh] translate-y-0" : "h-[76dvh]")}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="px-4">{sheet === "units" ? "Add units" : sheet === "style" ? "Style" : "Overview"}</DialogTitle>
          {sheet === "units" && <UnitPalette ed={ed} onPick={() => setSheet(null)} />}
          {sheet === "style" && <StylePanel ed={ed} ranges={ranges} />}
          {sheet === "info" && <div className="min-h-0 flex-1 overflow-auto">{inspector}</div>}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-[560px]">
          {dialog === "quote" && <KitchenToQuote plan={plan} parts={parts} markupBps={prices.pricing.markupBps} problems={problems} onShow={showProblems} beforeSend={flushAll} />}
          {dialog === "share" && (
            <ShareKitchen
              planId={plan.id}
              kitchen={k}
              range={range}
              share={shared.settings}
              shared={shared.link}
              canPrice={canPrice && showPrices}
              problems={problems}
              onShow={showProblems}
              beforeSend={flushAll}
              onShared={(link, settings) => setShared({ link, settings: settings ?? shared.settings })}
            />
          )}
          {dialog === "replies" && (
            <KitchenReplies
              feedback={feedback}
              onUse={(c) => {
                ed.commit(applyStyle(ed.kitchen, c));
                setDialog(null);
                setView("3d");
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

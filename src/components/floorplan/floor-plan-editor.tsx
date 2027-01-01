"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Check, ChevronLeft, CloudOff, CookingPot, Copy, Ellipsis, FileSpreadsheet, ImageDown, LayoutTemplate, Loader2, Magnet, Maximize, Minus, Pencil, Plus, Printer, Redo2, Ruler, Shapes, Trash2, Undo2, X } from "lucide-react";
import { copyFloorPlanAction, deleteFloorPlanAction, saveFloorPlanAction, updateFloorPlanAction } from "@/app/app/floor-plans/actions";
import { catalogueEntry } from "@/core/floorplan/catalogue";
import { isEmptyPlan, type PlanDoc } from "@/core/floorplan/plan";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { quoteRef } from "@/core/quote";
import { AddToQuote } from "./add-to-quote";
import { PlanEditor, useEditor } from "./editor";
import { downloadPlanImage } from "./export-image";
import { Inspector } from "./inspector";
import { Palette } from "./palette";
import { PlanCanvas } from "./plan-canvas";
import { PlanDetailsFields, type Details, type PlanLinks } from "./plan-details";
import { TOOLBAR, TOOLS } from "./tools";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave, type SaveState } from "@/components/app/use-autosave";

type Plan = { id: string; name: string; projectId: string | null; projectName: string | null; clientId: string | null; clientName: string | null; isTemplate: boolean; revision: number; content: PlanDoc };

function IconButton({ label, shortcut, active, className, ...props }: { label: string; shortcut?: string; active?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn("flex size-9 flex-none items-center justify-center rounded-lg disabled:opacity-35 [&_svg]:size-4", active ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover hover:text-ink", className)}
      {...props}
    />
  );
}

/** Tools, zoom and the hint line, floating over the canvas. */
function Overlays({ ed, onItems }: { ed: PlanEditor; onItems: () => void }) {
  useEditor(ed);
  const tool = TOOLS[ed.toolId];
  const length = ed.tool.length?.();
  const placingName = ed.toolId === "place" && ed.placing ? catalogueEntry(ed.placing)?.label : null;
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3 max-lg:top-auto max-lg:bottom-3">
        <div role="toolbar" aria-label="Drawing tools" className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-card p-1 shadow-pop">
          {TOOLBAR.map((t) => (
            <IconButton key={t.id} label={t.label} shortcut={t.shortcut.toUpperCase()} active={ed.toolId === t.id} aria-pressed={ed.toolId === t.id} onClick={() => ed.setTool(t.id)}>
              <t.icon />
            </IconButton>
          ))}
          <IconButton label="Items" className="lg:hidden" active={ed.toolId === "place"} onClick={onItems}>
            <Shapes />
          </IconButton>
          <span className="mx-1 h-5 w-px flex-none bg-line" />
          <IconButton label="Undo" shortcut="Ctrl+Z" disabled={!ed.canUndo} onClick={() => ed.undo()}>
            <Undo2 />
          </IconButton>
          <IconButton label="Redo" shortcut="Ctrl+Shift+Z" disabled={!ed.canRedo} onClick={() => ed.redo()}>
            <Redo2 />
          </IconButton>
        </div>
      </div>

      {(ed.toolId !== "select" || isEmptyPlan(ed.doc)) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3 max-lg:top-3 max-lg:bottom-auto">
          <div className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-xl bg-card px-3 py-2 text-[12.5px] text-ink-2 shadow-pop">
            {length ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  length.apply();
                }}
              >
                <label className="flex items-center gap-2">
                  Length
                  <input className={cn(control, "h-7 w-[92px] tabular")} inputMode="decimal" value={length.value} placeholder={length.placeholder} onChange={(e) => length.set(e.target.value)} />
                </label>
                <Button type="submit" size="app" className="h-7" disabled={!length.value}>
                  Add
                </Button>
                <Button type="button" variant="ghost" className="h-7" onClick={() => (ed.tool.cancel?.(), ed.changed())}>
                  Stop
                </Button>
              </form>
            ) : isEmptyPlan(ed.doc) && ed.toolId === "select" ? (
              <>
                <span>Start by drawing a room.</span>
                <Button className="h-7" onClick={() => ed.setTool("room")}>
                  Draw a room
                </Button>
                <Button variant="secondary" className="h-7" onClick={() => ed.setTool("wall")}>
                  Draw walls
                </Button>
              </>
            ) : (
              <>
                <span>
                  {placingName && <b className="font-semibold text-ink">{placingName}: </b>}
                  <span className="hidden pointer-coarse:inline">{tool.touchHint}</span>
                  <span className="pointer-coarse:hidden">{tool.hint}</span>
                </span>
                {ed.toolId === "place" && (
                  <button type="button" aria-label="Stop placing" onClick={() => ed.setTool("select")} className="text-subtle hover:text-ink">
                    <X className="size-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <div className="absolute right-3 bottom-3 flex flex-col gap-0.5 rounded-xl bg-card p-1 shadow-pop max-lg:hidden">
        <IconButton label="Snap to walls and grid" active={ed.options.snap} aria-pressed={ed.options.snap} onClick={() => ed.setOptions({ snap: !ed.options.snap })}>
          <Magnet />
        </IconButton>
        <IconButton label="Show dimensions" active={ed.options.dimensions} aria-pressed={ed.options.dimensions} onClick={() => ed.setOptions({ dimensions: !ed.options.dimensions })}>
          <Ruler />
        </IconButton>
        <span className="mx-1.5 my-0.5 h-px bg-line" />
        <IconButton label="Zoom in" shortcut="+" onClick={() => ed.zoom(1.25)}>
          <Plus />
        </IconButton>
        <IconButton label="Zoom out" shortcut="-" onClick={() => ed.zoom(0.8)}>
          <Minus />
        </IconButton>
        <IconButton label="Fit the plan on screen" shortcut="0" onClick={() => ed.fit()}>
          <Maximize />
        </IconButton>
      </div>
      <button type="button" aria-label="Fit the plan on screen" onClick={() => ed.fit()} className="absolute right-3 bottom-[68px] flex size-9 items-center justify-center rounded-xl bg-card text-ink-2 shadow-pop lg:hidden">
        <Maximize className="size-4" />
      </button>
    </>
  );
}

/** On phones, details slide up only when there's something to change. */
function PhoneInspector({ ed }: { ed: PlanEditor }) {
  useEditor(ed);
  if (!ed.selection.length && !ed.room) return null;
  return (
    <div className="relative max-h-[42%] flex-none overflow-auto border-t border-hairline bg-surface lg:hidden">
      <button type="button" aria-label="Close" onClick={() => ed.select([])} className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-md text-subtle hover:bg-hover">
        <X className="size-4" />
      </button>
      <Inspector ed={ed} />
    </div>
  );
}

/** `quotes`: the quotes this plan is on, or null if this person doesn't work on quotes. */
export function FloorPlanEditor({ plan, links, quotes }: { plan: Plan; links: PlanLinks; quotes: { id: string; number: number; title: string }[] | null }) {
  const router = useRouter();
  const [ed] = useState(() => new PlanEditor(plan.content, TOOLS));
  const { state, flush, letGo } = useAutosave(ed, plan.revision, (revision, doc) => saveFloorPlanAction({ planId: plan.id, revision, doc }));
  const [dialog, setDialog] = useState<"details" | "template" | "delete" | "quote" | null>(null);
  const canQuote = quotes !== null && !plan.isTemplate;
  const [items, setItems] = useState(false);
  const [details, setDetails] = useState<Details>({ name: plan.name, projectId: plan.projectId ?? "", clientId: plan.clientId ?? "" });
  const [copyName, setCopyName] = useState("");
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();

  const close = () => {
    setDialog(null);
    setMessage(null);
  };
  /** A copy of what's on screen: another plan, or a template to start others from. */
  const copy = (name: string, isTemplate: boolean, then: (id: string) => void) =>
    start(async () => {
      const r = await copyFloorPlanAction({ planId: plan.id, name, doc: ed.saved, isTemplate });
      if (!r.ok) return setMessage({ text: r.message, bad: true });
      then(r.id);
    });
  const openCopy = (id: string) => {
    letGo();
    router.push(`/app/floor-plans/${id}`);
  };
  /** A full page load, so the planner starts from what was just saved. */
  const kitchen = async () => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
    if (await flush()) window.location.href = `/app/floor-plans/${plan.id}/kitchen`;
    else setMessage({ text: "The plan hasn't saved yet. Check your connection and try again.", bad: true });
  };
  const print = async () => {
    // Open the tab first: browsers block it if we wait for the save.
    const tab = window.open("", "_blank");
    const saved = await flush();
    if (saved && tab) tab.location.href = `/app/floor-plans/${plan.id}/print`;
    else {
      tab?.close();
      if (!saved) setMessage({ text: "Couldn't save the plan, so there's nothing up to date to print yet.", bad: true });
    }
  };

  const menuItem = "flex w-full cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-hover [&_svg]:size-3.5 [&_svg]:text-ink-2";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-3 lg:px-4">
        <Link href="/app/floor-plans" aria-label="All floor plans" className="flex size-8 flex-none items-center justify-center rounded-md text-ink-2 hover:bg-hover hover:text-ink">
          <ChevronLeft className="size-4" />
        </Link>
        <button type="button" onClick={() => setDialog("details")} className="group flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 hover:bg-hover" title="Rename, or change the project">
          <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em]">{plan.name}</h1>
          <Pencil className="size-3 flex-none text-subtle opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
        {plan.isTemplate && <span className="flex-none rounded-full bg-muted px-2 py-0.5 text-[11.5px] text-ink-2">Template</span>}
        {!plan.isTemplate && (
          <button type="button" onClick={() => setDialog("details")} className="min-w-0 truncate rounded-md px-1.5 py-1 text-[12.5px] text-subtle hover:bg-hover hover:text-ink max-sm:hidden" title="Change who it's for">
            {[plan.projectName, plan.clientName].filter(Boolean).join(" · ") || "Choose a client or project"}
          </button>
        )}
        <SaveStatus state={state} />
        <span className="flex-1" />
        <Button variant="secondary" onClick={() => void kitchen()} className="max-sm:hidden" aria-label="Kitchen planner">
          <CookingPot />
          <span className="max-xl:hidden">Kitchen planner</span>
        </Button>
        {canQuote && (
          <Button onClick={() => setDialog("quote")} className="max-sm:hidden">
            <FileSpreadsheet />
            Add to a quote
          </Button>
        )}
        <Button variant="secondary" onClick={print} className="max-sm:hidden">
          <Printer />
          Print or PDF
        </Button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="secondary" size="icon" aria-label="More">
              <Ellipsis />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[220px] overflow-y-auto rounded-xl bg-popover p-1 text-[13px] text-ink shadow-pop">
              <DropdownMenu.Item className={cn(menuItem, "sm:hidden")} onSelect={() => void kitchen()}>
                <CookingPot />
                Kitchen planner
              </DropdownMenu.Item>
              {canQuote && (
                <DropdownMenu.Item className={cn(menuItem, "sm:hidden")} onSelect={() => setDialog("quote")}>
                  <FileSpreadsheet />
                  Add to a quote
                </DropdownMenu.Item>
              )}
              <DropdownMenu.Item className={cn(menuItem, "sm:hidden")} onSelect={() => void print()}>
                <Printer />
                Print or PDF
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={menuItem}
                onSelect={async () => {
                  if (!(await downloadPlanImage(ed.saved, plan.name))) setMessage({ text: "There's nothing on the plan yet.", bad: true });
                }}
              >
                <ImageDown />
                Download as an image
              </DropdownMenu.Item>
              <DropdownMenu.Item className={menuItem} disabled={pending} onSelect={() => copy(`${plan.name.slice(0, 190)} (copy)`, false, async (id) => ((await flush()) || letGo(), router.push(`/app/floor-plans/${id}`)))}>
                <Copy />
                Make a copy
              </DropdownMenu.Item>
              {!plan.isTemplate && (
                <DropdownMenu.Item
                  className={menuItem}
                  onSelect={() => {
                    setCopyName(plan.name);
                    setDialog("template");
                  }}
                >
                  <LayoutTemplate />
                  Save as a template
                </DropdownMenu.Item>
              )}
              <DropdownMenu.Item className={cn(menuItem, "text-danger [&_svg]:text-danger")} onSelect={() => setDialog("delete")}>
                <Trash2 />
                Delete
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </header>

      {(state.status === "conflict" || state.status === "failed" || (message && !dialog)) && (
        <div role="alert" className={cn("flex flex-none flex-wrap items-center gap-2 px-4 py-2", state.status === "conflict" || state.status === "failed" || message?.bad ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}>
          <span className="flex-1">{state.status === "conflict" || state.status === "failed" ? state.message : message?.text}</span>
          {state.status === "conflict" ? (
            <>
              <Button variant="secondary" disabled={pending} onClick={() => copy(`${plan.name.slice(0, 180)} (my version)`, false, openCopy)}>
                Keep mine as a copy
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  letGo();
                  window.location.reload();
                }}
              >
                Load theirs
              </Button>
            </>
          ) : state.status === "failed" ? (
            <Button variant="secondary" onClick={() => void flush()}>
              Try now
            </Button>
          ) : (
            <button type="button" aria-label="Dismiss" onClick={() => setMessage(null)}>
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <aside aria-label="Items" className="flex w-[232px] flex-none flex-col border-r border-hairline bg-surface max-lg:hidden">
          <Palette ed={ed} />
        </aside>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <PlanCanvas ed={ed} />
          <Overlays ed={ed} onItems={() => setItems(true)} />
        </div>
        <aside aria-label="Details" className="w-[264px] flex-none overflow-auto border-l border-hairline bg-surface max-lg:hidden">
          <Inspector ed={ed} />
        </aside>
        <PhoneInspector ed={ed} />
      </div>

      <Dialog open={items} onOpenChange={setItems}>
        <DialogContent className="flex h-[70dvh] flex-col p-0 pt-4 lg:hidden" aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogTitle className="px-4">Items</DialogTitle>
          <Palette ed={ed} onPick={() => setItems(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className={cn(dialog === "quote" && "flex max-h-[calc(100dvh-32px)] max-w-[680px] flex-col p-0 text-[13px]")}>
          {dialog === "quote" && <AddToQuote plan={plan} doc={ed.saved} beforeSend={flush} />}
          {dialog === "details" && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await updateFloorPlanAction(plan.id, details);
                  if (!r.ok) return setMessage({ text: r.message, bad: true });
                  close();
                  router.refresh();
                });
              }}
            >
              <DialogTitle>Plan details</DialogTitle>
              <PlanDetailsFields value={details} onChange={setDetails} links={plan.isTemplate ? { projects: [], clients: [] } : links} error={message?.text} />
              {quotes && quotes.length > 0 && (
                <div>
                  <p className="font-medium">On these quotes</p>
                  <ul>
                    {quotes.map((q) => (
                      <li key={q.id}>
                        <Link href={`/app/quotes/${q.id}`} className="text-ink-2 underline underline-offset-2 hover:text-ink">
                          {quoteRef(q.number)} · {q.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Button type="submit" disabled={pending} className="self-end">
                Save
              </Button>
            </form>
          )}
          {dialog === "template" && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                copy(copyName, true, () => {
                  setDialog(null);
                  setMessage({ text: "Saved as a template. Choose it next time you start a new plan." });
                });
              }}
            >
              <div>
                <DialogTitle>Save as a template</DialogTitle>
                <DialogDescription>Keeps a copy to start other plans from. This plan stays as it is.</DialogDescription>
              </div>
              <Field label="Template name" error={message?.text}>
                <input className={control} value={copyName} maxLength={200} onChange={(e) => setCopyName(e.target.value)} />
              </Field>
              <Button type="submit" disabled={pending} className="self-end">
                Save template
              </Button>
            </form>
          )}
          {dialog === "delete" && (
            <div className="flex flex-col gap-4">
              <div>
                <DialogTitle>Delete this {plan.isTemplate ? "template" : "plan"}?</DialogTitle>
                <DialogDescription>{plan.name} will be gone for good. {plan.isTemplate ? "Plans started from it aren't affected." : "It comes off any draft quotes. Quotes you've already sent keep their copy."}</DialogDescription>
              </div>
              {message && <p className="text-danger">{message.text}</p>}
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={close}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await deleteFloorPlanAction(plan.id);
                      if (!r.ok) return setMessage({ text: r.message, bad: true });
                      letGo();
                      router.push("/app/floor-plans");
                    })
                  }
                >
                  Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

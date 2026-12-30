"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import {
  ChevronLeft,
  Copy,
  Ellipsis,
  Eye,
  FileSpreadsheet,
  FileUp,
  Files,
  Grid2x2X,
  Hash,
  ListChecks,
  Loader2,
  Magnet,
  Maximize,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Printer,
  Redo2,
  Ruler,
  Scaling,
  Sheet as SheetIcon,
  Slash,
  SquareDashed,
  Tag,
  Trash2,
  Undo2,
  BrickWall,
  X,
} from "lucide-react";
import { copyTakeoffAction, deleteTakeoffAction, saveTakeoffAction, updateTakeoffAction } from "@/app/app/takeoffs/actions";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave } from "@/components/app/use-autosave";
import { PlanDetailsFields, type Details, type PlanLinks } from "@/components/floorplan/plan-details";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LibraryPickOption } from "@/core/library-search";
import { quoteRef } from "@/core/quote";
import { TAKEOFF_LIMITS, newKey, type Sheet, type TakeoffDoc } from "@/core/takeoff/doc";
import { takeoffCsv } from "@/core/takeoff/quote";
import { replacePage } from "@/core/takeoff/revise";
import type { WorkSet } from "@/core/takeoff/sets";
import { cn } from "@/lib/utils";
import { AddDrawing, type AddedPage } from "./add-drawing";
import { DrawingCanvas, SHORTCUTS } from "./drawing-canvas";
import { TakeoffEditor, useTakeoff } from "./editor";
import { QuantitiesPanel, type PanelData } from "./item-panel";
import { itemSummary } from "./paint";
import { GaugeForm, RatioPicker } from "./scale-bar";
import { SendToQuote } from "./send-to-quote";
import { SheetsPanel } from "./sheets-panel";
import { ALIGN_STEPS, type ToolId } from "./tools";
import { IconButton } from "./ui";

type Takeoff = {
  id: string;
  name: string;
  projectId: string | null;
  projectName: string | null;
  clientId: string | null;
  clientName: string | null;
  revision: number;
  content: TakeoffDoc;
};

const TOOLBAR: { id: ToolId; label: string; icon: typeof Ruler }[] = [
  { id: "select", label: "Select and move", icon: MousePointer2 },
  { id: "scale", label: "Set the scale", icon: Scaling },
  { id: "area", label: "Area", icon: SquareDashed },
  { id: "wall", label: "Walls", icon: BrickWall },
  { id: "line", label: "Length", icon: Slash },
  { id: "count", label: "Count", icon: Hash },
  { id: "cut", label: "Cut a hole in an area", icon: Grid2x2X },
  { id: "ruler", label: "Quick measure, not saved", icon: Ruler },
];
const KEY_OF = Object.fromEntries(Object.entries(SHORTCUTS).map(([k, t]) => [t, k.toUpperCase()]));

/** What to do with each tool, for a mouse and for a finger. */
const HINTS: Record<ToolId, [mouse: string, touch: string]> = {
  select: ["Click something to change it. Drag the drawing to move around.", "Tap something to change it. Pinch to zoom."],
  area: ["Click each corner, or drag a box. Click the first corner to finish.", "Tap each corner, or drag a box."],
  wall: ["Click along the wall and press Enter to finish, or drag a box round a room.", "Tap along the wall, or drag a box round a room."],
  line: ["Click along the line. Press Enter to finish.", "Tap along the line."],
  count: ["Click each one. Backspace takes off the last.", "Tap each one."],
  cut: ["Trace the hole inside an area, or drag a box.", "Trace the hole inside an area, or drag a box."],
  ruler: ["Click two points.", "Tap two points."],
  scale: ["Click both ends of something with its size written on the drawing. Longer is better.", "Tap both ends of something with its size written on the drawing."],
  check: ["Now prove it: click both ends of a different written size.", "Now prove it: tap both ends of a different written size."],
  align: ["", ""],
};

function Toolbar({ ed }: { ed: TakeoffEditor }) {
  useTakeoff(ed);
  if (!ed.sheet) return null;
  const tools = ed.readOnly ? TOOLBAR.filter((t) => t.id === "select" || t.id === "ruler") : TOOLBAR;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3 max-lg:top-auto max-lg:bottom-3">
      <div role="toolbar" aria-label="Measuring tools" className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-card p-1 shadow-pop">
        {tools.map((t) => {
          const on = ed.toolId === t.id || (t.id === "scale" && ed.toolId === "check");
          return (
            <IconButton
              key={t.id}
              label={t.label}
              shortcut={KEY_OF[t.id]}
              active={on}
              aria-pressed={on}
              className={cn(t.id === "scale" && !ed.sheet?.scale && !on && "text-warning")}
              onClick={() => ed.setTool(t.id)}
            >
              <t.icon />
            </IconButton>
          );
        })}
        {!ed.readOnly && (
          <>
            <span className="mx-1 h-5 w-px flex-none bg-line" />
            <IconButton label="Undo" shortcut="Ctrl+Z" disabled={!ed.canUndo} onClick={() => ed.undo()}>
              <Undo2 />
            </IconButton>
            <IconButton label="Redo" shortcut="Ctrl+Shift+Z" disabled={!ed.canRedo} onClick={() => ed.redo()}>
              <Redo2 />
            </IconButton>
          </>
        )}
      </div>
    </div>
  );
}

/** The line that says what to do next, and holds whatever the tool needs typed. */
function Hint({ ed, onDetails }: { ed: TakeoffEditor; onDetails: () => void }) {
  useTakeoff(ed);
  const { sheet, item, toolId, tool } = ed;
  if (!sheet) return null;
  const box = "pointer-events-auto flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl bg-card px-3 py-2 text-[12.5px] text-ink-2 shadow-pop";
  const wrap = "pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3 max-lg:top-3 max-lg:bottom-auto lg:px-16";
  const note = ed.note && (
    <div role="status" className={cn(box, "text-ink")}>
      {ed.note}
      <button type="button" aria-label="Dismiss" onClick={() => ed.say("")} className="text-subtle hover:text-ink">
        <X className="size-3.5" />
      </button>
    </div>
  );
  if (toolId === "select") {
    return (
      <div className={wrap}>
        {note}
        {!sheet.scale && !ed.readOnly ? (
          <div className={box}>
            Set the scale first, so what you trace comes out in metres.
            <Button className="h-7" onClick={() => ed.setTool("scale")}>
              Set the scale
            </Button>
          </div>
        ) : (
          item && (
            <div className={cn(box, "lg:hidden")}>
              <b className="max-w-[180px] truncate font-semibold text-ink">{item.name}</b>
              <span className="tabular">{itemSummary(ed.doc, item)}</span>
              <Button variant="secondary" className="h-7" onClick={onDetails}>
                Details
              </Button>
            </div>
          )
        )}
      </div>
    );
  }
  const into = item && item.kind === toolId ? item : null;
  const needsScale = !sheet.scale && (["area", "wall", "line", "ruler"] as ToolId[]).includes(toolId);
  const picked = tool.overlay?.()?.marks?.length ?? 0;
  const [mouse, touch] = HINTS[toolId];
  const drawing = Boolean(tool.finish && tool.busy?.());
  return (
    <div className={wrap}>
      {note}
      <div className={box}>
        {ed.gauge ? (
          <GaugeForm key={`${ed.gauge.use}:${ed.gauge.a.x}:${ed.gauge.b.x}`} ed={ed} sheet={sheet} gauge={ed.gauge} />
        ) : (
          <>
            <span>
              {into && <b className="font-semibold text-ink">{into.name}: </b>}
              {toolId === "align" ? (
                ALIGN_STEPS[picked]
              ) : (
                <>
                  <span className="hidden pointer-coarse:inline">{touch}</span>
                  <span className="pointer-coarse:hidden">{mouse}</span>
                </>
              )}
              {needsScale && <span className="text-warning"> No scale yet, so sizes won&apos;t show.</span>}
            </span>
            {toolId === "scale" && <RatioPicker ed={ed} sheet={sheet} />}
          </>
        )}
        {drawing && (
          <>
            <Button className="h-7" disabled={!tool.ready?.()} onClick={() => tool.finish?.()}>
              Finish
            </Button>
            <Button variant="ghost" className="h-7" onClick={() => tool.undoPoint?.()}>
              Undo point
            </Button>
          </>
        )}
        {into && !drawing && (
          <Button
            variant="ghost"
            className="h-7"
            onClick={() => {
              ed.select(null);
              ed.setTool(toolId);
            }}
          >
            Start a new one
          </Button>
        )}
        <button type="button" onClick={() => ed.setTool("select")} className="font-medium text-ink underline-offset-2 hover:underline">
          {toolId === "check" && !ed.gauge ? "Skip" : drawing || ed.gauge ? "Cancel" : "Done"}
        </button>
      </div>
    </div>
  );
}

function ViewButtons({ ed }: { ed: TakeoffEditor }) {
  useTakeoff(ed);
  if (!ed.sheet) return null;
  const { options } = ed;
  return (
    <>
      <div className="absolute right-3 bottom-3 flex flex-col gap-0.5 rounded-xl bg-card p-1 shadow-pop max-lg:hidden">
        <IconButton label="Snap to the drawing's lines" active={options.snap} aria-pressed={options.snap} onClick={() => ed.setOptions({ snap: !options.snap })}>
          <Magnet />
        </IconButton>
        <IconButton label="Show sizes" active={options.labels} aria-pressed={options.labels} onClick={() => ed.setOptions({ labels: !options.labels })}>
          <Tag />
        </IconButton>
        <IconButton label="Show only what's selected" active={!options.others} aria-pressed={!options.others} onClick={() => ed.setOptions({ others: !options.others })}>
          <Eye />
        </IconButton>
        <span className="mx-1.5 my-0.5 h-px bg-line" />
        <IconButton label="Zoom in" shortcut="+" onClick={() => ed.zoom(1.4)}>
          <Plus />
        </IconButton>
        <IconButton label="Zoom out" shortcut="-" onClick={() => ed.zoom(1 / 1.4)}>
          <Minus />
        </IconButton>
        <IconButton label="Fit the drawing on screen" shortcut="0" onClick={() => ed.fit()}>
          <Maximize />
        </IconButton>
      </div>
      <button
        type="button"
        aria-label="Fit the drawing on screen"
        onClick={() => ed.fit()}
        className="absolute right-3 bottom-[68px] flex size-9 items-center justify-center rounded-xl bg-card text-ink-2 shadow-pop lg:hidden"
      >
        <Maximize className="size-4" />
      </button>
    </>
  );
}

/** Waiting for the drawing, or it couldn't be loaded. */
function Loading({ ed, onAdd }: { ed: TakeoffEditor; onAdd: () => void }) {
  useTakeoff(ed);
  if (!ed.sheet) {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <div className="flex max-w-[420px] flex-col items-center gap-3 text-center">
          <FileUp className="size-7 text-subtle" strokeWidth={1.5} />
          <p className="text-[15px] font-semibold">Add the drawing you&apos;re pricing from</p>
          <p className="text-ink-2">Upload the architect&apos;s PDF, set its scale, then trace walls, floors and roofs. The quantities work themselves out.</p>
          {!ed.readOnly && (
            <Button onClick={onAdd}>
              <Plus />
              Add a drawing
            </Button>
          )}
        </div>
      </div>
    );
  }
  const page = ed.page(ed.sheet);
  if (page && !("failed" in page)) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div role="status" className="pointer-events-auto flex items-center gap-2.5 rounded-xl bg-card px-4 py-3 shadow-pop">
        {page ? (
          <>
            {page.failed}
            <Button variant="secondary" className="h-7" onClick={() => ed.retry()}>
              Try again
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="size-4 animate-spin" />
            Opening the drawing…
          </>
        )}
      </div>
    </div>
  );
}

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `${
      name
        .replace(/[^\p{L}\p{N} _-]+/gu, "")
        .trim()
        .slice(0, 80) || "Takeoff"
    } quantities.csv`,
  });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** `quotes`: the quotes this takeoff is on, or null if this person doesn't work on quotes. */
export function TakeoffScreen({
  takeoff,
  links,
  library,
  sets,
  quotes,
}: {
  takeoff: Takeoff;
  links: PlanLinks;
  library: LibraryPickOption[];
  sets: WorkSet[];
  quotes: { id: string; number: number; title: string }[] | null;
}) {
  const router = useRouter();
  const [ed] = useState(() => new TakeoffEditor(takeoff.content));
  const { state, flush, letGo } = useAutosave(ed, takeoff.revision, (revision, doc) => saveTakeoffAction({ takeoffId: takeoff.id, revision, doc }));
  const [dialog, setDialog] = useState<"details" | "delete" | "quote" | "add" | "drawings" | "quantities" | null>(null);
  const [revising, setRevising] = useState<Sheet | null>(null);
  const [saved, setSaved] = useState(sets);
  const [details, setDetails] = useState<Details>({ name: takeoff.name, projectId: takeoff.projectId ?? "", clientId: takeoff.clientId ?? "" });
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const canQuote = quotes !== null;
  const data: PanelData = { library, prices: canQuote, sets: saved, setSets: setSaved };

  const close = () => {
    setDialog(null);
    setRevising(null);
    setMessage(null);
  };
  const added = (pages: AddedPage[]) => {
    const { saved: doc } = ed;
    if (revising) {
      const [{ fileId, page, w, h }] = pages;
      ed.openSheet(revising.id);
      ed.commit(replacePage(doc, revising.id, { fileId, page, w, h }));
      ed.setOptions({ compare: true });
      ed.fit();
    } else {
      const sheets: Sheet[] = pages.map(({ paper: _, ...p }) => ({ ...p, id: newKey(), scale: null, check: null, prev: null }));
      ed.commit({ ...doc, sheets: [...doc.sheets, ...sheets].slice(0, TAKEOFF_LIMITS.sheets) });
      ed.openSheet(sheets[0].id);
      ed.setTool("scale");
    }
    close();
  };
  const copy = (name: string, then: (id: string) => void) =>
    start(async () => {
      const r = await copyTakeoffAction({ takeoffId: takeoff.id, name, doc: ed.saved });
      if (!r.ok) return setMessage({ text: r.message, bad: true });
      then(r.id);
    });
  const print = async () => {
    // Open the tab first: browsers block it if we wait for the save.
    const tab = window.open("", "_blank");
    const ok = await flush();
    if (ok && tab) tab.location.href = `/app/takeoffs/${takeoff.id}/print`;
    else {
      tab?.close();
      if (!ok) setMessage({ text: "Couldn't save the takeoff, so there's nothing up to date to print yet.", bad: true });
    }
  };
  const spreadsheet = () => {
    if (!ed.saved.items.length) return setMessage({ text: "Nothing's been measured yet, so there's nothing to download.", bad: true });
    save(takeoff.name, takeoffCsv(ed.saved));
  };
  const revise = (s: Sheet) => {
    setRevising(s);
    setDialog("add");
  };

  const menuItem = "flex w-full cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-hover [&_svg]:size-3.5 [&_svg]:text-ink-2";
  const panel = "flex max-h-[calc(100dvh-32px)] flex-col p-0 text-[13px]";
  const troubled = state.status === "conflict" || state.status === "failed";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-3 lg:px-4">
        <Link href="/app/takeoffs" aria-label="All takeoffs" className="flex size-8 flex-none items-center justify-center rounded-md text-ink-2 hover:bg-hover hover:text-ink">
          <ChevronLeft className="size-4" />
        </Link>
        <button
          type="button"
          onClick={() => setDialog("details")}
          className="group flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 hover:bg-hover"
          title="Rename, or change the project"
        >
          <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em]">{takeoff.name}</h1>
          <Pencil className="size-3 flex-none text-subtle opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
        <button
          type="button"
          onClick={() => setDialog("details")}
          className="min-w-0 truncate rounded-md px-1.5 py-1 text-[12.5px] text-subtle hover:bg-hover hover:text-ink max-sm:hidden"
          title="Change who it's for"
        >
          {[takeoff.projectName, takeoff.clientName].filter(Boolean).join(" · ") || "Choose a client or project"}
        </button>
        <SaveStatus state={state} />
        <span className="flex-1" />
        <Button variant="secondary" size="icon" aria-label="Drawings" className="lg:hidden" onClick={() => setDialog("drawings")}>
          <Files />
        </Button>
        <Button variant="secondary" size="icon" aria-label="Quantities" className="lg:hidden" onClick={() => (ed.select(null), setDialog("quantities"))}>
          <ListChecks />
        </Button>
        {canQuote && (
          <Button onClick={() => setDialog("quote")} className="max-sm:hidden">
            <FileSpreadsheet />
            Send to a quote
          </Button>
        )}
        <Button variant="secondary" onClick={print} className="max-md:hidden">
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
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[230px] overflow-y-auto rounded-xl bg-popover p-1 text-[13px] text-ink shadow-pop"
            >
              {canQuote && (
                <DropdownMenu.Item className={cn(menuItem, "sm:hidden")} onSelect={() => setDialog("quote")}>
                  <FileSpreadsheet />
                  Send to a quote
                </DropdownMenu.Item>
              )}
              <DropdownMenu.Item className={cn(menuItem, "md:hidden")} onSelect={() => void print()}>
                <Printer />
                Print or PDF
              </DropdownMenu.Item>
              <DropdownMenu.Item className={menuItem} onSelect={spreadsheet}>
                <SheetIcon />
                Download as a spreadsheet
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={menuItem}
                disabled={pending}
                onSelect={() => copy(`${takeoff.name.slice(0, 190)} (copy)`, async (id) => ((await flush()) || letGo(), router.push(`/app/takeoffs/${id}`)))}
              >
                <Copy />
                Make a copy
              </DropdownMenu.Item>
              <DropdownMenu.Item className={cn(menuItem, "text-danger [&_svg]:text-danger")} onSelect={() => setDialog("delete")}>
                <Trash2 />
                Delete
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </header>

      {(troubled || (message && !dialog)) && (
        <div
          role="alert"
          className={cn("flex flex-none flex-wrap items-center gap-2 px-4 py-2", troubled || message?.bad ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}
        >
          <span className="flex-1">{state.status === "conflict" || state.status === "failed" ? state.message : message?.text}</span>
          {state.status === "conflict" ? (
            <>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  copy(`${takeoff.name.slice(0, 180)} (my version)`, (id) => {
                    letGo();
                    router.push(`/app/takeoffs/${id}`);
                  })
                }
              >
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

      <div className="flex min-h-0 flex-1">
        <aside aria-label="Drawings" className="flex w-[232px] flex-none flex-col border-r border-hairline bg-surface max-lg:hidden">
          <SheetsPanel ed={ed} onAdd={() => setDialog("add")} onRevise={revise} />
        </aside>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-muted dark:bg-background">
          <DrawingCanvas ed={ed} />
          <Loading ed={ed} onAdd={() => setDialog("add")} />
          <Toolbar ed={ed} />
          <Hint ed={ed} onDetails={() => setDialog("quantities")} />
          <ViewButtons ed={ed} />
        </div>
        <aside aria-label="Quantities" className="flex w-[316px] flex-none flex-col border-l border-hairline bg-surface max-lg:hidden">
          <QuantitiesPanel ed={ed} data={data} />
        </aside>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent
          className={cn(
            (dialog === "quote" || dialog === "add") && `${panel} max-w-[680px]`,
            (dialog === "drawings" || dialog === "quantities") && `${panel} h-[80dvh] pt-1 lg:hidden`,
          )}
          onOpenAutoFocus={(e) => (dialog === "drawings" || dialog === "quantities") && e.preventDefault()}
        >
          {dialog === "quote" && <SendToQuote takeoff={takeoff} doc={ed.saved} library={library} beforeSend={flush} />}
          {dialog === "add" && <AddDrawing takeoffId={takeoff.id} room={revising ? 1 : TAKEOFF_LIMITS.sheets - ed.saved.sheets.length} one={revising?.name} onAdd={added} />}
          {dialog === "drawings" && (
            <>
              <DialogTitle className="sr-only">Drawings</DialogTitle>
              <div className="flex min-h-0 flex-1 flex-col [&>div>div:first-child]:pr-14">
                <SheetsPanel ed={ed} onAdd={() => setDialog("add")} onRevise={revise} onPick={close} />
              </div>
            </>
          )}
          {dialog === "quantities" && (
            <>
              <DialogTitle className="sr-only">Quantities</DialogTitle>
              <div className="flex min-h-0 flex-1 flex-col [&>div>div:first-child]:pr-14">
                <QuantitiesPanel ed={ed} data={data} onDraw={close} />
              </div>
            </>
          )}
          {dialog === "details" && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await updateTakeoffAction(takeoff.id, details);
                  if (!r.ok) return setMessage({ text: r.message, bad: true });
                  close();
                  router.refresh();
                });
              }}
            >
              <DialogTitle>Takeoff details</DialogTitle>
              <PlanDetailsFields value={details} onChange={setDetails} links={links} error={message?.text} />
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
          {dialog === "delete" && (
            <div className="flex flex-col gap-4">
              <div>
                <DialogTitle>Delete this takeoff?</DialogTitle>
                <DialogDescription>
                  {takeoff.name} and its drawings will be gone for good. Lines already on a quote stay there. Marked-up drawings come off draft quotes, and quotes you&apos;ve sent
                  keep their copy.
                </DialogDescription>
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
                      const r = await deleteTakeoffAction(takeoff.id);
                      if (!r.ok) return setMessage({ text: r.message, bad: true });
                      letGo();
                      router.push("/app/takeoffs");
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

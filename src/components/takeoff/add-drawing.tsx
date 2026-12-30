"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { sendDrawingPartAction, startDrawingAction } from "@/app/app/takeoffs/actions";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DRAWING_PART_BYTES, MAX_DRAWING_BYTES, TAKEOFF_LIMITS } from "@/core/takeoff/doc";
import { cn } from "@/lib/utils";
import { openDrawing, remember, type Drawing, type PageSource } from "./drawings";

export type AddedPage = { fileId: string; page: number; w: number; h: number; paper: boolean; name: string };

/** Sends a file in parts small enough for one request each. Returns its id. */
async function upload(takeoffId: string, file: File, progress: (share: number) => void): Promise<string> {
  const start = await startDrawingAction({ takeoffId, name: file.name.slice(0, 200) || "Drawing", bytes: file.size });
  if (!start.ok) throw new Error(start.message);
  const count = Math.ceil(file.size / DRAWING_PART_BYTES);
  for (let i = 0; i < count; i++) {
    const form = new FormData();
    form.set("fileId", start.fileId);
    form.set("index", String(i));
    form.set("part", new File([file.slice(i * DRAWING_PART_BYTES, (i + 1) * DRAWING_PART_BYTES)], "part"));
    const r = await sendDrawingPartAction(form);
    if (!r.ok) throw new Error(r.message);
    progress((i + 1) / count);
  }
  return start.fileId;
}

/** Choose a file, then its pages. `one`: a revised drawing takes the place of one page, so only one is chosen. */
export function AddDrawing({
  takeoffId,
  room,
  one,
  onAdd,
}: {
  takeoffId: string;
  /** How many more pages will fit. */ room: number;
  one?: string;
  onAdd: (pages: AddedPage[]) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [opened, setOpened] = useState<Drawing | null>(null);
  const [chosen, setChosen] = useState<Set<number>>(() => new Set());
  const [state, setState] = useState<{ busy: string; share?: number } | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    if (f.size > MAX_DRAWING_BYTES) return setError(`That file is over ${MAX_DRAWING_BYTES / 1e6} MB. Ask for a smaller PDF, or split it into separate pages.`);
    setState({ busy: "Opening the drawing…" });
    try {
      const d = await openDrawing(f);
      setFile(f);
      setOpened(d);
      const n = one || d.pages > 8 ? 1 : Math.min(d.pages, room);
      setChosen(new Set(Array.from({ length: n }, (_, i) => i + 1)));
    } catch (e) {
      setError((e as Error).message);
    }
    setState(null);
  };

  const add = async () => {
    if (!file || !opened) return;
    setError("");
    setState({ busy: "Uploading…", share: 0 });
    try {
      const fileId = await upload(takeoffId, file, (share) => setState({ busy: "Uploading…", share }));
      remember(fileId, opened);
      const base = file.name.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 180) || "Drawing";
      const pages: AddedPage[] = [];
      for (const n of [...chosen].sort((a, b) => a - b)) {
        const p = await opened.page(n);
        pages.push({ fileId, page: n, w: p.w, h: p.h, paper: p.paper, name: opened.pages > 1 ? `${base}, page ${n}` : base });
      }
      onAdd(pages);
    } catch (e) {
      const message = (e as Error).message;
      setError(/fetch|network|unexpected|digest/i.test(message) ? "The upload didn't finish. Check your connection and try again." : message);
      setState(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-6 pt-6 pr-12">
        <DialogTitle>{one ? "Replace with a revised drawing" : "Add a drawing"}</DialogTitle>
        <DialogDescription>
          {one
            ? `Everything you've measured on ${one} is carried over for you to check.`
            : "The architect's PDF is best, because it stays sharp and its lines can be snapped to. A photo or scan works too."}
        </DialogDescription>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-4">
        {!opened ? (
          <button
            type="button"
            disabled={state !== null}
            onClick={() => input.current?.click()}
            onDragOver={(e) => (e.preventDefault(), setOver(true))}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void pick(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line px-6 py-12 text-center hover:bg-hover",
              over && "border-brand bg-brand/5",
            )}
          >
            {state ? <Loader2 className="size-6 animate-spin text-subtle" /> : <FileUp className="size-6 text-subtle" />}
            <span className="font-medium">{state?.busy ?? "Choose a drawing, or drop it here"}</span>
            <span className="text-[12.5px] text-subtle">PDF, JPEG, PNG or WebP, up to {MAX_DRAWING_BYTES / 1e6} MB</span>
          </button>
        ) : (
          <>
            <p className="mb-3 text-ink-2">
              {opened.pages === 1 ? "One page." : one ? `${opened.pages} pages. Choose the one that replaces it.` : `${opened.pages} pages. Choose the ones you'll measure from.`}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: Math.min(opened.pages, 60) }, (_, i) => i + 1).map((n) => (
                <Thumb
                  key={n}
                  drawing={opened}
                  n={n}
                  on={chosen.has(n)}
                  onClick={() =>
                    setChosen((had) => {
                      if (one) return new Set([n]);
                      const next = new Set(had);
                      if (!next.delete(n) && next.size < room) next.add(n);
                      return next;
                    })
                  }
                />
              ))}
            </div>
            {opened.pages > 60 && <p className="mt-3 text-[12.5px] text-subtle">Showing the first 60 pages. For later ones, split the PDF first.</p>}
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Drawing file"
          onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ""))}
        />
      </div>
      <div className="flex flex-none items-center gap-3 border-t border-hairline px-6 py-3.5">
        {state?.share !== undefined ? (
          <div className="flex flex-1 items-center gap-3" role="status">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.max(4, state.share * 100)}%` }} />
            </div>
            <span className="text-[12.5px] text-subtle tabular">{Math.round(state.share * 100)}%</span>
          </div>
        ) : (
          <p role={error ? "alert" : undefined} className={cn("flex-1 text-[12.5px]", error ? "text-danger" : "text-subtle")}>
            {error || (room < TAKEOFF_LIMITS.sheets && !one && room < 6 ? `Room for ${room} more ${room === 1 ? "page" : "pages"}.` : "Only your company can open it.")}
          </p>
        )}
        {opened && (
          <Button disabled={state !== null || chosen.size === 0} onClick={() => void add()}>
            {one ? "Replace it" : chosen.size === 1 ? "Add 1 page" : `Add ${chosen.size} pages`}
          </Button>
        )}
      </div>
    </div>
  );
}

function Thumb({ drawing, n, on, onClick }: { drawing: Drawing; n: number; on: boolean; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState<PageSource | null>(null);
  useEffect(() => {
    let gone = false;
    let cancel = () => {};
    const canvas = ref.current!;
    // Only pages that have been scrolled to: a set of drawings can run to dozens.
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      void drawing
        .page(n)
        .then((p) => {
          if (gone) return;
          setPage(p);
          const k = 420 / Math.max(p.w, p.h);
          [canvas.width, canvas.height] = [Math.round(p.w * k), Math.round(p.h * k)];
          const job = p.render(canvas, 0, 0, k);
          cancel = job.cancel;
          return job.done;
        })
        .catch(() => {});
    });
    seen.observe(canvas);
    return () => {
      gone = true;
      seen.disconnect();
      cancel();
    };
  }, [drawing, n]);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("flex flex-col gap-1.5 rounded-lg p-1.5 text-left shadow-ring", on ? "bg-brand/10 shadow-[0_0_0_2px_var(--brand)]" : "hover:bg-hover")}
    >
      <span className="flex aspect-[1.41] w-full items-center justify-center overflow-hidden rounded bg-white">
        <canvas ref={ref} className={cn("max-h-full max-w-full object-contain", !page && "opacity-0")} />
      </span>
      <span className="px-1 text-[12px] text-ink-2">Page {n}</span>
    </button>
  );
}

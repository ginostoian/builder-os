"use client";

import { useEffect, useRef, useState } from "react";
import { DoorClosed, DoorOpen, Minus, Plus } from "lucide-react";
import type { Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { cn } from "@/lib/utils";
import type { KitchenStage, StageEvents } from "./three/stage";

/** Can this browser draw 3D? */
function supported() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

const NONE: string[] = [];

/** The 3D view, loaded only when it's shown. `onReady` hands over the stage, for pictures and dropping units in. */
export function StageView({ doc, selected = null, problems = NONE, events, onReady, className, hint }: { doc: PlanDoc; selected?: string | null; problems?: string[]; events?: StageEvents; onReady?: (s: KitchenStage | null) => void; className?: string; hint?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<KitchenStage | null>(null);
  const latest = useRef({ doc, selected, problems, events, onReady });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("right");
  const [views, setViews] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    latest.current = { doc, selected, problems, events, onReady };
  });

  useEffect(() => {
    let gone = false;
    void (async () => {
      if (!supported()) return setState("failed");
      try {
        const { KitchenStage } = await import("./three/stage");
        if (gone || !host.current) return;
        const s = new KitchenStage(host.current, {
          onPick: (id) => latest.current.events?.onPick?.(id),
          onDrag: latest.current.events?.onDrag ? (id: string, to: Pt) => latest.current.events?.onDrag?.(id, to) : undefined,
          onDrop: (cancelled) => latest.current.events?.onDrop?.(cancelled),
          onDouble: (id) => {
            s.toggle(id);
            latest.current.events?.onDouble?.(id);
          },
        });
        stage.current = s;
        s.setDoc(latest.current.doc);
        s.setSelected(latest.current.selected);
        s.setProblems(latest.current.problems);
        setState("ready");
        setViews(s.views().map(({ id, label }) => ({ id, label })));
        latest.current.onReady?.(s);
      } catch {
        if (!gone) setState("failed");
      }
    })();
    return () => {
      gone = true;
      latest.current.onReady?.(null);
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    s.setDoc(doc);
    const next = s.views().map(({ id, label }) => ({ id, label }));
    setViews((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  }, [doc]);
  useEffect(() => stage.current?.setSelected(selected), [selected]);
  useEffect(() => stage.current?.setProblems(problems), [problems]);

  const look = (id: string) => {
    const v = stage.current?.views().find((x) => x.id === id);
    if (v) stage.current!.look(v);
    setView(id);
  };
  const button = "flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink [&_svg]:size-4";
  return (
    <div className={cn("relative size-full overflow-hidden bg-[#e9ecee]", className)}>
      <div ref={host} className="absolute inset-0" role="img" aria-label="The kitchen in 3D. Drag to turn it round." />
      {state === "loading" && <p role="status" className="absolute inset-0 flex items-center justify-center text-[#55534d]">Building your kitchen…</p>}
      {state === "failed" && <p role="alert" className="absolute inset-0 flex items-center justify-center px-8 text-center text-[#55534d]">3D isn&apos;t available in this browser. The plan and the wall views still work.</p>}
      {state === "ready" && (
        <>
          <div className="absolute top-3 left-3 flex max-w-[calc(100%-24px)] gap-0.5 overflow-x-auto rounded-xl bg-card p-1 shadow-pop" role="group" aria-label="Look from">
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => look(v.id)} className={cn("h-8 flex-none rounded-lg px-2.5 text-[12px] font-medium whitespace-nowrap", view === v.id ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover")}>
                {v.label}
              </button>
            ))}
          </div>
          <div className="absolute right-3 bottom-3 flex flex-col gap-0.5 rounded-xl bg-card p-1 shadow-pop">
            <button
              type="button"
              className={cn(button, open && "bg-ink text-on-ink hover:bg-ink hover:text-on-ink")}
              aria-pressed={open}
              aria-label="Open all the doors"
              title={open ? "Shut all the doors" : "Open all the doors"}
              onClick={() => {
                stage.current?.setOpen(!open);
                setOpen(!open);
              }}
            >
              {open ? <DoorOpen /> : <DoorClosed />}
            </button>
            <button type="button" className={button} aria-label="Zoom in" onClick={() => stage.current?.zoom(1.25)}>
              <Plus />
            </button>
            <button type="button" className={button} aria-label="Zoom out" onClick={() => stage.current?.zoom(0.8)}>
              <Minus />
            </button>
          </div>
          {hint && <p className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-80px)] rounded-lg bg-card/90 px-2.5 py-1.5 text-[11.5px] text-ink-2 max-sm:hidden">{hint}</p>}
        </>
      )}
    </div>
  );
}

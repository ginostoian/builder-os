"use client";

import { useEffect, useRef } from "react";
import { grow, inside, type Pt } from "@/core/floorplan/geometry";
import { buildScene, planBounds } from "@/core/floorplan/scene";
import { footprint, outline, corners } from "@/core/kitchen/space";
import { unitType } from "@/core/kitchen/catalogue";
import { ShapesSvg } from "@/components/floorplan/plan-svg";
import { useKitchen, type KitchenEditor } from "./editor";
import { useSize } from "./use-size";

/** The plan from above, where units can be dragged. */
export function KitchenPlanView({ ed, problems }: { ed: KitchenEditor; problems: string[] }) {
  useKitchen(ed);
  const ref = useRef<HTMLDivElement>(null);
  const size = useSize(ref);
  const drag = useRef<{ id: string; grab: Pt; x: number; y: number; on: boolean } | null>(null);
  const toPlan = (x: number, y: number): Pt | null => {
    const svg = ref.current?.querySelector("svg");
    const m = svg?.getScreenCTM()?.inverse();
    if (!m) return null;
    const p = new DOMPoint(x, y).matrixTransform(m);
    return { x: p.x, y: p.y };
  };
  useEffect(() => {
    ed.setPointer(toPlan);
    return () => ed.setPointer(null);
  }, [ed]);

  // The frame stays still while something's being dragged.
  const b = planBounds(ed.saved);
  if (!b) return <p className="flex size-full items-center justify-center text-subtle">Draw a room first.</p>;
  const scale = Math.max(b.w / Math.max(160, size.w - 64), b.h / Math.max(160, size.h - 64));
  const box = grow(b, 30 * scale);
  const doc = ed.doc;
  const room = buildScene({ doc, dimensions: true, scale });
  const unit = ed.unit;
  const at = (p: Pt) => {
    const order = (type: string) => (unitType(type).mount === "wall" ? 1 : 0);
    return [...ed.kitchen.units].sort((a, c) => order(c.type) - order(a.type)).find((u) => footprint(u).some((r) => inside(p, corners(u, r))));
  };
  return (
    <div
      ref={ref}
      className="size-full touch-none bg-(--plan-paper) select-none"
      onPointerDown={(e) => {
        const p = toPlan(e.clientX, e.clientY);
        const u = p && (ed.unit && footprint(ed.unit).some((r) => inside(p, corners(ed.unit!, r))) ? ed.unit : at(p));
        ed.select(u?.id ?? null);
        if (!u || !p) return;
        drag.current = { id: u.id, grab: { x: u.x - p.x, y: u.y - p.y }, x: e.clientX, y: e.clientY, on: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return;
        d.on = true;
        const p = toPlan(e.clientX, e.clientY);
        if (p) ed.drag(d.id, { x: p.x + d.grab.x, y: p.y + d.grab.y });
      }}
      onPointerUp={() => {
        if (drag.current?.on) ed.drop();
        drag.current = null;
      }}
      onPointerCancel={() => {
        ed.preview(null);
        drag.current = null;
      }}
    >
      <ShapesSvg
        shapes={[...room, ...ed.kitchen.units.filter((u) => problems.includes(u.id)).map((u) => ({ k: "poly" as const, pts: outlineOf(u), closed: true, stroke: "danger" as const, width: 2.4 * scale })), ...(unit ? [{ k: "poly" as const, pts: outlineOf(unit), closed: true, stroke: "accent" as const, width: 2.4 * scale }] : [])]}
        box={box}
        scale={scale}
        className="size-full"
        title="The kitchen from above"
      />
    </div>
  );
}
const outlineOf = (u: Parameters<typeof outline>[0]) => corners(u, { x: -u.w / 2, y: -u.d / 2, w: u.w, h: u.d });

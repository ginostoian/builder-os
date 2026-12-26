"use client";

import { useEffect, useRef } from "react";
import type { Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { buildScene } from "@/core/floorplan/scene";
import type { Shape } from "@/core/floorplan/shapes";
import type { PlanEditor } from "./editor";
import { paint, readPalette, type Palette } from "./paint";
import type { ToolPointer } from "./tools/types";

const GRIDS = [100, 500, 1_000, 5_000, 10_000];

function drawGrid(ctx: CanvasRenderingContext2D, ed: PlanEditor, pal: Palette) {
  const { x, y, scale } = ed.view;
  const [w, h] = [ed.size.w * scale, ed.size.h * scale];
  const small = GRIDS.findIndex((g) => g / scale >= 9);
  for (const [step, colour] of [[GRIDS[small], pal.grid], [GRIDS[small + 2], pal.grid2]] as const) {
    if (!step) continue;
    ctx.beginPath();
    for (let gx = Math.ceil(x / step) * step; gx < x + w; gx += step) (ctx.moveTo(gx, y), ctx.lineTo(gx, y + h));
    for (let gy = Math.ceil(y / step) * step; gy < y + h; gy += step) (ctx.moveTo(x, gy), ctx.lineTo(x + w, gy));
    ctx.strokeStyle = colour;
    ctx.lineWidth = scale;
    ctx.setLineDash([]);
    ctx.stroke();
  }
}

/** Typing in a box, or a dialog or menu being open, means keys aren't for the canvas. */
const busyElsewhere = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches("input:not([type=checkbox]), textarea, select, [contenteditable=true]") || Boolean(t.closest("[role=dialog], [role=menu]")));

/** The drawing surface: draws the plan, and turns mouse, touch and keyboard into tool events. */
export function PlanCanvas({ ed }: { ed: PlanEditor }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const font = getComputedStyle(canvas).fontFamily;
    let pal = readPalette(canvas);
    let frame = 0;
    let scene: { doc: PlanDoc; scale: number; dimensions: boolean; shapes: Shape[] } | null = null;

    const draw = () => {
      frame = 0;
      const { doc, view, size, options } = ed;
      const dpr = window.devicePixelRatio || 1;
      const [w, h] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = pal.paper;
      ctx.fillRect(0, 0, w, h);
      const k = dpr / view.scale;
      ctx.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
      drawGrid(ctx, ed, pal);
      if (!scene || scene.doc !== doc || scene.scale !== view.scale || scene.dimensions !== options.dimensions)
        scene = { doc, scale: view.scale, dimensions: options.dimensions, shapes: buildScene({ doc, rooms: ed.rooms, dimensions: options.dimensions, scale: view.scale }) };
      paint(ctx, scene.shapes, pal, view.scale, font);
      paint(ctx, ed.tool.overlay?.() ?? [], pal, view.scale, font);
      canvas.style.cursor = panning || space ? (panning ? "grabbing" : "grab") : (ed.tool.cursor?.() ?? "default");
    };
    const redraw = () => {
      frame ||= requestAnimationFrame(draw);
    };

    // ── Pointers ────────────────────────────────────────────────────────────
    const fingers = new Map<number, Pt>();
    let panning: Pt | null = null;
    let pinching = false;
    let space = false;
    let active: number | null = null;
    let last: ToolPointer | null = null;

    const at = (e: MouseEvent): Pt => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const event = (e: PointerEvent | MouseEvent): ToolPointer => (last = { p: ed.toPlan(at(e)), shift: e.shiftKey, alt: e.altKey, touch: "pointerType" in e && e.pointerType === "touch" });

    const down = (e: PointerEvent) => {
      // Finish typing in the panel first, so its change isn't lost.
      if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) document.activeElement.blur();
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      const p = at(e);
      if (e.pointerType === "touch") {
        fingers.set(e.pointerId, p);
        if (fingers.size === 2) {
          // A second finger means zoom: drop whatever the first one had started.
          ed.tool.cancel?.();
          ed.preview(null);
          active = null;
          panning = null;
          pinching = true;
        }
        if (pinching) return;
      }
      if (e.button === 1 || space || ed.toolId === "pan") {
        e.preventDefault();
        panning = p;
        return redraw();
      }
      if (e.button !== 0) return;
      active = e.pointerId;
      ed.tool.down?.(event(e));
    };
    const move = (e: PointerEvent) => {
      const p = at(e);
      if (pinching && fingers.has(e.pointerId)) {
        const before = [...fingers.values()];
        fingers.set(e.pointerId, p);
        const after = [...fingers.values()];
        if (before.length < 2) return;
        const mid = (f: Pt[]) => ({ x: (f[0].x + f[1].x) / 2, y: (f[0].y + f[1].y) / 2 });
        const gap = (f: Pt[]) => Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y) || 1;
        ed.pan(mid(after).x - mid(before).x, mid(after).y - mid(before).y);
        ed.zoom(gap(after) / gap(before), mid(after));
        return;
      }
      if (panning) {
        ed.pan(p.x - panning.x, p.y - panning.y);
        panning = p;
        return;
      }
      if (active !== null && e.pointerId !== active) return;
      ed.tool.move?.(event(e));
    };
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (pinching) {
        if (fingers.size === 0) pinching = false;
        return;
      }
      if (panning) {
        panning = null;
        return redraw();
      }
      if (e.pointerId !== active) return;
      active = null;
      if (e.type === "pointercancel") {
        ed.tool.cancel?.();
        ed.preview(null);
      } else ed.tool.up?.(event(e));
    };
    const double = (e: MouseEvent) => ed.tool.double?.(event(e));
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpads scroll in small steps and both ways: that moves the view. Pinching, or a mouse wheel, zooms.
      const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 60);
      const step = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      if (e.ctrlKey || e.metaKey || mouse) ed.zoom(Math.exp(-Math.max(-150, Math.min(150, step)) * (e.ctrlKey && !mouse ? 0.01 : 0.0018)), at(e));
      else ed.pan(-e.deltaX, -e.deltaY);
    };

    // ── Keys ────────────────────────────────────────────────────────────────
    const keyDown = (e: KeyboardEvent) => {
      if (busyElsewhere(e.target) || document.querySelector("[role=dialog][data-state=open]")) return;
      const cmd = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      const used = () => e.preventDefault();
      if (cmd && k === "z") return (used(), e.shiftKey ? ed.redo() : ed.undo());
      if (cmd && k === "y") return (used(), ed.redo());
      if (e.key === " " && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
        space = true;
        used();
        return redraw();
      }
      // Buttons and links keep Enter for themselves.
      if (e.key === "Enter" && e.target instanceof HTMLElement && e.target !== canvas && e.target.closest("button, a")) return;
      if (ed.tool.key?.(e)) return used();
      if (e.key === "Escape") {
        if (ed.tool.busy?.() && ed.toolId !== "place") {
          ed.tool.cancel?.();
          return ed.changed();
        }
        if (ed.toolId !== "select") return ed.setTool("select");
        return ed.select([]);
      }
      if (cmd || e.altKey) return;
      if (k === "+" || k === "=") return ed.zoom(1.25);
      if (k === "-") return ed.zoom(0.8);
      if (k === "0") return ed.fit();
      const tool = ed.shortcuts[k];
      if (tool) ed.setTool(tool);
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === " ") {
        space = false;
        redraw();
      }
      // Shift and Alt change what a drag does, without the mouse moving.
      if (last && active !== null && (e.key === "Shift" || e.key === "Alt")) ed.tool.move?.({ ...last, shift: e.shiftKey, alt: e.altKey });
    };

    // ── Set up ──────────────────────────────────────────────────────────────
    let sized = false;
    const resize = new ResizeObserver(([entry]) => {
      ed.size = { w: entry.contentRect.width, h: entry.contentRect.height };
      if (!sized && ed.size.w > 0) {
        sized = true;
        ed.fit();
      } else if (last && (ed.selection.length || ed.room)) {
        // The details panel has just taken some of the screen: keep what was tapped in sight.
        const y = ed.toScreen(last.p).y;
        const limit = ed.size.h - 110;
        if (y > limit) ed.pan(0, limit - y);
      }
      redraw();
    });
    resize.observe(canvas);
    const theme = new MutationObserver(() => {
      pal = readPalette(canvas);
      redraw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const stop = ed.subscribe(redraw);
    const abort = new AbortController();
    const on = { signal: abort.signal };
    canvas.addEventListener("pointerdown", down, on);
    canvas.addEventListener("pointermove", move, on);
    canvas.addEventListener("pointerup", up, on);
    canvas.addEventListener("pointercancel", up, on);
    canvas.addEventListener("dblclick", double, on);
    // Otherwise the browser follows a tap with a click, which can land in the panel that has just opened there.
    canvas.addEventListener("touchend", (e) => e.preventDefault(), { ...on, passive: false });
    canvas.addEventListener("wheel", wheel, { ...on, passive: false });
    window.addEventListener("keydown", keyDown, on);
    window.addEventListener("keyup", keyUp, on);
    window.addEventListener("blur", () => void (space = false), on);
    redraw();
    return () => {
      abort.abort();
      stop();
      resize.disconnect();
      theme.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ed]);

  return (
    <canvas
      ref={ref}
      tabIndex={0}
      data-plan-canvas
      role="application"
      aria-label="Floor plan. Use the panels to add things and change sizes. Arrow keys move what's selected."
      className="absolute inset-0 size-full touch-none outline-none select-none focus-visible:shadow-[inset_0_0_0_2px_var(--ink)]"
    />
  );
}

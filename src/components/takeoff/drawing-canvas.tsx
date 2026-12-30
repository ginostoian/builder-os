"use client";

import { useEffect, useRef } from "react";
import type { Pt } from "@/core/floorplan/geometry";
import type { PageSource, RenderJob } from "./drawings";
import type { TakeoffEditor } from "./editor";
import { NEW_INK, OLD_INK, colourOf, paintOverlay, paintSheet, tint } from "./paint";
import type { ToolId, ToolPointer } from "./tools";

export const SHORTCUTS: Record<string, ToolId> = { v: "select", a: "area", w: "wall", l: "line", c: "count", x: "cut", m: "ruler", s: "scale" };

const busyElsewhere = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.matches("input:not([type=checkbox]), textarea, select, [contenteditable=true]") || Boolean(t.closest("[role=dialog], [role=menu]")));

/**
 * One drawing kept sharp: a picture of the whole page, always ready, and a crisp picture of just what's on
 * screen that's redrawn when the view settles.
 */
class Layer {
  private whole: { canvas: HTMLCanvasElement; k: number } | null = null;
  private crisp: { canvas: HTMLCanvasElement; x: number; y: number; k: number } | null = null;
  private job: RenderJob | null = null;
  private busy = false;
  private timer = 0;
  private want = "";
  private got = "";
  private stopped = false;

  constructor(
    readonly source: PageSource,
    private readonly ink: string | null,
    private readonly redraw: () => void,
  ) {
    void this.drawWhole();
  }
  private async drawWhole() {
    const k = Math.min(3, 1800 / Math.max(this.source.w, this.source.h));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [Math.ceil(this.source.w * k), Math.ceil(this.source.h * k)];
    this.busy = true;
    try {
      await this.source.render(canvas, 0, 0, k).done;
      if (this.ink) tint(canvas, this.ink);
      this.whole = { canvas, k };
    } catch {
      // The crisp one may still work.
    }
    this.busy = false;
    if (!this.stopped) this.redraw();
  }
  /** Ask for the view on screen, in device pixels. Draws once it's stopped moving. */
  ask(x: number, y: number, k: number, w: number, h: number) {
    if (w < 1 || h < 1) return;
    const want = [x.toFixed(3), y.toFixed(3), k.toFixed(5), w, h].join();
    if (want === this.want) return;
    this.want = want;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.sharpen(x, y, k, w, h, want), this.got ? 120 : 0);
  }
  private async sharpen(x: number, y: number, k: number, w: number, h: number, want: string) {
    if (this.stopped) return;
    if (this.busy) {
      this.job?.cancel();
      this.timer = window.setTimeout(() => void this.sharpen(x, y, k, w, h, want), 40);
      return;
    }
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [w, h];
    this.busy = true;
    this.job = this.source.render(canvas, x, y, k);
    try {
      await this.job.done;
      if (this.ink) tint(canvas, this.ink);
      if (want === this.want) [this.crisp, this.got] = [{ canvas, x, y, k }, want];
    } catch {
      // Cancelled because the view moved again.
    }
    this.busy = false;
    this.job = null;
    if (!this.stopped) this.redraw();
  }
  get ready() {
    return this.whole !== null || this.crisp !== null;
  }
  /** `ctx` is in device pixels; `x, y, k` say where the page is. */
  paint(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
    ctx.imageSmoothingEnabled = true;
    if (this.crisp && this.crisp.k === k && this.got === this.want) return ctx.drawImage(this.crisp.canvas, Math.round((this.crisp.x - x) * k), Math.round((this.crisp.y - y) * k));
    if (this.whole) ctx.drawImage(this.whole.canvas, -x * k, -y * k, this.source.w * k, this.source.h * k);
    if (this.crisp) {
      const s = k / this.crisp.k;
      ctx.drawImage(this.crisp.canvas, (this.crisp.x - x) * k, (this.crisp.y - y) * k, this.crisp.canvas.width * s, this.crisp.canvas.height * s);
    }
  }
  stop() {
    this.stopped = true;
    window.clearTimeout(this.timer);
    this.job?.cancel();
  }
}

/** The drawing with measurements over it. Turns mouse, touch and keyboard into tool events. */
export function DrawingCanvas({ ed }: { ed: TakeoffEditor }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const font = getComputedStyle(canvas).fontFamily;
    let frame = 0;
    const layers = new Map<string, Layer>();
    const layer = (key: string, source: PageSource, ink: string | null) => {
      let l = layers.get(key);
      if (!l || l.source !== source) {
        l?.stop();
        l = new Layer(source, ink, redraw);
        layers.set(key, l);
      }
      return l;
    };

    const draw = () => {
      frame = 0;
      const { view, size, sheet } = ed;
      const dpr = window.devicePixelRatio || 1;
      const [w, h] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      canvas.style.cursor = panning || space ? (panning ? "grabbing" : "grab") : (ed.tool.cursor?.() ?? "default");
      if (!sheet) return;
      const k = view.k * dpr;
      const paper = { x: -view.x * k, y: -view.y * k, w: sheet.w * k, h: sheet.h * k };
      ctx.fillStyle = "#fff";
      ctx.fillRect(paper.x, paper.y, paper.w, paper.h);
      const used = new Set<string>();
      const show = (page: { fileId: string; page: number }, ink: string | null, t?: { a: number; b: number; x: number; y: number }) => {
        const got = ed.page(page);
        if (!got || "failed" in got) return;
        const key = `${page.fileId}:${page.page}:${ink ?? ""}`;
        used.add(key);
        const l = layer(key, got.source, ink);
        ctx.save();
        ctx.beginPath();
        ctx.rect(paper.x, paper.y, paper.w, paper.h);
        ctx.clip();
        if (ink) ctx.globalCompositeOperation = "multiply";
        if (!t) {
          l.ask(view.x, view.y, k, w, h);
          l.paint(ctx, view.x, view.y, k);
        } else if (t.b === 0 && t.a > 0) {
          // Moved or resized but not turned: it can be drawn sharply too.
          const [ox, oy, ok] = [(view.x - t.x) / t.a, (view.y - t.y) / t.a, k * t.a];
          l.ask(ox, oy, ok, w, h);
          l.paint(ctx, ox, oy, ok);
        } else {
          ctx.setTransform(t.a * k, t.b * k, -t.b * k, t.a * k, (t.x - view.x) * k, (t.y - view.y) * k);
          l.paint(ctx, 0, 0, 1);
        }
        ctx.restore();
      };
      const comparing = Boolean(sheet.prev) && (ed.options.compare || ed.toolId === "align");
      if (comparing) show(sheet.prev!, OLD_INK, sheet.prev!.t);
      show(sheet, comparing ? NEW_INK : null);
      for (const [key, l] of layers)
        if (!used.has(key)) {
          l.stop();
          layers.delete(key);
        }
      ctx.strokeStyle = "#0000001f";
      ctx.lineWidth = dpr;
      ctx.strokeRect(paper.x, paper.y, paper.w, paper.h);

      const f = { ctx, x: view.x, y: view.y, k, u: dpr, font };
      const alone = !ed.options.others && ed.item ? { ...ed.doc, items: [ed.item] } : ed.doc;
      paintSheet(f, alone, sheet, { labels: ed.options.labels, chosen: ed.selection, handles: ed.toolId === "select" && !ed.readOnly, faded: ed.toolId !== "select" });
      const o = ed.tool.overlay?.();
      if (o)
        paintOverlay(
          f,
          o,
          sheet,
          ed.item && ed.item.kind === o.kind ? colourOf(ed.item) : "#18181b",
          ed.toolId === "scale" || ed.toolId === "check" || ed.toolId === "ruler" ? ed.toolId : null,
        );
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
    const event = (e: PointerEvent): ToolPointer => (last = { p: ed.toPage(at(e)), shift: e.shiftKey, alt: e.altKey, touch: e.pointerType === "touch" });

    const down = (e: PointerEvent) => {
      // Finish typing in the panel first, so its change isn't lost.
      if (document.activeElement instanceof HTMLElement && document.activeElement !== canvas) document.activeElement.blur();
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      const p = at(e);
      if (e.pointerType === "touch") {
        fingers.set(e.pointerId, p);
        if (fingers.size === 2) {
          // A second finger means zoom. Corners already placed stay.
          if (ed.toolId === "select") ed.tool.cancel?.();
          ed.preview(null);
          active = null;
          panning = null;
          pinching = true;
        }
        if (pinching) return;
      }
      if (e.button === 1 || e.button === 2 || space) {
        e.preventDefault();
        panning = p;
        return redraw();
      }
      if (e.button !== 0 || !ed.sheet) return;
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
      if (ed.sheet) ed.tool.move?.(event(e));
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
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpads scroll in small steps and both ways: that moves the drawing. Pinching, or a mouse wheel, zooms.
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
      // Undo takes back the last corner while something's being traced.
      if (cmd && k === "z") return (used(), e.shiftKey ? ed.redo() : ed.tool.busy?.() && ed.tool.undoPoint ? ed.tool.undoPoint() : ed.undo());
      if (cmd && k === "y") return (used(), ed.redo());
      if (e.key === " " && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
        space = true;
        used();
        return redraw();
      }
      // Buttons and links keep Enter for themselves.
      if (e.key === "Enter" && e.target instanceof HTMLElement && e.target !== canvas && e.target.closest("button, a")) return;
      if (!cmd && ed.tool.key?.(e)) return used();
      if (e.key === "Escape") {
        if (ed.tool.busy?.()) {
          ed.tool.cancel?.();
          return ed.changed();
        }
        if (ed.toolId !== "select") return ed.setTool("select");
        return ed.select(null);
      }
      if (cmd || e.altKey) return;
      if (k === "+" || k === "=") return ed.zoom(1.3);
      if (k === "-") return ed.zoom(1 / 1.3);
      if (k === "0") return ed.fit();
      if (SHORTCUTS[k] && ed.sheet && !ed.readOnly) ed.setTool(SHORTCUTS[k]);
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === " ") {
        space = false;
        redraw();
      }
      if (last && (e.key === "Shift" || e.key === "Alt")) ed.tool.move?.({ ...last, shift: e.shiftKey, alt: e.altKey });
    };

    let sized = false;
    const resize = new ResizeObserver(([entry]) => {
      ed.size = { w: entry.contentRect.width, h: entry.contentRect.height };
      if (!sized && ed.size.w > 0) {
        sized = true;
        ed.fit();
      }
      redraw();
    });
    resize.observe(canvas);
    const stop = ed.subscribe(redraw);
    const abort = new AbortController();
    const on = { signal: abort.signal };
    canvas.addEventListener("pointerdown", down, on);
    canvas.addEventListener("pointermove", move, on);
    canvas.addEventListener("pointerup", up, on);
    canvas.addEventListener("pointercancel", up, on);
    canvas.addEventListener("dblclick", () => ed.tool.double?.(), on);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), on);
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
      for (const l of layers.values()) l.stop();
      cancelAnimationFrame(frame);
    };
  }, [ed]);

  return (
    <canvas
      ref={ref}
      tabIndex={0}
      data-takeoff-canvas
      role="application"
      aria-label="Drawing. Use the tools to measure on it. Everything measured is also listed in the panel."
      className="absolute inset-0 size-full touch-none outline-none select-none focus-visible:shadow-[inset_0_0_0_2px_var(--ink)]"
    />
  );
}

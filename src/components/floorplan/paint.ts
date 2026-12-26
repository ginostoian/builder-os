/** Draws shapes on a canvas. The SVG twin is plan-svg.tsx. */
import type { Shape, Style, Tone } from "@/core/floorplan/shapes";
import { TONE_VAR } from "./tones";

export type Palette = Record<Tone | "grid" | "grid2", string>;

/** The colours for the current theme, read from the page's CSS. */
export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const get = (name: string) => css.getPropertyValue(name).trim() || "#000";
  return { ...(Object.fromEntries(Object.entries(TONE_VAR).map(([tone, name]) => [tone, get(name)])) as Record<Tone, string>), grid: get("--plan-grid"), grid2: get("--plan-grid-2") };
}

const RAD = Math.PI / 180;

function finish(ctx: CanvasRenderingContext2D, s: Style, pal: Palette, scale: number) {
  if (s.fill) {
    ctx.fillStyle = pal[s.fill];
    ctx.fill();
  }
  if (s.stroke) {
    ctx.strokeStyle = pal[s.stroke];
    ctx.lineWidth = Math.max(s.width ?? 0, scale);
    ctx.setLineDash(s.dash ? s.dash.map((d) => Math.max(d, scale * 3)) : []);
    ctx.stroke();
  }
}

/** `scale` is millimetres per pixel; the context is already set up to draw in millimetres. */
export function paint(ctx: CanvasRenderingContext2D, shapes: Shape[], pal: Palette, scale: number, font: string) {
  ctx.lineJoin = "round";
  for (const s of shapes) {
    if (s.k === "group") {
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.r) ctx.rotate(s.r * RAD);
      if (s.flip) ctx.scale(-1, 1);
      paint(ctx, s.shapes, pal, scale, font);
      ctx.restore();
      continue;
    }
    if (s.k === "text") {
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.r) ctx.rotate(s.r * RAD);
      // In pixels from here, so the browser hints the type properly.
      ctx.scale(scale, scale);
      ctx.font = `${s.bold ? 600 : 400} ${s.px}px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (s.halo) {
        ctx.setLineDash([]);
        ctx.strokeStyle = pal.paper;
        ctx.lineWidth = 3;
        ctx.strokeText(s.text, 0, 0);
      }
      ctx.fillStyle = pal[s.tone];
      ctx.fillText(s.text, 0, 0);
      ctx.restore();
      continue;
    }
    ctx.beginPath();
    if (s.k === "rect") ctx.roundRect(s.x, s.y, s.w, s.h, Math.max(0, Math.min(s.r ?? 0, s.w / 2, s.h / 2)));
    else if (s.k === "ellipse") ctx.ellipse(s.x, s.y, Math.max(0, s.rx), Math.max(0, s.ry), 0, 0, Math.PI * 2);
    else if (s.k === "arc") ctx.arc(s.x, s.y, s.r, s.from * RAD, s.to * RAD);
    else {
      s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (s.closed) ctx.closePath();
    }
    finish(ctx, s, pal, scale);
  }
}

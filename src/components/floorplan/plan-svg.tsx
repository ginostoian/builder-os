import type { CSSProperties } from "react";
import type { Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { buildScene, planBounds } from "@/core/floorplan/scene";
import type { Shape, Style, Tone } from "@/core/floorplan/shapes";
import { grow } from "@/core/floorplan/geometry";
import { TONE_VAR } from "./tones";

const paint = (t?: Tone) => (t ? `var(${TONE_VAR[t]})` : "none");
const n = (v: number) => Math.round(v * 10) / 10;
const points = (pts: Pt[]) => pts.map((p) => `${n(p.x)},${n(p.y)}`).join(" ");

function look(s: Style, scale: number) {
  return { fill: paint(s.fill), stroke: paint(s.stroke), strokeWidth: s.stroke ? n(Math.max(s.width ?? 0, scale * 0.6)) : undefined, strokeDasharray: s.dash?.join(" "), strokeLinejoin: "round" as const };
}

function Draw({ s, scale }: { s: Shape; scale: number }) {
  switch (s.k) {
    case "rect":
      return <rect x={n(s.x)} y={n(s.y)} width={n(Math.max(0, s.w))} height={n(Math.max(0, s.h))} rx={s.r ? n(Math.min(s.r, s.w / 2, s.h / 2)) : undefined} {...look(s, scale)} />;
    case "ellipse":
      return <ellipse cx={n(s.x)} cy={n(s.y)} rx={n(s.rx)} ry={n(s.ry)} {...look(s, scale)} />;
    case "poly":
      return s.closed ? <polygon points={points(s.pts)} {...look(s, scale)} /> : <polyline points={points(s.pts)} {...look(s, scale)} />;
    case "arc": {
      const at = (deg: number) => `${n(s.x + s.r * Math.cos((deg * Math.PI) / 180))} ${n(s.y + s.r * Math.sin((deg * Math.PI) / 180))}`;
      return <path d={`M ${at(s.from)} A ${n(s.r)} ${n(s.r)} 0 ${s.to - s.from > 180 ? 1 : 0} 1 ${at(s.to)}`} {...look(s, scale)} />;
    }
    case "text":
      return (
        <text
          x={n(s.x)} y={n(s.y)} fontSize={n(s.px * scale)} fontWeight={s.bold ? 600 : 400} textAnchor="middle" dominantBaseline="central" fill={paint(s.tone)}
          transform={s.r ? `rotate(${n(s.r)} ${n(s.x)} ${n(s.y)})` : undefined}
          {...(s.halo ? { stroke: paint("paper"), strokeWidth: n(3 * scale), paintOrder: "stroke", strokeLinejoin: "round" as const } : {})}
        >
          {s.text}
        </text>
      );
    case "group":
      return (
        <g transform={`translate(${n(s.x)} ${n(s.y)}) rotate(${n(s.r ?? 0)})${s.flip ? " scale(-1 1)" : ""}`}>
          {s.shapes.map((c, i) => <Draw key={i} s={c} scale={scale} />)}
        </g>
      );
  }
}

/** Any list of shapes as SVG. `scale` is roughly how many millimetres one pixel shows, which sets the size of text and hairlines. */
export function ShapesSvg({ shapes, box, scale, className, style, title }: { shapes: Shape[]; box: { x: number; y: number; w: number; h: number }; scale: number; className?: string; style?: CSSProperties; title?: string }) {
  return (
    <svg viewBox={`${n(box.x)} ${n(box.y)} ${n(Math.max(box.w, 1))} ${n(Math.max(box.h, 1))}`} className={className} style={style} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {shapes.map((s, i) => <Draw key={i} s={s} scale={scale} />)}
    </svg>
  );
}

/** A whole plan, drawn to fit a space about `width` by `height` pixels. Used for thumbnails (`detail` off) and for printing (`detail` on). */
export function PlanSvg({ doc, width, height = width, detail = false, className, title }: { doc: PlanDoc; width: number; height?: number; detail?: boolean; className?: string; title?: string }) {
  const b = planBounds(doc);
  if (!b) return null;
  const pad = detail ? 24 : 4;
  const scale = Math.max(b.w / (width - pad * 2), b.h / (height - pad * 2));
  const box = grow(b, pad * scale);
  const shapes = buildScene({ doc, dimensions: detail, scale });
  return <ShapesSvg shapes={detail ? shapes : shapes.filter((s) => s.k !== "text")} box={box} scale={scale} className={className} title={title} />;
}

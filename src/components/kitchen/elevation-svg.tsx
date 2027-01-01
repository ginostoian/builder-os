/** Front views: one unit for the palette, or a whole wall with its measurements. */
import type { PlanDoc } from "@/core/floorplan/plan";
import { topType, unitType } from "@/core/kitchen/catalogue";
import type { WallView } from "@/core/kitchen/elevation";
import { isTexture, TEXTURES } from "@/core/kitchen/finishes";
import { legOf, panels, type Panel } from "@/core/kitchen/fronts";
import type { Front, Kitchen, Surface, Unit } from "@/core/kitchen/model";
import { worktopBottom, worktopTop } from "@/core/kitchen/space";
import { frontOf, handleOf, hasWorktop, worktopOf } from "@/core/kitchen/tops";

/** One flat colour for a finish: the texture's own colour where it has one. */
export function flat(s: Front | Surface): string {
  return isTexture(s.tex) && !("drawn" in TEXTURES[s.tex]) ? TEXTURES[s.tex].hex : s.colour;
}
const dark = (hex: string) => Number.parseInt(hex.slice(1, 3), 16) * 0.3 + Number.parseInt(hex.slice(3, 5), 16) * 0.59 + Number.parseInt(hex.slice(5, 7), 16) * 0.11 < 95;
const edgeOf = (hex: string) => (dark(hex) ? "rgba(255,255,255,0.34)" : "rgba(20,20,18,0.42)");

function PanelShape({ p, u, k, h }: { p: Panel; u: Unit; k: Kitchen; h: number }) {
  const f = frontOf(k, u);
  const handle = handleOf(k, u);
  const colour = flat(f);
  const line = edgeOf(colour);
  const y = h - p.y - p.h;
  const box = { x: p.x, y, width: p.w, height: p.h };
  const mid = p.x + p.w / 2;
  if (p.kind === "oven" || p.kind === "micro") {
    return (
      <g>
        <rect {...box} fill="#1b1d20" />
        {p.kind === "oven" && <rect x={p.x} y={y} width={p.w} height={90} fill="#c4c7c9" />}
        <rect x={p.x + p.w * 0.12} y={y + (p.kind === "oven" ? 190 : p.h * 0.16)} width={p.w * (p.kind === "oven" ? 0.76 : 0.6)} height={Math.max(10, p.kind === "oven" ? p.h - 270 : p.h * 0.68)} rx={6} fill="#33363a" />
        {p.kind === "oven" && <rect x={p.x + p.w * 0.08} y={y + 120} width={p.w * 0.84} height={16} rx={8} fill="#c4c7c9" />}
      </g>
    );
  }
  if (p.kind === "sink") return <rect {...box} fill="#f5f5f2" stroke="rgba(20,20,18,0.42)" strokeWidth={4} rx={12} />;
  if (p.kind === "open" || p.kind === "wine") {
    const rows = p.kind === "wine" ? Math.round(p.h / 105) : (u.shelves ?? Math.max(1, Math.round(p.h / 330) - 1)) + 1;
    return (
      <g>
        <rect {...box} fill={colour} />
        <rect x={p.x + 14} y={y + 14} width={Math.max(4, p.w - 28)} height={p.h - 28} fill="rgba(20,20,18,0.28)" />
        {Array.from({ length: rows - 1 }, (_, i) => <rect key={i} x={p.x} y={y + (p.h * (i + 1)) / rows - 9} width={p.w} height={18} fill={colour} />)}
      </g>
    );
  }
  const frame = ["shaker", "inframe", "slim"].includes(f.style) || (u.glass && p.kind === "door") ? Math.min(f.style === "slim" ? 32 : 70, p.w * 0.26, p.h * 0.28) : 0;
  const lines = f.style === "groove" ? Math.round(p.w / 90) : f.style === "reeded" ? Math.round(p.w / 24) : 0;
  const across = p.kind !== "door";
  const hx = across ? mid : p.hinge === "r" ? p.x + 38 : p.x + p.w - 38;
  const hy = p.kind === "lift" ? y + p.h - 45 : across ? (p.h > 220 ? y + 62 : y + p.h / 2) : p.grip === "top" ? y + 120 : p.grip === "bottom" ? y + p.h - 120 : y + p.h / 2;
  const style = handle.style === "cup" ? (p.kind === "drawer" || p.kind === "pull" ? "cup" : "knob") : handle.style;
  return (
    <g>
      <rect {...box} fill={colour} stroke={line} strokeWidth={4} />
      {frame > 0 && <rect x={p.x + frame} y={y + frame} width={p.w - frame * 2} height={p.h - frame * 2} fill={u.glass ? "#cddbe0" : "none"} stroke={line} strokeWidth={3} />}
      {Array.from({ length: Math.max(0, lines - 1) }, (_, i) => <line key={i} x1={p.x + (p.w * (i + 1)) / lines} x2={p.x + (p.w * (i + 1)) / lines} y1={y} y2={y + p.h} stroke={line} strokeWidth={2} />)}
      {p.kind !== "fill" &&
        (style === "knob" ? (
          <circle cx={hx} cy={hy} r={15} fill={handle.colour} stroke={line} strokeWidth={2} />
        ) : style === "cup" ? (
          <path d={`M ${hx - 46} ${hy + 12} a 46 30 0 0 1 92 0 z`} fill={handle.colour} stroke={line} strokeWidth={2} />
        ) : style === "channel" ? (
          <rect x={p.x} y={p.grip === "bottom" || p.kind === "lift" ? y + p.h - 24 : y} width={p.w} height={24} fill={handle.colour} />
        ) : style === "push" ? null : across ? (
          <rect x={hx - Math.min(p.w * 0.27, 160)} y={style === "edge" ? y : hy - 6} width={Math.min(p.w * 0.54, 320)} height={12} rx={6} fill={handle.colour} />
        ) : (
          <rect x={hx - 6} y={style === "edge" ? y : p.grip === "top" ? y + 45 : p.grip === "bottom" ? y + p.h - 45 - Math.min(p.h * 0.4, 192) : hy - 96} width={12} height={Math.min(p.h * 0.4, 192)} rx={6} fill={handle.colour} />
        ))}
    </g>
  );
}

/** The front of one unit, from its top left corner. */
export function UnitFront({ u, k }: { u: Unit; k: Kitchen }) {
  const t = unitType(u.type);
  const { w, h } = u;
  const steel = "#c4c7c9";
  const body = u.front ? flat(u.front) : undefined;
  const line = "rgba(20,20,18,0.42)";
  if (t.bare) {
    switch (u.type) {
      case "worktop-gap":
        return <rect width={w} height={h} fill="rgba(20,20,18,0.06)" stroke={line} strokeWidth={3} strokeDasharray="22 16" />;
      case "stool":
        return <path d={`M ${w * 0.1} 0 H ${w * 0.9} V 45 H ${w * 0.1} Z M ${w * 0.25} 45 L ${w * 0.1} ${h} M ${w * 0.75} 45 L ${w * 0.9} ${h} M ${w * 0.16} ${h * 0.66} H ${w * 0.84}`} fill="#4a3f36" stroke="#4a3f36" strokeWidth={14} />;
      case "hood":
        return <path d={`M 0 ${h} V ${h - 55} L ${w / 2 - 130} ${h - 240} V 0 H ${w / 2 + 130} V ${h - 240} L ${w} ${h - 55} V ${h} Z`} fill={body ?? steel} stroke={line} strokeWidth={4} />;
      case "range":
        return (
          <g>
            <rect width={w} height={h - 60} fill={body ?? "#33373b"} stroke={line} strokeWidth={4} />
            <rect width={w} height={42} fill={steel} />
            {Array.from({ length: Math.round(w / 130) }, (_, i, n = Math.round(w / 130)) => <circle key={i} cx={(w * (i + 0.5)) / n} cy={95} r={20} fill={steel} />)}
            {Array.from({ length: w >= 900 ? 2 : 1 }, (_, i, n = w >= 900 ? 2 : 1) => (
              <g key={i}>
                <rect x={(w / n) * i + 30} y={170} width={w / n - 60} height={h - 290} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={4} />
                <rect x={(w / n) * i + w / n * 0.2} y={290} width={(w / n) * 0.6} height={h - 530} rx={8} fill="#15171a" />
                <rect x={(w / n) * i + w / n * 0.14} y={205} width={(w / n) * 0.72} height={16} rx={8} fill={steel} />
              </g>
            ))}
          </g>
        );
      case "fridge-free":
      case "fridge-us": {
        const us = u.type === "fridge-us";
        return (
          <g>
            <rect width={w} height={h - 40} rx={10} fill={body ?? steel} stroke={line} strokeWidth={4} />
            {us ? <line x1={w * 0.45} x2={w * 0.45} y1={0} y2={h - 40} stroke={line} strokeWidth={8} /> : <line x1={0} x2={w} y1={h * 0.6} y2={h * 0.6} stroke={line} strokeWidth={8} />}
            {us ? [0.41, 0.49].map((x) => <rect key={x} x={w * x - 8} y={h * 0.3} width={16} height={620} rx={8} fill="#7d8285" />) : [h * 0.35, h * 0.63].map((y) => <rect key={y} x={w - 50} y={y} width={16} height={330} rx={8} fill="#7d8285" />)}
          </g>
        );
      }
      case "washer":
      case "dryer":
      case "dishwasher":
        return (
          <g>
            <rect width={w} height={h} fill={body ?? "#f4f5f5"} stroke={line} strokeWidth={4} />
            <line x1={0} x2={w} y1={115} y2={115} stroke={line} strokeWidth={3} />
            <rect x={w * 0.55} y={35} width={w * 0.2} height={44} rx={4} fill="#2b2d30" />
            {u.type !== "dishwasher" && <circle cx={w / 2} cy={h * 0.54} r={165} fill="#2b2d30" stroke="#b9bcbe" strokeWidth={34} />}
          </g>
        );
      case "wine-cooler":
        return (
          <g>
            <rect width={w} height={h} fill="#1b1d20" />
            {Array.from({ length: 6 }, (_, i) => <rect key={i} x={w * 0.14} y={60 + i * 100} width={w * 0.72} height={12} fill="#a67f4f" />)}
          </g>
        );
      case "shelf":
        return <rect width={w} height={h} fill={flat(u.front ?? k.style.fronts.wall ?? k.style.fronts.base)} stroke={line} strokeWidth={4} />;
      default:
        return <rect width={w} height={h} fill="#ececea" stroke={line} strokeWidth={4} />;
    }
  }
  const colour = flat(frontOf(k, u));
  const ps = panels(u).filter((p) => !p.side);
  return (
    <g>
      <rect width={w} height={h} fill={colour} stroke={edgeOf(colour)} strokeWidth={4} />
      {ps.map((p, i) => <PanelShape key={i} p={p} u={u} k={k} h={h} />)}
    </g>
  );
}

/** A small picture of a unit, scaled with the others so sizes compare. */
export function UnitThumb({ u, k, className }: { u: Unit; k: Kitchen; className?: string }) {
  const t = unitType(u.type);
  const top = hasWorktop(u) && u.type !== "worktop-gap" ? 30 : 0;
  const side = Math.max(u.w, u.h + top + 20, 820) * 1.04;
  return (
    <svg viewBox={`${u.w / 2 - side / 2} ${(u.h - top) / 2 - side / 2} ${side} ${side}`} className={className} aria-hidden>
      <UnitFront u={u} k={k} />
      {top > 0 && <rect x={-12} y={-top} width={u.w + 24} height={top} fill={flat(k.style.worktop)} stroke="rgba(20,20,18,0.35)" strokeWidth={3} />}
      {topType(u.top)?.kind === "sink" && u.top !== "sink-belfast" && <path d={`M ${u.w / 2} ${-top} v -150 a 45 45 0 0 1 90 0 v 40`} fill="none" stroke="#8d9193" strokeWidth={18} />}
      {topType(u.top)?.kind === "sink" && u.top === "sink-belfast" && <path d={`M ${u.w / 2} ${-top} v -150 a 45 45 0 0 1 90 0 v 40`} fill="none" stroke="#8d9193" strokeWidth={18} />}
      {topType(u.top)?.kind === "hob" && <rect x={u.w / 2 - 270} y={-top - 16} width={540} height={16} fill="#1b1d20" />}
      {t.corner === "L" && <line x1={legOf(u)} x2={legOf(u)} y1={0} y2={u.h} stroke="rgba(20,20,18,0.5)" strokeWidth={6} />}
    </svg>
  );
}

// ── A whole wall ─────────────────────────────────────────────────────────────

type Mark = { from: number; to: number };
const round = (n: number) => String(Math.round(n));

/** A row of measurements, such as the width of each unit. */
function Row({ marks, y, px, tick = 7 }: { marks: Mark[]; y: number; px: number; tick?: number }) {
  return (
    <g stroke="var(--plan-line)" strokeWidth={px} fill="none">
      {marks.map((m, i) => (
        <g key={i}>
          <path d={`M ${m.from} ${y} H ${m.to} M ${m.from} ${y - tick * px} v ${tick * 2 * px} M ${m.to} ${y - tick * px} v ${tick * 2 * px}`} />
          <text x={(m.from + m.to) / 2} y={y - 5 * px} fontSize={Math.min(11 * px, (m.to - m.from) * 0.42)} textAnchor="middle" fill="var(--plan-text)" stroke="none">
            {round(m.to - m.from)}
          </text>
        </g>
      ))}
    </g>
  );
}
function Column({ marks, x, px }: { marks: Mark[]; x: number; px: number }) {
  return (
    <g stroke="var(--plan-line)" strokeWidth={px} fill="none">
      {marks.map((m, i) => (
        <g key={i}>
          <path d={`M ${x} ${m.from} V ${m.to} M ${x - 7 * px} ${m.from} h ${14 * px} M ${x - 7 * px} ${m.to} h ${14 * px}`} />
          {Math.abs(m.from - m.to) > 12 * px && (
            <text x={x - 5 * px} y={(m.from + m.to) / 2} fontSize={11 * px} textAnchor="middle" fill="var(--plan-text)" stroke="none" transform={`rotate(-90 ${x - 5 * px} ${(m.from + m.to) / 2})`}>
              {round(Math.abs(m.to - m.from))}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/** Joins sizes into a chain that fills the whole width, gaps included. */
function chain(spans: Mark[], width: number): Mark[] {
  const out: Mark[] = [];
  let at = 0;
  for (const s of spans.sort((a, b) => a.from - b.from)) {
    if (s.from - at > 4) out.push({ from: at, to: s.from });
    if (s.to > at) out.push({ from: Math.max(at, s.from), to: s.to });
    at = Math.max(at, s.to);
  }
  if (width - at > 4) out.push({ from: at, to: width });
  return out;
}

export function WallSvg({ doc, k, view, width = 900, height = 420, numbers, selected, onPick, className }: { doc: PlanDoc; k: Kitchen; view: WallView; width?: number; height?: number; /** Unit id → its number in the list. */ numbers?: Map<string, number>; selected?: string | null; onPick?: (id: string) => void; className?: string }) {
  const H = view.height;
  const pad = { l: 46, r: 46, t: 30, b: 34 };
  const px = Math.max(view.width / (width - pad.l - pad.r), H / (height - pad.t - pad.b));
  const low = view.units.filter((v) => unitType(v.unit.type).mount !== "wall");
  const high = view.units.filter((v) => unitType(v.unit.type).mount === "wall");
  const topAt = (v: (typeof view.units)[number]) => H - v.y - v.unit.h;
  const span = (v: (typeof view.units)[number]): Mark => ({ from: v.x, to: v.x + v.unit.w });
  const working = low.filter((v) => hasWorktop(v.unit));
  const order = [...low, ...high];
  const plinth = k.heights.plinth;
  return (
    <svg viewBox={`${-pad.l * px} ${-pad.t * px} ${view.width + (pad.l + pad.r) * px} ${H + (pad.t + pad.b) * px}`} className={className} role="img" aria-label={`${view.label}, seen from the front`}>
      <rect width={view.width} height={H} fill={view.edge ? k.style.walls : "none"} stroke={view.edge ? "var(--plan-wall)" : "none"} strokeWidth={2 * px} />
      {view.openings.map((o, i) => (
        <g key={i}>
          <rect x={o.x} y={H - o.y - o.h} width={o.w} height={o.h} fill={o.window ? "#dfe9ee" : "#eceae5"} stroke="rgba(20,20,18,0.5)" strokeWidth={2 * px} />
          {o.window && <path d={`M ${o.x + o.w / 2} ${H - o.y - o.h} v ${o.h}`} stroke="rgba(20,20,18,0.35)" strokeWidth={1.5 * px} />}
        </g>
      ))}
      {view.splash.map((s, i) => <rect key={i} x={s.x} y={H - s.y - s.h} width={s.w} height={s.h} fill={flat(k.style.splash.kind === "upstand" ? k.style.worktop : (k.style.splash.surface ?? k.style.worktop))} stroke="rgba(20,20,18,0.3)" strokeWidth={px} />)}
      {low.filter((v) => ["base", "tall"].includes(unitType(v.unit.type).mount)).map((v) => <rect key={v.unit.id} x={v.x} y={H - plinth} width={v.unit.w} height={plinth} fill={k.style.plinth ?? flat(frontOf(k, v.unit))} stroke="rgba(20,20,18,0.3)" strokeWidth={px} />)}
      {order.map((v) => (
        <g key={v.unit.id} transform={`translate(${v.x} ${topAt(v)})`} onClick={onPick && (() => onPick(v.unit.id))} className={onPick && "cursor-pointer"}>
          <UnitFront u={v.unit} k={k} />
          {selected === v.unit.id && <rect width={v.unit.w} height={v.unit.h} fill="none" stroke="var(--brand)" strokeWidth={4 * px} />}
        </g>
      ))}
      {working.map((v) => {
        const w = worktopOf(k, v.unit);
        const y = H - worktopTop(k, v.unit);
        const mid = v.x + v.unit.w / 2;
        const top = topType(v.unit.top);
        return (
          <g key={v.unit.id} pointerEvents="none">
            {v.unit.top === "sink-belfast" ? null : <rect x={v.x} y={y} width={v.unit.w} height={w.t} fill={flat(w)} />}
            <path d={`M ${v.x} ${y} h ${v.unit.w} M ${v.x} ${y + w.t} h ${v.unit.w}`} stroke="rgba(20,20,18,0.4)" strokeWidth={px} />
            {top?.kind === "sink" && <path d={`M ${mid} ${y} v -250 a 60 60 0 0 1 120 0 v 30`} fill="none" stroke={handleOf(k, v.unit).colour} strokeWidth={22} />}
            {top?.kind === "hob" && <rect x={mid - Math.min(top.w, v.unit.w) / 2 + 20} y={y - 14} width={Math.min(top.w, v.unit.w) - 40} height={14} fill="#1b1d20" />}
          </g>
        );
      })}
      {numbers &&
        order.map((v) => {
          const n = numbers.get(v.unit.id);
          if (!n) return null;
          const [cx, cy] = [v.x + v.unit.w / 2, topAt(v) + v.unit.h / 2];
          return (
            <g key={v.unit.id} pointerEvents="none">
              <circle cx={cx} cy={cy} r={9 * px} fill="#fff" stroke="#111110" strokeWidth={px} />
              <text x={cx} y={cy} fontSize={10 * px} textAnchor="middle" dominantBaseline="central" fill="#111110" fontWeight={600}>{n}</text>
            </g>
          );
        })}
      <Row marks={chain(low.map(span), view.width)} y={H + 20 * px} px={px} />
      {high.length > 0 && <Row marks={chain(high.map(span), view.width)} y={-10 * px} px={px} />}
      {working.length > 0 && <Column marks={[{ from: H, to: H - plinth }, { from: H - plinth, to: H - worktopBottom(k) }]} x={-16 * px} px={px} />}
      {working.length > 0 && <Column marks={[{ from: H, to: H - worktopTop(k, working[0].unit) }]} x={-34 * px} px={px} />}
      {high.length > 0 && <Column marks={[{ from: H, to: H - Math.min(...high.map((v) => v.y)) }, { from: H - Math.min(...high.map((v) => v.y)), to: H - Math.max(...high.map((v) => v.y + v.unit.h)) }]} x={view.width + 22 * px} px={px} />}
      {high.length === 0 && view.edge && <Column marks={[{ from: H, to: 0 }]} x={view.width + 22 * px} px={px} />}
    </svg>
  );
}

/**
 * "404" as a floor plan, for the not-found pages: two furnished rooms with a room missing between them. Drawn
 * to one scale (49 units to a metre) in the floor plan editor's colours, so it follows light and dark.
 */
import { cn } from "@/lib/utils";

/** A blocky 4, 250 by 320, whose walls make a room. */
const FOUR = "h84 v138 h82 v-138 h84 v320 h-84 v-98 h-166 z";

function Door({ x, y, leaf, arc }: { x: number; y: number; leaf: string; arc: string }) {
  return (
    <g>
      <path d={`M${x},${y} v44`} stroke="var(--plan-paper)" strokeWidth={13} />
      <path d={leaf} stroke="var(--plan-line)" strokeWidth={3} />
      <path d={arc} stroke="var(--plan-soft)" strokeWidth={1.5} />
    </g>
  );
}

function Window({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x},${y} h48`} stroke="var(--plan-paper)" strokeWidth={13} />
      <rect x={x} y={y - 5} width={48} height={10} fill="var(--plan-fill)" stroke="var(--plan-line)" strokeWidth={1.5} />
      <path d={`M${x},${y} h48`} stroke="var(--plan-line)" strokeWidth={1} />
    </g>
  );
}

function Dimension({ from, to, text }: { from: number; to: number; text: string }) {
  return (
    <g>
      <path d={`M${from},410 H${to} M${from - 5},415 l10,-10 M${to - 5},415 l10,-10 M${from},394 v24 M${to},394 v24`} stroke="var(--plan-soft)" strokeWidth={1.25} />
      <text x={(from + to) / 2} y={432} textAnchor="middle" fontSize={13} fill="var(--plan-muted)" className="max-sm:hidden">
        {text}
      </text>
    </g>
  );
}

export function Plan404({ className }: { className?: string }) {
  return (
    <svg viewBox="20 18 940 424" role="img" aria-label="A floor plan in the shape of the number 404. The middle room is missing." fill="none" className={cn("plan-404 block w-full font-sans", className)}>
      <defs>
        <pattern id="plan404-grid" width="24.5" height="24.5" patternUnits="userSpaceOnUse">
          <path d="M24.5,0 H0 V24.5" stroke="var(--plan-grid)" strokeWidth={1} />
        </pattern>
        <pattern id="plan404-grid-big" width="98" height="98" patternUnits="userSpaceOnUse">
          <path d="M98,0 H0 V98" stroke="var(--plan-grid-2)" strokeWidth={1} />
        </pattern>
        <pattern id="plan404-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0,0 V10" stroke="var(--plan-new)" strokeWidth={1.5} opacity={0.28} />
        </pattern>
      </defs>
      <rect x="-500" y="-500" width="2000" height="1500" fill="url(#plan404-grid)" />
      <rect x="-500" y="-500" width="2000" height="1500" fill="url(#plan404-grid-big)" />

      {/* The two rooms that are there */}
      <g className="p404-in" fill="var(--plan-room)">
        <path d={`M70,50 ${FOUR}`} />
        <path d={`M680,50 ${FOUR}`} />
      </g>
      <g className="p404-in p404-late" stroke="var(--plan-line)" strokeWidth={1.5} fill="var(--plan-fill)">
        {/* Kitchen: worktop, sink, hob, fridge */}
        <rect x="76" y="56" width="28" height="172" />
        <rect x="81" y="72" width="18" height="30" rx="4" />
        <circle cx="90" cy="87" r="2" />
        <rect x="80" y="122" width="20" height="38" rx="2" />
        <circle cx="86" cy="131" r="3.5" />
        <circle cx="95" cy="131" r="3.5" />
        <circle cx="86" cy="150" r="3.5" />
        <circle cx="95" cy="150" r="3.5" />
        <path d="M76,184 h28" />
        <path d="M76,184 l28,44 M104,184 l-28,44" stroke="var(--plan-soft)" />
        {/* Table and four chairs */}
        <rect x="158" y="201" width="14" height="13" rx="3" />
        <rect x="190" y="201" width="14" height="13" rx="3" />
        <rect x="158" y="246" width="14" height="13" rx="3" />
        <rect x="190" y="246" width="14" height="13" rx="3" />
        <rect x="148" y="212" width="66" height="36" rx="3" />
        {/* Double bed */}
        <rect x="244" y="58" width="68" height="96" rx="4" />
        <rect x="249" y="63" width="26" height="17" rx="4" />
        <rect x="281" y="63" width="26" height="17" rx="4" />
        <path d="M244,90 h68" />
        {/* Rug */}
        <rect x="250" y="296" width="46" height="56" rx="2" stroke="var(--plan-soft)" strokeDasharray="4 3" />
        {/* Sofa and coffee table */}
        <rect x="687" y="66" width="38" height="98" rx="6" />
        <path d="M697,76 H725 M697,154 H725 M697,76 V154 M697,115 H725" />
        <rect x="736" y="94" width="18" height="42" rx="3" />
        {/* Bath, toilet, basin */}
        <rect x="886" y="57" width="37" height="82" rx="3" />
        <rect x="891" y="62" width="27" height="72" rx="13" />
        <circle cx="904.5" cy="72" r="2" />
        <rect x="853" y="60" width="9" height="22" rx="2" />
        <ellipse cx="871" cy="71" rx="10" ry="8" />
        <rect x="853" y="100" width="19" height="26" rx="5" />
        <circle cx="860" cy="113" r="2" />
        <path d="M846,156 h38" stroke="var(--plan-wall)" strokeWidth={5} />
        {/* Stairs, going up */}
        <path d="M852,290 h72 M852,302 h72 M852,314 h72 M852,326 h72 M852,338 h72 M852,350 h72" />
        <path d="M888,360 V294 m-6,8 l6,-8 l6,8" />
        {/* Plant */}
        <circle cx="786" cy="242" r="13" />
        <path d="M786,242 m-9,-6 l18,12 m0,-12 l-18,12 M786,231 v22" stroke="var(--plan-soft)" />
      </g>
      <g stroke="var(--plan-wall)" strokeWidth={12} strokeLinecap="square">
        <path d={`M70,50 ${FOUR}`} pathLength={1} className="p404-wall" />
        <path d={`M680,50 ${FOUR}`} pathLength={1} className="p404-wall" />
      </g>
      <g className="p404-in p404-late">
        <Window x={88} y={50} />
        <Window x={254} y={50} />
        <Window x={698} y={50} />
        <Window x={864} y={50} />
        <Door x={320} y={292} leaf="M320,292 h44" arc="M364,292 A44,44 0 0 1 320,336" />
        <Door x={680} y={208} leaf="M680,208 h-44" arc="M636,208 A44,44 0 0 0 680,252" />
        <Dimension from={70} to={320} text="5.1 m" />
        <Dimension from={680} to={930} text="5.1 m" />
      </g>

      {/* The one that isn't: only an outline, in the colour the editor uses for new walls */}
      <g className="p404-in p404-last">
        <path d="M375,50 h250 v320 h-250 z M459,134 v152 h82 v-152 z" fillRule="evenodd" fill="url(#plan404-hatch)" />
        {/* pathLength counts the dashes, so they meet neatly at the corners */}
        <g className="p404-pulse" stroke="var(--plan-new)" strokeWidth={4} strokeDasharray="0.6 0.4" strokeDashoffset={0.3}>
          <rect x="375" y="50" width="250" height="320" pathLength={48} />
          <rect x="459" y="134" width="82" height="152" pathLength={20} />
        </g>
        <Dimension from={375} to={625} text="? m" />
        <g fill="var(--plan-new)" fontWeight={600} textAnchor="middle" className="max-sm:hidden">
          <text x="500" y="207" fontSize={17}>
            Your
          </text>
          <text x="500" y="228" fontSize={17}>
            page?
          </text>
        </g>
      </g>
    </svg>
  );
}

/** The drawing on its sheet, with a title block along the bottom like a real one. */
export function Sheet404({ className }: { className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-(--plan-paper) shadow-ring", className)}>
      <Plan404 />
      <dl className="grid grid-cols-3 border-t border-(--plan-grid-2) text-left text-[12px] sm:text-[13px]">
        {[
          ["Drawing", "No. 404"],
          ["Title", "Page not found"],
          ["Status", "Room missing"],
        ].map(([term, value], i) => (
          <div key={term} className={cn("px-3 py-2.5 sm:px-5 sm:py-3", i > 0 && "border-l border-(--plan-grid-2)")}>
            <dt className="text-[11px] text-(--plan-muted)">{term}</dt>
            <dd className="m-0 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

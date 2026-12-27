import { Check, Plus, Search, ShoppingBasket } from "lucide-react";
import { inkOn } from "@/core/products";
import { company } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

/** Drawn pictures for the example products, so product shots don't pretend to be anyone's real photos. */
const greens = ["#4f6b5c", "#5d7a69", "#6b8876", "#45604f", "#587363"];
const oaks = ["#c79f72", "#b98f61", "#d3ad82", "#bf976a", "#a98156"];
type Art = "floor" | "tile" | "tap" | "radiator" | "lamp" | "door" | "basin" | "handle";
export function ProductArt({ art }: { art: Art }) {
  return (
    <svg viewBox="0 0 200 200" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {art === "floor" && (
        <g>
          <rect width="200" height="200" fill="#b98f61" />
          <g transform="rotate(45 100 100)">
            {Array.from({ length: 9 }, (_, r) =>
              Array.from({ length: 9 }, (_, c) => {
                const x = -100 + c * 48 + r * 16 - 60;
                const y = -60 + r * 48;
                return (
                  <g key={`${r}-${c}`} stroke="#8f6a43" strokeWidth=".7">
                    <rect x={x} y={y - ((c * 16) % 48)} width="16" height="64" fill={oaks[(r * 2 + c) % 5]} />
                    <rect x={x + 16} y={y - ((c * 16) % 48)} width="32" height="16" fill={oaks[(r + c * 3 + 1) % 5]} />
                    <rect x={x + 16} y={y - ((c * 16) % 48) + 16} width="32" height="16" fill={oaks[(r + c + 3) % 5]} />
                    <rect x={x + 16} y={y - ((c * 16) % 48) + 32} width="32" height="16" fill={oaks[(r * 3 + c + 2) % 5]} />
                  </g>
                );
              }),
            )}
          </g>
        </g>
      )}
      {art === "tile" && (
        <g>
          <rect width="200" height="200" fill="#dfe4dc" />
          {Array.from({ length: 25 }, (_, i) => (
            <rect key={i} x={1 + (i % 5) * 40} y={1 + Math.floor(i / 5) * 40} width="38" height="38" rx="1.5" fill={greens[(i * 7 + (i >> 2)) % 5]} />
          ))}
          {Array.from({ length: 25 }, (_, i) => (
            <path key={i} d={`M${4 + (i % 5) * 40} ${20 + Math.floor(i / 5) * 40 + ((i * 5) % 9)} q16 -${6 + (i % 4) * 3} 32 -2`} stroke="#fff" strokeOpacity=".16" strokeWidth="5" fill="none" />
          ))}
        </g>
      )}
      {art === "tap" && (
        <g>
          <rect width="200" height="200" fill="#ece5da" />
          <ellipse cx="104" cy="164" rx="46" ry="7" fill="#d6ccbc" />
          <path d="M92 162 V84 a34 34 0 0 1 68 0 V104" fill="none" stroke="#a97c33" strokeWidth="14" />
          <path d="M89 162 V84 a37 37 0 0 1 37 -37" fill="none" stroke="#dcb468" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="151" y="101" width="18" height="10" rx="2" fill="#8d6526" />
          <rect x="78" y="154" width="28" height="11" rx="3" fill="#8d6526" />
          <rect x="54" y="120" width="34" height="8" rx="4" fill="#b98a3e" />
          <circle cx="54" cy="124" r="9" fill="#a97c33" />
        </g>
      )}
      {art === "radiator" && (
        <g>
          <rect width="200" height="200" fill="#d9dfe0" />
          <rect y="162" width="200" height="38" fill="#c3b9a9" />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i}>
              <rect x={30 + i * 18} y="50" width="13" height="104" rx="6.5" fill="#33393a" />
              <rect x={33 + i * 18} y="56" width="3" height="92" rx="1.5" fill="#6a7375" />
            </g>
          ))}
          <rect x="28" y="62" width="144" height="8" rx="4" fill="#262b2c" />
          <rect x="28" y="134" width="144" height="8" rx="4" fill="#262b2c" />
          <rect x="38" y="152" width="8" height="14" fill="#262b2c" />
          <rect x="154" y="152" width="8" height="14" fill="#262b2c" />
        </g>
      )}
      {art === "lamp" && (
        <g>
          <rect width="200" height="200" fill="#e6d3c5" />
          <circle cx="100" cy="134" r="54" fill="#fff" opacity=".4" />
          <path d="M100 0 V66" stroke="#4a332a" strokeWidth="2" />
          <rect x="93" y="62" width="14" height="13" rx="2" fill="#4a332a" />
          <path d="M94 74 h12 L148 124 H52 Z" fill="#b4532f" />
          <path d="M94 74 h5 L70 124 H52 Z" fill="#cd6f49" />
          <ellipse cx="100" cy="124" rx="48" ry="7" fill="#fff3d9" />
        </g>
      )}
      {art === "door" && (
        <g>
          <rect width="200" height="200" fill="#e9e7e1" />
          <rect y="184" width="200" height="16" fill="#cbbfab" />
          <rect x="54" y="20" width="92" height="164" fill="#d8d3c8" />
          <rect x="59" y="25" width="82" height="159" fill="#2f4a5a" />
          {[33, 82, 131].map((y) => (
            <g key={y}>
              <rect x="68" y={y} width="64" height="42" fill="none" stroke="#1f3442" strokeWidth="2" />
              <rect x="71" y={y + 3} width="58" height="36" fill="#365567" />
            </g>
          ))}
          <circle cx="134" cy="104" r="3.6" fill="#d8ae5c" />
        </g>
      )}
      {art === "basin" && (
        <g>
          <rect width="200" height="200" fill="#dcd8d0" />
          <rect y="140" width="200" height="60" fill="#8f6a47" />
          <rect y="140" width="200" height="5" fill="#a47d58" />
          <path d="M42 98 H158 C156 126 140 140 122 140 H78 C60 140 44 126 42 98 Z" fill="#f7f5f0" />
          <path d="M42 98 H72 C72 122 84 138 92 140 H78 C60 140 44 126 42 98 Z" fill="#e4e0d8" />
          <ellipse cx="100" cy="98" rx="58" ry="9" fill="#cfcac0" />
          <ellipse cx="100" cy="97" rx="52" ry="6" fill="#b5afa4" />
        </g>
      )}
      {art === "handle" && (
        <g>
          <rect width="200" height="200" fill="#38443d" />
          <path d="M100 0 V200" stroke="#26302a" strokeWidth="3" />
          {[84, 116].map((x) => (
            <g key={x}>
              <rect x={x - 4} y="62" width="8" height="78" rx="4" fill="#c79748" />
              <rect x={x - 2.5} y="65" width="2" height="72" rx="1" fill="#edcb8b" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export const demoProducts: { art: Art; name: string; brand: string; price: string; unit?: string; stock: string; options?: number; category: string }[] = [
  { art: "floor", name: "Oak herringbone floor", brand: "Engineered oak, oiled", price: "£51.00", unit: "per m²", stock: "In stock", category: "Floors" },
  { art: "tap", name: "Brass basin tap", brand: "Solid brass", price: "£168.00", stock: "Only 4 left", options: 3, category: "Bathrooms" },
  { art: "tile", name: "Handmade wall tile, moss", brand: "100 x 100 mm", price: "£78.00", unit: "per m²", stock: "In stock", category: "Tiles" },
  { art: "lamp", name: "Clay pendant light", brand: "280 mm", price: "£96.00", stock: "2 to 3 weeks", options: 4, category: "Lighting" },
  { art: "door", name: "Three-panel internal door", brand: "Primed, ready to paint", price: "£234.00", stock: "In stock", options: 5, category: "Doors" },
  { art: "radiator", name: "Column radiator", brand: "Three-column steel", price: "£226.80", stock: "Only 2 left", options: 6, category: "Heating" },
  { art: "basin", name: "Stone countertop basin", brand: "420 mm", price: "", stock: "2 to 3 weeks", category: "Bathrooms" },
  { art: "handle", name: "Brass bar handle", brand: "160 mm centres", price: "£14.40", stock: "In stock", options: 2, category: "Kitchens" },
];

/** A company's public catalogue as a customer sees it, in product shots. */
export function CatalogueScreen() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-[14px] text-ink" style={{ "--shop": company.brandColour, "--on-shop": inkOn(company.brandColour) } as React.CSSProperties}>
      <div className="flex items-center justify-between px-10 py-4">
        <span className="flex items-center gap-3 text-[15px] font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-(--shop) text-xs text-(--on-shop)">HS</span>
          {company.name}
        </span>
        <span className="flex h-10 items-center gap-2 rounded-full bg-card px-4 font-medium shadow-ring">
          <ShoppingBasket className="size-4" strokeWidth={1.7} /> Basket
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-(--shop) px-1.5 text-[11px] font-semibold text-(--on-shop)">3</span>
        </span>
      </div>
      <div className="mx-10 grid flex-none grid-cols-[1.05fr_1fr] overflow-hidden rounded-3xl bg-(--shop) text-(--on-shop)">
        <div className="flex flex-col justify-end gap-2.5 p-9">
          <span className="text-[42px] leading-[1.05] font-semibold tracking-[-0.035em]">Things we fit, and stand behind</span>
          <span className="max-w-[42ch] text-[15px] leading-relaxed opacity-85">Pick what you like, save your basket and send us the code. We&apos;ll put it in your quote.</span>
        </div>
        <div className="grid h-[238px] grid-cols-[1.35fr_1fr] grid-rows-2 gap-2 p-2">
          {(["floor", "tap", "tile"] as const).map((art, i) => (
            <div key={art} className={cn("overflow-hidden rounded-[18px]", i === 0 && "row-span-2")}>
              <ProductArt art={art} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 px-10 pt-5 pb-4">
        {["Everything", "Floors", "Tiles", "Bathrooms", "Doors", "Lighting"].map((c, i) => (
          <span key={c} className={cn("rounded-full px-4 py-2 text-[13.5px] font-medium", i === 0 ? "bg-(--shop) text-(--on-shop)" : "bg-card text-ink-2 shadow-ring")}>
            {c}
          </span>
        ))}
        <span className="ml-auto flex h-9 w-[210px] items-center gap-2 rounded-full bg-card px-3.5 text-subtle shadow-ring">
          <Search className="size-4" /> Search
        </span>
      </div>
      <div className="grid grid-cols-4 gap-x-5 gap-y-6 px-10">
        {demoProducts.map((p, i) => (
          <div key={p.name} className="flex flex-col">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
              <ProductArt art={p.art} />
              {!p.options && (
                <span className={cn("absolute right-2.5 bottom-2.5 flex size-10 items-center justify-center rounded-full shadow-ring", i === 0 ? "bg-(--shop) text-(--on-shop)" : "bg-card")}>
                  {i === 0 ? <Check className="size-4" /> : <Plus className="size-4" />}
                </span>
              )}
            </div>
            <span className="pt-2.5 text-[12px] text-subtle">{p.brand}</span>
            <span className="font-medium">{p.name}</span>
            <span>
              {p.price ? (
                <>
                  <b className="font-semibold tabular">{p.price}</b> <span className="text-[12px] text-ink-2">{[p.unit, "inc. VAT"].filter(Boolean).join(" ")}</span>
                </>
              ) : (
                <span className="text-ink-2">Ask for a price</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

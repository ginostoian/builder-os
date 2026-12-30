import type { SnapshotDrawing } from "@/core/quote-snapshot";

/** A takeoff's marked-up drawings, sent with a quote. Pictures made when it was attached, so there's nothing else in them. */
export function QuoteDrawing({ drawing }: { drawing: SnapshotDrawing }) {
  return drawing.pages.map((p) => (
    <section key={p.key} className="rounded-[14px] bg-card px-6 py-5 shadow-ring print:break-inside-avoid print:shadow-none">
      <h2 className="font-semibold">Drawing: {p.name}</h2>
      <a href={p.url} target="_blank" rel="noreferrer" title="Open it full size" className="my-4 block overflow-hidden rounded-lg bg-white shadow-ring">
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed link to a private file */}
        <img
          src={p.url}
          alt={`${p.name}, with the measured work marked`}
          width={p.w}
          height={p.h}
          loading="lazy"
          className="mx-auto block h-auto max-h-[560px] w-full object-contain"
        />
      </a>
      <p className="text-[11.5px] text-subtle">Shows what was measured for this quote. Tap it to open it full size. Not for building from.</p>
    </section>
  ));
}

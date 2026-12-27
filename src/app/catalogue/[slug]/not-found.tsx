/** Inside a catalogue that does exist: a product that's gone, or a basket code that isn't right. */
export default function CatalogueNotFound() {
  return (
    <div className="mx-auto flex max-w-[460px] flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">We can&apos;t find that</h1>
      <p className="text-ink-2">The product may have been taken off, or the basket code isn&apos;t quite right. Check the link, or press the company&apos;s name at the top to see everything.</p>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, FileText, ImagePlus, LoaderCircle, Plus, Star, Trash2, X } from "lucide-react";
import { addDocAction, addPhotoAction, copyProductAction, deleteProductAction, leadPhotoAction, removeDocAction, removePhotoAction, saveProductAction, type ProductResult } from "@/app/app/products/actions";
import { Panel } from "@/components/app/app-shell";
import { control, Field, SectionHeading } from "@/components/app/form-fields";
import { shrinkPhoto } from "@/components/app/shrink-photo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MAX_FILE_BYTES } from "@/core/files";
import { parsePence } from "@/core/money";
import { catalogueFile, MAX_PRODUCT_DOCS, MAX_PRODUCT_OPTIONS, MAX_PRODUCT_PHOTOS, type ProductDoc, type ProductInput, type ProductPhoto } from "@/core/products";
import { cn } from "@/lib/utils";

type OptionText = { id: string; name: string; price: string; stock: string; sku: string };
const toPounds = (pence: number | null) => (pence === null ? "" : (pence / 100).toFixed(2).replace(/\.00$/, ""));
const NO_CONNECTION = { ok: false as const, message: "That didn't work. Check your connection and try again." };
const UNITS = ["each", "m²", "m", "pack", "box", "set", "roll", "litre"];

const toText = (p: ProductInput) => ({
  name: p.name, category: p.category ?? "", description: p.description, brand: p.brand ?? "", sku: p.sku ?? "", size: p.size ?? "", leadTime: p.leadTime ?? "",
  unit: p.unit, price: toPounds(p.pricePence), stock: p.stock === null ? "" : String(p.stock), optionLabel: p.optionLabel ?? "", featured: p.featured, live: p.live,
  options: p.options.map((o): OptionText => ({ id: o.id, name: o.name, price: toPounds(o.pricePence), stock: o.stock === null ? "" : String(o.stock), sku: o.sku ?? "" })),
});
type Text = ReturnType<typeof toText>;

/** What's typed, as a product; or what's wrong with it. */
function read(t: Text): { ok: true; value: unknown } | { ok: false; field: string; message: string } {
  const money = (s: string) => (s.trim() ? parsePence(s) : null);
  const whole = (s: string) => (s.trim() ? (/^\d{1,7}$/.test(s.replace(/[\s,]/g, "")) ? Number(s.replace(/[\s,]/g, "")) : NaN) : null);
  const bad = (s: string) => s.trim() !== "" && (money(s) === null || money(s)! < 0);
  const or = (s: string) => s.trim() || null;
  if (!t.name.trim()) return { ok: false, field: "name", message: "Give the product a name." };
  if (bad(t.price)) return { ok: false, field: "price", message: "Enter the price in pounds, like 42.50." };
  if (Number.isNaN(whole(t.stock))) return { ok: false, field: "stock", message: "Stock is a whole number." };
  const options = t.options.filter((o) => o.name.trim() || o.price.trim() || o.stock.trim() || o.sku.trim());
  for (const o of options) {
    if (!o.name.trim()) return { ok: false, field: "options", message: "Give each option a name." };
    if (bad(o.price)) return { ok: false, field: "options", message: `Enter the price for ${o.name.trim()} in pounds, like 42.50.` };
    if (Number.isNaN(whole(o.stock))) return { ok: false, field: "options", message: `Stock for ${o.name.trim()} is a whole number.` };
  }
  return {
    ok: true,
    value: {
      name: t.name, category: or(t.category), description: t.description, brand: or(t.brand), sku: or(t.sku), size: or(t.size), leadTime: or(t.leadTime), unit: or(t.unit) ?? "each",
      pricePence: money(t.price), stock: whole(t.stock), featured: t.featured, live: t.live,
      optionLabel: options.length ? or(t.optionLabel) : null,
      options: options.map((o) => ({ id: o.id, name: o.name, pricePence: money(o.price), stock: whole(o.stock), sku: or(o.sku) })),
    },
  };
}

export function ProductEditor({ id, initial, photos: firstPhotos, docs: firstDocs, categories, publicLink, storageOn }: { id: string | null; initial: ProductInput; photos: ProductPhoto[]; docs: ProductDoc[]; categories: string[]; publicLink: string | null; storageOn: boolean }) {
  const router = useRouter();
  const [t, setT] = React.useState(() => toText(initial));
  const [saved, setSaved] = React.useState(() => JSON.stringify(toText(initial)));
  const [photos, setPhotos] = React.useState(firstPhotos);
  const [docs, setDocs] = React.useState(firstDocs);
  const [error, setError] = React.useState<{ field: string; message: string } | null>(null);
  const [fileError, setFileError] = React.useState("");
  const [uploading, setUploading] = React.useState(0);
  const [pending, start] = React.useTransition();
  const dirty = JSON.stringify(t) !== saved;
  const set = <K extends keyof Text>(key: K) => (e: { target: { value: string } }) => setT((x) => ({ ...x, [key]: e.target.value }));
  const setOption = (i: number, patch: Partial<OptionText>) => setT((x) => ({ ...x, options: x.options.map((o, n) => (n === i ? { ...o, ...patch } : o)) }));
  const err = (field: string) => (error?.field === field ? error.message : undefined);

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Saves, and returns the product's id (it may have just been made). */
  const save = async (text: Text): Promise<string | null> => {
    const r = read(text);
    if (!r.ok) {
      setError(r);
      return null;
    }
    const result = await saveProductAction(id, r.value).catch(() => NO_CONNECTION as ProductResult<{ id: string }>);
    if (!result.ok) {
      const field = { pricePence: "price", options: "options" }[result.field ?? ""] ?? result.field ?? "";
      setError({ field, message: result.message });
      return null;
    }
    setError(null);
    setSaved(JSON.stringify(text));
    return result.id;
  };
  const submit = (text = t) =>
    start(async () => {
      const made = await save(text);
      if (made && !id) router.replace(`/app/products/${made}`);
    });

  const addPhotos = async (files: File[]) => {
    if (!id) return;
    setFileError("");
    const room = MAX_PRODUCT_PHOTOS - photos.length;
    if (files.length > room) setFileError(`Up to ${MAX_PRODUCT_PHOTOS} photos for each product.`);
    // One at a time, so they stay in the order they were chosen.
    const list = files.slice(0, room);
    setUploading(list.length);
    for (const file of list) {
      try {
        const form = new FormData();
        form.set("productId", id);
        form.set("file", new File([await shrinkPhoto(file)], "photo.jpg", { type: "image/jpeg" }));
        const r = await addPhotoAction(form);
        if (r.ok) setPhotos(r.photos);
        else setFileError(r.message);
      } catch {
        setFileError("That photo couldn't be added. Check your connection, or try saving it as a JPEG.");
      }
      setUploading((n) => n - 1);
    }
  };
  const addDoc = async (file: File) => {
    if (!id) return;
    setFileError("");
    if (file.size > MAX_FILE_BYTES) return setFileError("That file is over 4 MB. Compress it and try again.");
    setUploading(1);
    const form = new FormData();
    form.set("productId", id);
    form.set("file", file);
    const r = await addDocAction(form).catch(() => NO_CONNECTION as ProductResult<{ docs: ProductDoc[] }>);
    if (r.ok) setDocs(r.docs);
    else setFileError(r.message);
    setUploading(0);
  };
  const photoChange = (run: Promise<ProductResult<{ photos: ProductPhoto[] }>>) => run.then((r) => (r.ok ? setPhotos(r.photos) : setFileError(r.message)), () => setFileError(NO_CONNECTION.message));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="min-h-0 flex-1 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <div className="mx-auto grid max-w-[1080px] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="flex min-w-0 flex-col gap-4">
            <Panel className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Name" required error={err("name")} className="sm:col-span-2">
                <input className={control} value={t.name} onChange={set("name")} maxLength={200} autoFocus={!id} placeholder="Oak herringbone floor" />
              </Field>
              <Field label="Category" hint="Pick one, or type a new one." error={err("category")}>
                <input className={control} value={t.category} onChange={set("category")} maxLength={200} list="product-categories" placeholder="Flooring" />
              </Field>
              <datalist id="product-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <Field label="Brand" error={err("brand")}>
                <input className={control} value={t.brand} onChange={set("brand")} maxLength={200} />
              </Field>
              <Field label="Description" className="sm:col-span-2" error={err("description")}>
                <textarea className={cn(control, "h-28 py-2 leading-relaxed")} value={t.description} onChange={set("description")} maxLength={2_000} placeholder="What it's made of, where it suits, what's included." />
              </Field>
            </Panel>

            <Panel className="flex flex-col gap-4 p-5">
              <SectionHeading title="Price and stock" hint="Both are optional. With no price, people see “Ask for a price”. With no stock number, stock isn't mentioned." />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Price before VAT (£)" error={err("price")}>
                  <input className={cn(control, "tabular")} value={t.price} onChange={set("price")} inputMode="decimal" placeholder="42.50" />
                </Field>
                <Field label="Sold by" error={err("unit")}>
                  <input className={control} value={t.unit} onChange={set("unit")} maxLength={50} list="product-units" />
                </Field>
                <datalist id="product-units">
                  {UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
                {t.options.length === 0 && (
                  <Field label="In stock" error={err("stock")}>
                    <input className={cn(control, "tabular")} value={t.stock} onChange={set("stock")} inputMode="numeric" placeholder="Not counted" />
                  </Field>
                )}
              </div>
            </Panel>

            <Panel className="flex flex-col gap-4 p-5">
              <SectionHeading title="Options" hint="For sizes, colours or finishes. Leave an option's price empty to use the price above." />
              {t.options.length > 0 && (
                <>
                  <Field label="What are they?" className="max-w-[220px]">
                    <input className={control} value={t.optionLabel} onChange={set("optionLabel")} maxLength={50} placeholder="Size, colour, finish" />
                  </Field>
                  <ul className="flex flex-col gap-2.5">
                    <li aria-hidden className="hidden grid-cols-[minmax(0,1fr)_96px_80px_110px_32px] gap-2 text-[12px] text-subtle sm:grid">
                      <span>Name</span>
                      <span>Price (£)</span>
                      <span>Stock</span>
                      <span>Code</span>
                    </li>
                    {t.options.map((o, i) => (
                      <li key={o.id} className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 sm:grid-cols-[minmax(0,1fr)_96px_80px_110px_32px]">
                        <input aria-label={`Option ${i + 1} name`} className={cn(control, "col-span-3 sm:col-span-1")} value={o.name} onChange={(e) => setOption(i, { name: e.target.value })} maxLength={200} placeholder={i === 0 ? "600 mm" : ""} />
                        <input aria-label={`Option ${i + 1} price`} className={cn(control, "col-start-1 row-start-2 tabular sm:col-start-2 sm:row-start-1")} value={o.price} onChange={(e) => setOption(i, { price: e.target.value })} inputMode="decimal" placeholder={t.price || "Price"} />
                        <input aria-label={`Option ${i + 1} stock`} className={cn(control, "tabular")} value={o.stock} onChange={(e) => setOption(i, { stock: e.target.value })} inputMode="numeric" placeholder="Stock" />
                        <input aria-label={`Option ${i + 1} code`} className={control} value={o.sku} onChange={(e) => setOption(i, { sku: e.target.value })} maxLength={50} placeholder="Code" />
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove option ${i + 1}`} className="col-start-4 row-start-1 sm:col-start-5" onClick={() => setT((x) => ({ ...x, options: x.options.filter((_, n) => n !== i) }))}>
                          <X />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {err("options") && <p role="alert" className="text-[12px] text-danger">{err("options")}</p>}
              <div>
                <Button type="button" variant="secondary" disabled={t.options.length >= MAX_PRODUCT_OPTIONS} onClick={() => setT((x) => ({ ...x, options: [...x.options, { id: crypto.randomUUID(), name: "", price: "", stock: "", sku: "" }] }))}>
                  <Plus className="text-ink-2" />
                  Add an option
                </Button>
              </div>
            </Panel>

            <Panel className="grid gap-4 p-5 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <SectionHeading title="Details" hint="Shown on the product's page when filled in." />
              </div>
              <Field label="Size" error={err("size")}>
                <input className={control} value={t.size} onChange={set("size")} maxLength={200} placeholder="90 x 600 mm" />
              </Field>
              <Field label="Product code" error={err("sku")}>
                <input className={control} value={t.sku} onChange={set("sku")} maxLength={50} />
              </Field>
              <Field label="Lead time" error={err("leadTime")}>
                <input className={control} value={t.leadTime} onChange={set("leadTime")} maxLength={200} placeholder="2 to 3 weeks" />
              </Field>
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-4 max-lg:-order-1">
            <Panel className="flex flex-col gap-3 p-5">
              <SectionHeading title="Photos" hint={id ? `Up to ${MAX_PRODUCT_PHOTOS}. The first one is shown in the list.` : "Save the product first, then add its photos."} />
              {id && !storageOn && <p className="text-ink-2">Photo storage isn&apos;t set up yet, so photos can&apos;t be added.</p>}
              {id && storageOn && (
                <ul className="grid grid-cols-3 gap-2">
                  {photos.map((p, i) => (
                    <li key={p.key} className={cn("group relative aspect-square overflow-hidden rounded-lg bg-surface shadow-ring", i === 0 && "col-span-2 row-span-2")}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- from our own /files route */}
                      <img src={catalogueFile(p.thumb) ?? ""} alt={i === 0 ? "Main photo" : `Photo ${i + 1}`} className="size-full object-cover" />
                      <span className="absolute inset-x-1 top-1 flex justify-between">
                        {i > 0 ? (
                          <button type="button" aria-label={`Make photo ${i + 1} the main one`} title="Make this the main photo" onClick={() => photoChange(leadPhotoAction(id, p.key))} className="flex size-6 items-center justify-center rounded-full bg-card/90 text-ink shadow-ring">
                            <Star className="size-3" />
                          </button>
                        ) : (
                          <span />
                        )}
                        <button type="button" aria-label={i === 0 ? "Remove the main photo" : `Remove photo ${i + 1}`} title="Remove" onClick={() => photoChange(removePhotoAction(id, p.key))} className="flex size-6 items-center justify-center rounded-full bg-card/90 text-ink shadow-ring">
                          <X className="size-3" />
                        </button>
                      </span>
                    </li>
                  ))}
                  {photos.length < MAX_PRODUCT_PHOTOS && (
                    <li className={cn("aspect-square", photos.length === 0 && "col-span-3 aspect-[2/1]")}>
                      <label
                        className={cn("flex size-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-center text-[12px] text-ink-2 hover:bg-hover focus-within:border-ink", uploading > 0 && "pointer-events-none")}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          void addPhotos([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
                        }}
                      >
                        {uploading > 0 ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                        {uploading > 0 ? "Adding…" : "Add photos"}
                        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => (void addPhotos([...(e.target.files ?? [])]), (e.target.value = ""))} />
                      </label>
                    </li>
                  )}
                </ul>
              )}
              {fileError && <p role="alert" className="text-[12px] text-danger">{fileError}</p>}
            </Panel>

            <Panel className="flex flex-col gap-3 p-5">
              <SectionHeading title="Showing it" />
              <Check checked={t.live} onChange={(live) => setT((x) => ({ ...x, live }))} label="Show in the catalogue" hint="Leave this off while it's a draft." />
              <Check checked={t.featured} onChange={(featured) => setT((x) => ({ ...x, featured }))} label="Feature it" hint="Featured products come first." />
              {id && publicLink && t.live && !dirty && (
                <a href={publicLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium">
                  See it as a customer <ArrowUpRight className="size-3.5 text-ink-2" />
                </a>
              )}
            </Panel>

            {id && (
              <Panel className="flex flex-col gap-3 p-5">
                <SectionHeading title="Data sheets" hint={`PDFs anyone can open, up to ${MAX_PRODUCT_DOCS}, 4 MB each.`} />
                {docs.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {docs.map((d) => (
                      <li key={d.key} className="flex items-center gap-2">
                        <FileText className="size-4 flex-none text-ink-2" />
                        <a href={catalogueFile(d.key) ?? "#"} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline">
                          {d.name}
                        </a>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${d.name}`} onClick={() => void removeDocAction(id, d.key).then((r) => (r.ok ? setDocs(r.docs) : setFileError(r.message)), () => setFileError(NO_CONNECTION.message))}>
                          <X />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                {storageOn && docs.length < MAX_PRODUCT_DOCS && (
                  <Button asChild variant="secondary" className="self-start">
                    <label className={cn("cursor-pointer", uploading > 0 && "pointer-events-none opacity-50")}>
                      <Plus className="text-ink-2" />
                      Add a PDF
                      <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => (e.target.files?.[0] && void addDoc(e.target.files[0]), (e.target.value = ""))} />
                    </label>
                  </Button>
                )}
              </Panel>
            )}

            {id && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" disabled={pending || dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => start(async () => {
                  const r = await copyProductAction(id).catch(() => NO_CONNECTION as ProductResult<{ id: string }>);
                  if (r.ok) router.push(`/app/products/${r.id}`);
                  else setError({ field: "", message: r.message });
                })}>
                  <Copy className="text-ink-2" />
                  Make a copy
                </Button>
                <DeleteProduct id={id} name={initial.name} onFailed={(message) => setError({ field: "", message })} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-none items-center justify-end gap-3 border-t border-hairline bg-card px-4 py-3 lg:px-6">
        <p role={error ? "alert" : "status"} className={cn("min-w-0 flex-1", error ? "text-danger" : "text-subtle")}>
          {error?.message ?? (dirty ? (id ? "You have changes to save." : "") : id ? "All changes saved." : "")}
        </p>
        <Button type="button" variant="secondary" asChild>
          <Link href="/app/products">{dirty ? "Cancel" : "Back"}</Link>
        </Button>
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? "Saving…" : id ? "Save" : "Save and add photos"}
        </Button>
      </div>
    </form>
  );
}

function Check({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-[12px] text-subtle">{hint}</span>
      </span>
    </label>
  );
}

function DeleteProduct({ id, name, onFailed }: { id: string; name: string; onFailed: (message: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost">
          <Trash2 />
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Delete {name}?</DialogTitle>
        <DialogDescription>Its photos and data sheets go too. Baskets people have already saved keep its name and price. To take it off the catalogue for a while, hide it instead.</DialogDescription>
        <div className="mt-2 flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="secondary">Keep it</Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteProductAction(id).catch(() => NO_CONNECTION);
                if (r.ok) return router.replace("/app/products");
                setOpen(false);
                onFailed(r.message);
              })
            }
          >
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

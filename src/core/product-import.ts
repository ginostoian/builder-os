/**
 * Product catalogue CSV import. The same code previews the file and checks it again before anything is
 * written. Rows with the same name become one product with options, one per row.
 */
import { parseCsv } from "./csv";
import { parsePence } from "./money";
import { EMPTY_PRODUCT, MAX_PRODUCTS, MAX_PRODUCT_OPTIONS, productInput, type ProductInput } from "./products";

export const MAX_PRODUCT_IMPORT_BYTES = 1_000_000;

const COLUMNS = ["name", "category", "price", "description", "brand", "code", "size", "unit", "stock", "lead time", "option"] as const;
type Column = (typeof COLUMNS)[number];

/** Heading names people actually use, lower-cased with spaces and punctuation removed. */
const ALIASES: Record<string, Column> = {
  name: "name", product: "name", productname: "name", item: "name", title: "name",
  category: "category", type: "category", group: "category", range: "category", collection: "category",
  price: "price", priceexvat: "price", unitprice: "price", rate: "price", cost: "price", sellprice: "price",
  description: "description", details: "description", notes: "description", body: "description",
  brand: "brand", make: "brand", manufacturer: "brand", vendor: "brand",
  code: "code", sku: "code", productcode: "code", partnumber: "code", ref: "code", reference: "code",
  size: "size", dimensions: "size", measurements: "size",
  unit: "unit", per: "unit", uom: "unit", soldby: "unit",
  stock: "stock", instock: "stock", qty: "stock", quantity: "stock", stocklevel: "stock",
  leadtime: "lead time", delivery: "lead time", deliverytime: "lead time",
  option: "option", variant: "option", colour: "option", color: "option", finish: "option",
};
/** Columns that also say what the options are. */
const OPTION_LABEL: Record<string, string> = { colour: "Colour", color: "Colour", finish: "Finish" };
const normalise = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");

export type ProductImportRow = { line: number; name: string } & ({ status: "new"; value: ProductInput } | { status: "duplicate" } | { status: "error"; errors: string[] });
export type ProductImportPlan = { ok: false; error: string } | { ok: true; rows: ProductImportRow[]; counts: { new: number; duplicate: number; error: number }; ignoredColumns: string[] };

const FIELD: Record<string, string> = { name: "Name", category: "Category", description: "Description", brand: "Brand", sku: "Code", size: "Size", leadTime: "Lead time", unit: "Unit", options: "Options" };
export const productKey = (name: string) => name.trim().toLowerCase();

/** `newId` makes ids for options. `existing` holds `productKey`s already in the catalogue: those are skipped. */
export function planProductImport(text: string, existing: ReadonlySet<string>, newId: () => string): ProductImportPlan {
  if (text.length > MAX_PRODUCT_IMPORT_BYTES) return { ok: false, error: "The file is over 1 MB. Split it into smaller files." };
  const csv = parseCsv(text, { maxRows: MAX_PRODUCTS * 5 });
  if (!csv.ok) return csv;
  const [header, ...body] = csv.rows;
  if (!header) return { ok: false, error: "The file is empty." };
  const columns = new Map<Column, number>();
  const ignoredColumns: string[] = [];
  let optionLabel = "Option";
  header.forEach((h, i) => {
    const key = normalise(h);
    const col = ALIASES[key];
    if (col && !columns.has(col)) {
      columns.set(col, i);
      if (col === "option") optionLabel = OPTION_LABEL[key] ?? "Option";
    } else if (h.trim()) ignoredColumns.push(h.trim());
  });
  if (!columns.has("name")) return { ok: false, error: "The first row must name the columns, and one of them must be “name”. Download the template to see the layout." };
  if (body.length === 0) return { ok: false, error: "The file has headings but no products." };

  type Read = { line: number; name: string; option: string | null; price: number | null; stock: number | null; errors: string[]; get: (c: Column) => string | null };
  const groups = new Map<string, Read[]>();
  body.forEach((cells, i) => {
    const get = (c: Column) => {
      const at = columns.get(c);
      return (at === undefined ? "" : (cells[at] ?? "").trim()) || null;
    };
    const errors: string[] = [];
    const priceText = get("price");
    const price = priceText === null ? null : parsePence(priceText);
    if (priceText !== null && (price === null || price < 0)) errors.push(`Price "${priceText}" isn't an amount in pounds`);
    const stockText = get("stock");
    const stock = stockText === null ? null : /^\d{1,7}$/.test(stockText.replace(/,/g, "")) ? Number(stockText.replace(/,/g, "")) : NaN;
    if (Number.isNaN(stock)) errors.push(`Stock "${stockText}" isn't a whole number`);
    const name = get("name") ?? "";
    // Rows without a name are each their own problem, not one product.
    const key = name ? productKey(name) : `\u0000${i}`;
    groups.set(key, [...(groups.get(key) ?? []), { line: i + 2, name, option: get("option"), price: price ?? null, stock: Number.isNaN(stock) ? null : stock, errors, get }]);
  });
  if (groups.size > MAX_PRODUCTS) return { ok: false, error: `A catalogue holds up to ${MAX_PRODUCTS.toLocaleString("en-GB")} products.` };

  const rows = [...groups].map(([key, group]): ProductImportRow => {
    const [first] = group;
    const { line, name } = first;
    if (existing.has(key)) return { line, name, status: "duplicate" };
    const errors = group.flatMap((r) => r.errors.map((e) => (group.length > 1 ? `Row ${r.line}: ${e}` : e)));
    const hasOptions = group.some((r) => r.option);
    if (group.length > 1 && group.some((r) => !r.option)) errors.push("The same name is on several rows, so each one needs an option (such as a size or colour)");
    if (group.length > MAX_PRODUCT_OPTIONS) errors.push(`Up to ${MAX_PRODUCT_OPTIONS} options for one product`);
    const text = (c: Column) => group.map((r) => r.get(c)).find((v) => v !== null) ?? null;
    const parsed = productInput.safeParse({
      ...EMPTY_PRODUCT,
      name,
      category: text("category"),
      description: text("description") ?? "",
      brand: text("brand"),
      sku: hasOptions ? null : first.get("code"),
      size: text("size"),
      unit: text("unit") ?? "each",
      leadTime: text("lead time"),
      pricePence: hasOptions ? null : first.price,
      stock: hasOptions ? null : first.stock,
      optionLabel: hasOptions ? optionLabel : null,
      options: hasOptions ? group.slice(0, MAX_PRODUCT_OPTIONS).map((r) => ({ id: newId(), name: r.option ?? "", pricePence: r.price, stock: r.stock, sku: r.get("code") })) : [],
    });
    if (!parsed.success && errors.length === 0) {
      for (const issue of parsed.error.issues) {
        const label = FIELD[String(issue.path[0])] ?? "Price";
        errors.push(issue.code === "too_small" ? `${label} is missing` : issue.code === "too_big" ? `${label} is too long or too big` : `${label}: ${issue.message}`);
      }
    }
    return errors.length || !parsed.success ? { line, name, status: "error", errors: [...new Set(errors)] } : { line, name, status: "new", value: parsed.data };
  });
  const counts = { new: 0, duplicate: 0, error: 0 };
  for (const r of rows) counts[r.status]++;
  return { ok: true, rows, counts, ignoredColumns };
}

export const PRODUCT_TEMPLATE = [
  "name,category,price,description,brand,code,size,unit,stock,lead time,option",
  'Oak herringbone floor,Flooring,42.50,"Engineered oak, brushed and oiled.",,OAK-HB-90,90 x 600 mm,m²,120,In stock,',
  "Brass basin tap,Taps,,Solid brass with a ceramic valve.,,,,each,,2 to 3 weeks,",
  "Column radiator,Radiators,189,Three-column steel radiator.,,RAD-600-W,,each,4,1 week,White 600 mm",
  "Column radiator,Radiators,235,,,RAD-600-B,,each,2,1 week,Black 600 mm",
  "",
].join("\r\n");

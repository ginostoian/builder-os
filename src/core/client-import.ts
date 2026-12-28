/**
 * Client list CSV import. The same code previews the file and checks it again before anything is written.
 * Lists people have kept for years are messy, so only a missing name stops a row: an address, email or phone
 * number that isn't quite right goes in the client's notes, where it isn't lost.
 */
import type { ClientKind } from "./client-kind";
import { parseCsv } from "./csv";
import { TEXT } from "./limits";
import { address, clientInput, email as emailSchema, phone as phoneSchema, type ClientInput } from "./schemas";

export const MAX_CLIENT_IMPORT_ROWS = 2_000;
export const MAX_CLIENT_IMPORT_BYTES = 1_000_000;

type Column = "name" | "first" | "last" | "company" | "email" | "phone" | "line1" | "line2" | "town" | "postcode" | "type" | "source" | "notes";
const ALIASES: Record<string, Column> = {
  name: "name", client: "name", clientname: "name", customer: "name", customername: "name", fullname: "name", contact: "name", contactname: "name", displayname: "name",
  firstname: "first", first: "first", forename: "first", givenname: "first",
  lastname: "last", last: "last", surname: "last", familyname: "last",
  company: "company", companyname: "company", business: "company", businessname: "company", organisation: "company", organization: "company",
  email: "email", emailaddress: "email", mail: "email",
  phone: "phone", phonenumber: "phone", telephone: "phone", tel: "phone", mobile: "phone", mobilenumber: "phone", mobilephone: "phone",
  address: "line1", addressline: "line1", line: "line1", street: "line1", streetaddress: "line1", billingaddress: "line1",
  town: "town", city: "town", towncity: "town", postaltown: "town",
  postcode: "postcode", zip: "postcode", postalcode: "postcode", zipcode: "postcode",
  type: "type", clienttype: "type", kind: "type",
  source: "source", heardaboutus: "source", leadsource: "source",
  notes: "notes", note: "notes", comments: "notes", comment: "notes",
};
const normalise = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");
/** "Address 2" and "Address line 2" lose their number in `normalise`, so look for it first. */
const columnOf = (h: string): Column | undefined => (/^(address|line|street|address line)\s*2$/i.test(h.trim()) ? "line2" : ALIASES[normalise(h)]);

export type ClientImportRow = { line: number; name: string } & ({ status: "new"; value: ClientInput; moved: string[] } | { status: "duplicate" } | { status: "error"; errors: string[] });
export type ClientImportPlan = { ok: false; error: string } | { ok: true; rows: ClientImportRow[]; counts: { new: number; duplicate: number; error: number }; ignoredColumns: string[] };

/** What makes two clients the same: the email address, or the name at the same postcode. */
export function clientKeys(c: { name: string; email?: string | null; postcode?: string | null }): string[] {
  const keys = [`n:${c.name.trim().toLowerCase()}|${(c.postcode ?? "").replace(/\s/g, "").toUpperCase()}`];
  if (c.email) keys.push(`e:${c.email.trim().toLowerCase()}`);
  return keys;
}

const kindOf = (text: string | null, company: boolean): ClientKind => (text ? (/bus|trade|compan|contract|commercial|landlord|developer/i.test(text) ? "business" : "homeowner") : company ? "business" : "homeowner");

export function planClientImport(text: string, existing: ReadonlySet<string>): ClientImportPlan {
  if (text.length > MAX_CLIENT_IMPORT_BYTES) return { ok: false, error: "The file is over 1 MB. Split it into smaller files." };
  const csv = parseCsv(text, { maxRows: MAX_CLIENT_IMPORT_ROWS + 1 });
  if (!csv.ok) return csv;
  const [header, ...body] = csv.rows;
  if (!header) return { ok: false, error: "The file is empty." };
  const columns = new Map<Column, number>();
  const ignoredColumns: string[] = [];
  header.forEach((h, i) => {
    const col = columnOf(h);
    if (col && !columns.has(col)) columns.set(col, i);
    else if (h.trim()) ignoredColumns.push(h.trim());
  });
  if (!["name", "first", "last", "company"].some((c) => columns.has(c as Column))) return { ok: false, error: "The first row must name the columns, and one of them must be “name”. Download the template to see the layout." };
  if (body.length === 0) return { ok: false, error: "The file has headings but no clients." };

  const seen = new Set(existing);
  const rows = body.map((cells, i): ClientImportRow => {
    const line = i + 2;
    const get = (c: Column) => {
      const at = columns.get(c);
      return (at === undefined ? "" : (cells[at] ?? "").trim().replace(/[ \t]+/g, " ")) || null;
    };
    const person = get("name") ?? ([get("first"), get("last")].filter(Boolean).join(" ") || null);
    const company = get("company");
    const name = person ?? company ?? "";
    if (!name) return { line, name: "", status: "error", errors: ["Name is missing"] };
    if (name.length > TEXT.name) return { line, name: name.slice(0, 60), status: "error", errors: ["Name is too long"] };

    const moved: string[] = [];
    const extra: string[] = [];
    const keep = <T>(label: string, value: string | null, parsed: { success: true; data: T } | { success: false }): T | undefined => {
      if (value === null) return undefined;
      if (parsed.success) return parsed.data;
      moved.push(label);
      extra.push(`${label[0].toUpperCase()}${label.slice(1)}: ${value}`);
      return undefined;
    };
    const email = keep("email", get("email"), emailSchema.safeParse(get("email") ?? ""));
    const phone = keep("phone", get("phone"), phoneSchema.safeParse(get("phone") ?? ""));
    const parts = [get("line1"), get("line2"), get("town"), get("postcode")];
    const postcode = parts[3]?.toUpperCase().replace(/\s/g, "").replace(/^(.+)(.{3})$/, "$1 $2");
    const whole = parts.filter(Boolean).join(", ") || null;
    const where = keep("address", whole, address.safeParse({ line1: parts[0] ?? "", ...(parts[1] ? { line2: parts[1] } : {}), town: parts[2] ?? "", postcode: postcode ?? "" }));
    if (person && company) extra.push(`Company: ${company}`);
    const source = get("source");
    if (source && source.length > TEXT.short) extra.push(`Source: ${source}`);
    const notes = [get("notes"), ...extra].filter(Boolean).join("\n");

    const parsed = clientInput.safeParse({
      name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      ...(where ? { address: where } : {}),
      ...(source && source.length <= TEXT.short ? { source } : {}),
      ...(notes ? { notes: notes.slice(0, TEXT.note) } : {}),
      kind: kindOf(get("type"), Boolean(company)),
    });
    if (!parsed.success) return { line, name, status: "error", errors: [...new Set(parsed.error.issues.map((x) => `Check the ${String(x.path[0] ?? "row")}`))] };
    const keys = clientKeys({ name, email, postcode: where?.postcode });
    if (keys.some((k) => seen.has(k))) return { line, name, status: "duplicate" };
    keys.forEach((k) => seen.add(k));
    return { line, name, status: "new", value: parsed.data, moved };
  });
  const counts = { new: 0, duplicate: 0, error: 0 };
  for (const r of rows) counts[r.status]++;
  return { ok: true, rows, counts, ignoredColumns };
}

export const CLIENT_TEMPLATE = [
  "name,email,phone,address,address 2,town,postcode,type,source,notes",
  "Sarah Hale,sarah@example.com,07700 900123,14 Elm Road,,Leeds,LS8 2AB,homeowner,Recommended,Side gate code on request",
  "Northside Lettings,office@example.com,0113 496 0000,2 Mill Lane,Unit 4,York,YO1 7HH,business,,Pays at 30 days",
  "",
].join("\r\n");

/** The details a contract fills in by itself, and the sections it makes from the quote. */

type Def = { label: string; group: "Your company" | "Client" | "Job" | "Price"; /** Where to add it when it's missing. */ fix: "settings" | "client" | "project" | "quote" };
/** Saved contracts refer to these keys: never rename or remove one. */
export const FIELDS = {
  "company.name": { label: "Your company name", group: "Your company", fix: "settings" },
  "company.address": { label: "Your address", group: "Your company", fix: "settings" },
  "company.email": { label: "Your email", group: "Your company", fix: "settings" },
  "company.phone": { label: "Your phone", group: "Your company", fix: "settings" },
  "company.vat": { label: "Your VAT number", group: "Your company", fix: "settings" },
  "company.terms": { label: "Days to pay", group: "Your company", fix: "settings" },
  "client.name": { label: "Client's name", group: "Client", fix: "client" },
  "client.address": { label: "Client's address", group: "Client", fix: "client" },
  "client.email": { label: "Client's email", group: "Client", fix: "client" },
  "client.phone": { label: "Client's phone", group: "Client", fix: "client" },
  "project.name": { label: "Project name", group: "Job", fix: "project" },
  "project.address": { label: "Site address", group: "Job", fix: "project" },
  "project.start": { label: "Start date", group: "Job", fix: "project" },
  "project.end": { label: "Finish date", group: "Job", fix: "project" },
  "quote.ref": { label: "Quote number", group: "Price", fix: "quote" },
  "quote.accepted": { label: "Date the quote was accepted", group: "Price", fix: "quote" },
  "price.net": { label: "Price before VAT", group: "Price", fix: "quote" },
  "price.vat": { label: "VAT", group: "Price", fix: "quote" },
  "price.total": { label: "Total price", group: "Price", fix: "quote" },
} as const satisfies Record<string, Def>;
export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];
export const isFieldKey = (v: unknown): v is FieldKey => typeof v === "string" && Object.hasOwn(FIELDS, v);
export type Values = Record<FieldKey, string | null>;

export const BLOCKS = {
  scope: { label: "The work, from the quote", hint: "Every section and line your client accepted, with prices." },
  payments: { label: "Payment stages, from the quote", hint: "What's paid, and when." },
  cancellation: { label: "14-day right to cancel", hint: "The notice and form homeowners must be given when they sign at home or online." },
} as const;
export type BlockKey = keyof typeof BLOCKS;
export const BLOCK_KEYS = Object.keys(BLOCKS) as BlockKey[];
export const isBlockKey = (v: unknown): v is BlockKey => typeof v === "string" && Object.hasOwn(BLOCKS, v);

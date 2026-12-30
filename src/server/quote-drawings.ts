import "server-only";
import type { QuoteSnapshot } from "@/core/quote-snapshot";
import { privateUrl } from "./storage";

/** A sent quote with links that open its marked-up drawings for the next few hours. The files are private. */
export const withDrawingLinks = (s: QuoteSnapshot): QuoteSnapshot =>
  s.drawings ? { ...s, drawings: s.drawings.map((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, url: privateUrl(p.key) })) })) } : s;

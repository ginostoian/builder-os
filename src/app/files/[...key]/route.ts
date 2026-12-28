import { parseFileKey } from "@/core/files";
import { checkFileLink, getObject } from "@/server/storage";

export const dynamic = "force-dynamic";

/**
 * Stored files (photos, documents, receipts, logos), read from storage and passed on. Everything but logos
 * and product catalogue pictures (both are shown to anyone) needs a signed link that hasn't expired (`privateUrl`): only pages that already checked who's asking hand
 * those out. Browsers may keep the public ones (names are random and
 * never reused) but no copy of anything private.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const file = parseFileKey(key);
  if (!file) return refuse(404);
  const query = new URL(request.url).searchParams;
  const isPublic = file.area === "logo" || file.area === "catalogue";
  if (!isPublic && !checkFileLink(key, query.get("e"), query.get("s"))) return refuse(403);
  const stored = await getObject(key);
  if (!stored.body) return refuse(stored.status === 404 ? 404 : 502);
  return new Response(stored.body, {
    headers: {
      "Content-Type": file.mime,
      ...(stored.length ? { "Content-Length": stored.length } : {}),
      "Content-Disposition": "inline",
      "Cache-Control": isPublic ? "public, max-age=31536000, s-maxage=31536000, immutable" : "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

const refuse = (status: number) => new Response(status === 403 ? "This link has expired. Open the page again for a new one." : "File not available.", { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

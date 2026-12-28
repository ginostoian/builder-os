import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { magnetFile } from "@/core/magnets/magnets";
import { withPlatform } from "@/db";
import { findRequest } from "@/db/magnets";
import { allow, perIp } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

/** One of the files behind someone's link. Only names on that download's own list are ever read. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  const { token, file } = await params;
  if (!(await allow(await perIp("magnet_file", 60, 600)))) return new Response("Too many downloads. Try again in a few minutes.", { status: 429 });
  const req = await withPlatform((tx) => findRequest(tx, token));
  const found = req && magnetFile(req.magnet, file);
  if (!found) return new Response("Not found", { status: 404 });
  const body = await readFile(join(process.cwd(), "downloads", found.file));
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": found.type,
      "Content-Disposition": `attachment; filename="${found.file}"`,
      "Content-Length": String(body.length),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

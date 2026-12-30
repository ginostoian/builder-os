import { getActionSession, withSession } from "@/auth/session";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { getDrawing } from "@/db/takeoffs";
import { hasFeature } from "@/server/plan";
import { getObject } from "@/server/storage";

export const dynamic = "force-dynamic";
/** Long enough for a big drawing on a slow phone. */
export const maxDuration = 120;

/** A takeoff's drawing: its stored parts, joined and streamed. Only for the signed-in company that owns it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getActionSession("read");
  const fileId = id.safeParse((await params).id);
  if (!fileId.success || !can(session.role, "projects.view") || !(await hasFeature("takeoffs"))) return refuse(404);
  const file = await withSession(session, (tx) => getDrawing(tx, session.orgId, fileId.data));
  if (!file?.ready || !file.mime) return refuse(404);

  // Fetch the first part before answering, so a missing file is an error and not an empty drawing.
  const first = await getObject(file.parts[0]);
  if (!first.body) return refuse(502);
  let next = 1;
  let reader = first.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read();
        if (value) return out.enqueue(value);
        if (!done) continue;
        if (next >= file.parts.length) return out.close();
        const part = await getObject(file.parts[next++]);
        if (!part.body) return out.error(new Error("A part of the drawing is missing"));
        reader = part.body.getReader();
      }
    },
    cancel: (reason) => reader.cancel(reason),
  });
  return new Response(body, {
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(file.bytes),
      "Content-Disposition": "inline",
      // A drawing never changes once uploaded. Kept by this person's browser only.
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Robots-Tag": "noindex",
    },
  });
}

const refuse = (status: number) => new Response("Drawing not available.", { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

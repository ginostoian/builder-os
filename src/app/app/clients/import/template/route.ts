import { CLIENT_TEMPLATE } from "@/core/client-import";
import { requirePermission } from "@/auth/session";

/** The CSV template, as a download. */
export async function GET() {
  await requirePermission("clients.manage");
  // The byte-order mark makes Excel read it as UTF-8, so names with accents survive.
  return new Response(`\uFEFF${CLIENT_TEMPLATE}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="builder-os-clients.csv"',
      "Cache-Control": "no-store",
    },
  });
}

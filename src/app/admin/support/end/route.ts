import { redirect } from "next/navigation";
import { id } from "@/core/schemas";
import { endSupport } from "@/auth/support-session";

/** Leave the company being helped (or be put out of it: time's up, or they stopped it). Only clears our cookie. */
export async function GET() {
  const orgId = await endSupport();
  redirect(id.safeParse(orgId).success ? `/admin/companies/${orgId}?left=1` : "/admin");
}

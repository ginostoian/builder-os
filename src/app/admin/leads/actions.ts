"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { deleteLead } from "@/db/magnets";

/** Someone asked us to delete their details. */
export async function deleteLeadAction(form: FormData): Promise<void> {
  await requirePlatformAdmin();
  const id = z.uuid().parse(form.get("id"));
  await withPlatform((tx) => deleteLead(tx, id));
  revalidatePath("/admin/leads");
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { deleteLead } from "@/db/magnets";
import { forgetContact } from "@/server/newsletter";

/** Someone asked us to delete their details. */
export async function deleteLeadAction(form: FormData): Promise<void> {
  await requirePlatformAdmin();
  const id = z.uuid().parse(form.get("id"));
  const email = await withPlatform((tx) => deleteLead(tx, id));
  if (email) await forgetContact(email);
  revalidatePath("/admin/leads");
}

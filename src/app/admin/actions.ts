"use server";

import { revalidatePath } from "next/cache";
import { id } from "@/core/schemas";
import { withPlatform } from "@/db";
import { setComped } from "@/db/billing";
import { platformAccess } from "@/auth/platform-admin";
import { stripe, stripeConfigured } from "@/server/stripe";
import { setUpPlans } from "@/server/stripe-setup";

/** Make a company complimentary Pro, or stop. Website owner's admins only. */
export async function setCompedAction(orgId: string, comped: boolean): Promise<{ ok: boolean; message?: string }> {
  if (!(await platformAccess()).ok) return { ok: false, message: "Not allowed." };
  if (!id.safeParse(orgId).success) return { ok: false, message: "Unknown company." };
  const done = await withPlatform((tx) => setComped(tx, orgId, comped === true));
  revalidatePath("/admin", "layout");
  return done ? { ok: true } : { ok: false, message: "Unknown company." };
}

/** Put our plans' monthly and yearly prices, and the billing page, into Stripe. Safe to repeat. Owner's admins only. */
export async function setUpPlansAction(): Promise<{ ok: boolean; lines: string[] }> {
  if (!(await platformAccess()).ok) return { ok: false, lines: ["Not allowed."] };
  if (!stripeConfigured()) return { ok: false, lines: ["Stripe isn't set up yet: STRIPE_SECRET_KEY is missing in Vercel."] };
  try {
    const { log, portalId } = await setUpPlans(stripe(), process.env.STRIPE_PORTAL_CONFIGURATION?.trim());
    if (!process.env.STRIPE_PORTAL_CONFIGURATION) log.push(`One more thing: in Vercel, set STRIPE_PORTAL_CONFIGURATION to ${portalId}, so companies can switch between monthly and yearly.`);
    revalidatePath("/admin", "layout");
    return { ok: true, lines: log };
  } catch (error) {
    console.error("Couldn't set up the plans in Stripe", error);
    return { ok: false, lines: [error instanceof Error ? `Stripe said: ${error.message}` : "That didn't work. Try again."] };
  }
}

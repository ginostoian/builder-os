/** Opening a shared kitchen, and telling the company when someone replies. */
import "server-only";
import { cache } from "react";
import { findKitchen, withTenant } from "@/db";
import { kitchenCompany, sharedKitchen } from "@/db/kitchens";
import { enquiryAlertContext } from "@/db/pipeline";
import { emailConfigured, sendEmail } from "./email";
import { appOrigin } from "./origin";

/** What someone with the link may see, or null. Read once per request. */
export const openKitchen = cache(async (token: string) => {
  const found = await findKitchen(token);
  if (!found) return null;
  return withTenant(found.orgId, async (tx) => {
    const kitchen = await sharedKitchen(tx, found.orgId, found.planId);
    const company = await kitchenCompany(tx, found.orgId);
    return kitchen && company ? { ...kitchen, company } : null;
  });
});

export async function alertKitchen(orgId: string, f: { title: string; body: string; href: string; kitchen: string }): Promise<void> {
  if (!emailConfigured()) return;
  const ctx = await withTenant(orgId, (tx) => enquiryAlertContext(tx, orgId));
  if (ctx.to.length === 0) return;
  await sendEmail({
    to: ctx.to,
    subject: f.title,
    fromName: "Builder OS",
    content: {
      company: { name: ctx.company, brandColour: ctx.brandColour },
      preheader: f.body.slice(0, 120),
      heading: f.title,
      paragraphs: f.body.split("\n").filter(Boolean).slice(0, 30),
      details: [["Kitchen", f.kitchen]],
      button: { label: "See the reply", href: `${await appOrigin()}${f.href}` },
      footer: "You're getting this because you're an admin or in the office, and this kitchen is shared with a link.",
    },
  });
}

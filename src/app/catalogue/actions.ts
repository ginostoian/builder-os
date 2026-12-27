"use server";

import { after } from "next/server";
import { BASKET_FLOOD_LIMIT, saveBasketInput } from "@/core/products";
import { findCatalogue, withTenant } from "@/db";
import { ProductError, publicBasket, recentBaskets, saveBasket } from "@/db/products";
import { alertBasket, catalogueLimited } from "@/server/catalogue";
import { allow, checkFormToken, looksLikeSpam, perIp } from "@/server/rate-limit";

export type SaveBasketResult = { ok: true; code: string } | { ok: false; message: string; reload?: boolean };

const FIELDS: Record<string, string> = { email: "Check your email address.", phone: "Check your phone number.", name: "Check your name.", note: "Your note is too long." };

/**
 * Save what somebody picked, and give them its code. Open to anyone, so: the form carries the signed time it
 * was served, a hidden field must stay empty, and there are limits per person and per company.
 */
export async function saveBasketAction(slug: string, input: unknown): Promise<SaveBasketResult> {
  const parsed = saveBasketInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: FIELDS[String(parsed.error.issues[0]?.path[0])] ?? "Something in your basket isn't right. Reload the page and try again." };
  const { formToken, website, ...d } = parsed.data;
  const form = checkFormToken(`catalogue:${slug}`, formToken);
  if (form === "too_fast") return { ok: false, message: "That was quick! Wait a couple of seconds, then press save again." };
  if (form !== "ok") return { ok: false, message: "This page has been open a while. We've refreshed it, so press save again in a few seconds.", reload: true };
  if (website || looksLikeSpam(d.name, d.note)) return { ok: false, message: "That couldn't be saved. If your note has links in it, take them out and try again." };
  if (!(await allow(await perIp("basket_ip", 10, 600), await perIp("basket_ip_day", 60, 86_400)))) return { ok: false, message: "You've saved a lot of baskets in a short time. Please try again later." };
  const orgId = await findCatalogue(slug);
  if (!orgId) return { ok: false, message: "This catalogue isn't open at the moment." };
  try {
    const saved = await withTenant(orgId, async (tx) => {
      if ((await recentBaskets(tx, orgId, 10)) >= BASKET_FLOOD_LIMIT) return null;
      const basket = await saveBasket(tx, orgId, d, await catalogueLimited(tx, orgId));
      return { ...basket, content: (await publicBasket(tx, orgId, basket.code))!.content };
    });
    if (!saved) return { ok: false, message: "Lots of people are saving baskets right now. Please try again in a few minutes." };
    after(() => alertBasket(orgId, saved, d).catch(() => undefined));
    return { ok: true, code: saved.code };
  } catch (error) {
    if (error instanceof ProductError) return { ok: false, message: "These products aren't in the catalogue any more. Reload the page to see what is." };
    throw error;
  }
}

/**
 * Detailed usage: which areas of the app people use, on what size of screen and at what times, and usage by
 * named person in the owner admin. The privacy policy promises admins an email before a change like this, so
 * it's off until USAGE_DETAIL_FROM is set to the date it starts. The privacy page's wording follows it.
 */
import "server-only";
import { isoDate } from "@/core/schemas";
import { ukToday } from "@/core/payment-plan";

export function usageDetailFrom(): string | null {
  const parsed = isoDate.safeParse(process.env.USAGE_DETAIL_FROM?.trim());
  return parsed.success ? parsed.data : null;
}

export function usageDetailOn(today = ukToday()): boolean {
  const from = usageDetailFrom();
  return from !== null && today >= from;
}

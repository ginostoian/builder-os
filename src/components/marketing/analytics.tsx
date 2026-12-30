"use client";

import { Analytics } from "@vercel/analytics/next";

/** Browser settings that ask sites not to follow you. We take either as "don't count me". */
const optedOut = () => navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/**
 * What's sent for each page view: the address, without anything after the "?" except campaign tags. Website
 * pages only, because the app, portals and other private links have secrets in their addresses.
 */
export function cleanView<T extends { url: string }>(event: T): T | null {
  const url = new URL(event.url);
  if (/^\/(app|m|admin|api|portal|q|book|enquire|estimate|unsubscribe|free|files|catalogue|sign-in|sign-up|select-company)(\/|$)/.test(url.pathname)) return null;
  for (const k of [...url.searchParams.keys()]) if (!k.startsWith("utm_")) url.searchParams.delete(k);
  url.hash = "";
  return { ...event, url: url.toString() };
}

/** Counts visits to the website (Vercel Web Analytics, no cookies). Turned on in the Vercel dashboard. */
export const SiteAnalytics = () => <Analytics beforeSend={(e) => (optedOut() ? null : cleanView(e))} />;

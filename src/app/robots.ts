import type { MetadataRoute } from "next";
import { absoluteUrl, SITE_URL } from "@/lib/seo";

/**
 * /robots.txt: crawl the website, not the app. Private links (portals, quotes, bookings and so on)
 * aren't listed, on purpose: a crawler that's kept out can't read their "noindex", and could still list a link
 * it found somewhere. They say noindex in the page and in a header (next.config.ts). Preview deployments ask not to be crawled at all.
 */
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app$", "/app/", "/m$", "/m/", "/admin", "/api/", "/select-company", "/design-guidelines", "/site-sw.js"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_URL,
  };
}

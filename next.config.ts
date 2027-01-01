import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Security headers on every response. Pages can't be framed by other sites (clickjacking), except the
 * web enquiry form and the cost estimator, which companies embed on their own websites. Browsers get HTTPS only, no MIME
 * sniffing, a minimal referrer, and no camera, microphone or payment APIs; location stays available to
 * our own pages (the site app's check-in).
 */
const common = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];
/**
 * The public pages are built once and shared, so they can't carry a per-visit code: they allow inline scripts,
 * but scripts, connections and forms only to ourselves. Signed-in pages get a stricter policy in src/proxy.ts.
 */
const dev = process.env.NODE_ENV === "development";
const csp = (frameAncestors: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "form-action 'self' https://checkout.stripe.com",
    "base-uri 'self'",
    "object-src 'none'",
    `frame-ancestors ${frameAncestors}`,
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
/** Pages whose policy comes from src/proxy.ts. Keep in step with its matcher. */
const SIGNED_IN = "app|m|admin|sign-in|sign-up|select-company|plan-limit|api";

/** QuickBooks opens to customers when its live keys are set (src/core/quickbooks-live.ts). */
const quickBooksLive = Boolean(
  process.env.QUICKBOOKS_CLIENT_ID?.trim() && process.env.QUICKBOOKS_CLIENT_SECRET?.trim() && process.env.QUICKBOOKS_ENVIRONMENT?.trim().toLowerCase() !== "sandbox",
);

const nextConfig: NextConfig = {
  env: { QUICKBOOKS_LIVE: quickBooksLive ? "1" : "" },
  reactStrictMode: true,
  poweredByHeader: false,
  // The guides people ask for by email. Read from disk by one route, never public.
  outputFileTracingIncludes: { "/free/*/*": ["./downloads/*"] },
  experimental: {
    // Uploads go through Server Actions: library CSVs (1 MB), photos (shrunk to under 2 MB) and project files
    // (4 MB, src/core/files.ts). Vercel caps a request at 4.5 MB whatever this says.
    serverActions: { bodySizeLimit: "5mb" },
  },
  async redirects() {
    // The customer stories page went when its placeholder stories did.
    return [{ source: "/customers", destination: "/about", permanent: false }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: common },
      { source: "/((?!enquire/|estimate/).*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: `/((?!(?:enquire|estimate)/|(?:${SIGNED_IN})(?:/|$)).*)`, headers: [{ key: "Content-Security-Policy", value: csp("'none'") }] },
      // Never list these in search results. Crawlers have to be let in to see this (src/app/robots.ts).
      { source: "/:private(portal|q|book|kitchen|enquire|estimate|unsubscribe|free|files|sign-in|sign-up)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/enquire/:path*", headers: [{ key: "Content-Security-Policy", value: csp("https:") }] },
      { source: "/estimate/:path*", headers: [{ key: "Content-Security-Policy", value: csp("https:") }] },
    ];
  },
};

/**
 * Error monitoring (Sentry). Without SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN nothing is sent. With
 * SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT, builds upload source maps so stack traces read as our
 * code. Browser reports go through our own /monitoring route, so ad blockers don't drop them.
 */
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  tunnelRoute: "/monitoring",
  widenClientFileUpload: true,
});

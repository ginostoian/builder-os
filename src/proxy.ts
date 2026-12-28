/**
 * Next.js proxy (formerly middleware). Clerk runs only on the app, auth and API routes: the marketing site
 * and the client quote links stay static and never load Clerk.
 */
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { THEME_SCRIPT } from "@/lib/theme";

const isSignedInOnly = createRouteMatcher(["/app(.*)", "/m(.*)", "/admin(.*)"]);

/** The one inline script of our own (dark mode, in the root layout), allowed by its fingerprint. */
const themeHash = crypto.subtle.digest("SHA-256", new TextEncoder().encode(THEME_SCRIPT)).then((d) => `'sha256-${btoa(String.fromCharCode(...new Uint8Array(d)))}'`);

export default clerkMiddleware(
  async (auth, request) => {
    if (isSignedInOnly(request)) await auth.protect();
  },
  async () => ({
    // Our own pages, not Clerk's hosted Account Portal. Must match AuthProvider.
    signInUrl: "/sign-in",
    signUpUrl: "/sign-up",
    /**
     * Signed-in pages only run scripts carrying this visit's one-time code ("strict"), so a script slipped
     * into the page by an attacker won't run. Public pages have a simpler policy in next.config.ts.
     */
    contentSecurityPolicy: {
      strict: true,
      directives: {
        "script-src": [await themeHash],
        "img-src": ["data:", "blob:"],
        "font-src": ["'self'"],
        "form-action": ["https://checkout.stripe.com"],
        "base-uri": ["'self'"],
        "object-src": ["'none'"],
        "frame-ancestors": ["'none'"],
      },
    },
  }),
);

export const config = {
  matcher: ["/app/:path*", "/m/:path*", "/admin/:path*", "/admin", "/sign-in/:path*", "/sign-up/:path*", "/select-company/:path*", "/plan-limit", "/api/:path*"],
};

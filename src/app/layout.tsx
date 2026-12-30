import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CookieNotice } from "@/components/cookie-notice";
import { ThemeSync } from "@/components/theme";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";
import { THEME_BAR, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

/** Until it arrives, text shows in Arial or Roboto resized to match (globals.css), so nothing moves when it does. */
const GeistSans = localFont({ src: "../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2", variable: "--font-geist-sans", weight: "100 900", adjustFontFallback: false });
/** The code font, for small labels. Not fetched ahead of the page like the main font is. */
const GeistMono = localFont({ src: "../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2", variable: "--font-geist-mono", weight: "100 900", preload: false, adjustFontFallback: false, fallback: ["ui-monospace", "monospace"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Builder OS: quotes that win the job, built in minutes",
    template: "%s · Builder OS",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, locale: "en_GB", type: "website" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, email: false, address: false },
  // Google Search Console's HTML tag method, if used (the DNS method needs nothing here).
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: THEME_BAR.light };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="bg-surface font-sans text-ink print:bg-white">
        <ThemeSync />
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}

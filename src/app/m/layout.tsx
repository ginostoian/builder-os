import type { Metadata, Viewport } from "next";
import { ActivityBeacon } from "@/components/activity-beacon";
import { SupportBar } from "@/components/app/support-bar";
import { AuthProvider } from "@/components/auth/auth-provider";
import { THEME_BAR } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "Site app", template: "%s · Site app" },
  robots: { index: false },
  manifest: "/site.webmanifest",
  appleWebApp: { capable: true, title: "Site app", statusBarStyle: "default" },
  icons: { apple: "/site-icon?size=180" },
};

export const viewport: Viewport = { themeColor: THEME_BAR.light, width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function SiteAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ActivityBeacon site />
      <SupportBar />
      {children}
    </AuthProvider>
  );
}

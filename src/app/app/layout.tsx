import type { Metadata } from "next";
import { ActivityBeacon } from "@/components/activity-beacon";
import { SupportBar } from "@/components/app/support-bar";
import { AuthProvider } from "@/components/auth/auth-provider";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Builder OS" }, robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ActivityBeacon />
      <SupportBar />
      <div className="overflow-x-auto bg-background">{children}</div>
    </AuthProvider>
  );
}

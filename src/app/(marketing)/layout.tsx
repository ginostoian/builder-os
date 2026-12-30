import { SiteAnalytics } from "@/components/marketing/analytics";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-clip bg-surface text-ink">
      <SiteNav />
      {children}
      <SiteFooter />
      {process.env.VERCEL_ENV === "production" && <SiteAnalytics />}
    </div>
  );
}

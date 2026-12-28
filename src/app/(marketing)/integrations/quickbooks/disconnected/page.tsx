import type { Metadata } from "next";
import { Eyebrow } from "@/components/brand";
import { Container, H1, PrimaryCta, SecondaryCta } from "@/components/marketing/pieces";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "QuickBooks disconnected",
    description: "Your QuickBooks company is no longer connected to Builder OS.",
    path: "/integrations/quickbooks/disconnected",
  }),
  robots: { index: false },
};

/** Where QuickBooks sends people who disconnect Builder OS from inside QuickBooks (the app's "Disconnect URL"). */
export default function QuickBooksDisconnectedPage() {
  return (
    <section className="px-6 pt-[88px] pb-28">
      <Container className="max-w-[720px]">
        <Eyebrow>Builder OS + QuickBooks</Eyebrow>
        <H1 className="mt-4 text-[clamp(34px,4.6vw,52px)]">QuickBooks is disconnected.</H1>
        <p className="mt-4 text-[17px] leading-[1.6] text-ink-2">
          New invoices and payments have stopped going across. Everything already in QuickBooks stays there, and nothing in Builder OS has changed.
        </p>
        <p className="mt-3 text-[17px] leading-[1.6] text-ink-2">
          Didn&apos;t mean to? An Admin can connect again in Settings, QuickBooks. Invoices already sent are matched, not copied twice.
        </p>
        <div className="mt-7 flex flex-wrap gap-2.5">
          <PrimaryCta href="/app/settings/quickbooks">Connect again</PrimaryCta>
          <SecondaryCta href="/help/quickbooks">Read the guide</SecondaryCta>
        </div>
      </Container>
    </section>
  );
}

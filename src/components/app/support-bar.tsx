import { LifeBuoy } from "lucide-react";
import { SUPPORT_END_PATH } from "@/auth/support-session";
import { supportNow } from "@/auth/session";

/** Always on screen while one of our admins is in a customer's company. */
export async function SupportBar() {
  const s = await supportNow();
  if (!s) return null;
  const until = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(s.until);
  return (
    <div role="status" className="fixed bottom-3 left-1/2 z-[70] lg:top-1.5 lg:bottom-auto flex w-max max-w-[calc(100vw-24px)] lg:max-w-[440px] -translate-x-1/2 items-center gap-3 rounded-full bg-brand py-1.5 pr-1.5 pl-4 text-[13px] text-white shadow-lg print:hidden">
      <LifeBuoy className="size-4 flex-none" />
      <span className="min-w-0 truncate">
        Helping <strong className="font-semibold">{s.orgName}</strong> until {until}
      </span>
      {/* A plain link: it clears a cookie and leaves the app. */}
      <a href={SUPPORT_END_PATH} className="flex-none rounded-full bg-black/25 px-3 py-1.5 font-medium hover:bg-black/40">
        Leave
      </a>
    </div>
  );
}

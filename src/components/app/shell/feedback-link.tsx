"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquareWarning } from "lucide-react";

/** To the feedback page, with the page they're on now, so a bug report says where it happened. */
export function FeedbackLink({ className, children, base = "/app/feedback" }: { className?: string; children: React.ReactNode; base?: "/app/feedback" | "/m/feedback" }) {
  const pathname = usePathname();
  const from = pathname.startsWith(base) ? "" : `?from=${encodeURIComponent(pathname)}`;
  return (
    <Link href={`${base}${from}`} className={className}>
      <MessageSquareWarning className="size-[15px] w-4" strokeWidth={1.75} />
      <span className="flex-1">{children}</span>
    </Link>
  );
}

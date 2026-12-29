"use client";

import * as React from "react";
import { renderNewsletter, type Newsletter } from "@/core/newsletter";

/** The email exactly as it's sent, in a frame of its own so our styles and its styles never mix. */
export function NewsletterPreview({ n }: { n: Newsletter }) {
  const html = React.useMemo(() => renderNewsletter(n, { greeting: "Hi Sam,", unsubscribe: "#" }).html, [n]);
  return <iframe title="Preview of the email" sandbox="" srcDoc={html} className="block h-[640px] w-full border-0 bg-[#F4F3EF]" />;
}

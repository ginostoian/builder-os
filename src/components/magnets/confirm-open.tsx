"use client";

import * as React from "react";
import { confirmMagnet } from "@/app/(marketing)/guides/actions";

/** Tells us the emailed link was opened in a real browser. Mail scanners fetch pages but don't run this. */
export function ConfirmOpen({ token }: { token: string }) {
  React.useEffect(() => {
    confirmMagnet(token).catch(() => undefined);
  }, [token]);
  return null;
}

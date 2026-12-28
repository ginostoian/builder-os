"use client";

import * as React from "react";
import { sawNewsAction } from "@/app/feedback-actions";

/** Clears the "What's new" dot once the page has been opened. */
export function SawNews() {
  React.useEffect(() => {
    void sawNewsAction().catch(() => undefined);
  }, []);
  return null;
}

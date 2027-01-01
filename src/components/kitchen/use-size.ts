"use client";

import { useEffect, useState, type RefObject } from "react";

/** How big something is on screen, so drawings can keep their text readable on a phone. */
export function useSize(ref: RefObject<HTMLElement | null>, start = { w: 900, h: 560 }) {
  const [size, setSize] = useState(start);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([e]) => e.contentRect.width > 0 && setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}

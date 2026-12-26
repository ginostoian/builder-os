import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Page not found" };

/** Addresses here that match nothing: shows this area's not-found page, not the marketing site's. */
export default function MissingPage() {
  notFound();
}

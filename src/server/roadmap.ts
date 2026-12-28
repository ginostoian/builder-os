/** The published roadmap for the public pages and the app. Kept for a minute, so visitors don't each ask the database. */
import "server-only";
import { withPlatform } from "@/db";
import { publishedItems, type RoadmapItem } from "@/db/roadmap";

const KEEP_MS = 60_000;
let kept: { at: number; items: RoadmapItem[] } | null = null;

/** Null: it couldn't be read just now. */
export async function publicRoadmap(): Promise<RoadmapItem[] | null> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.items;
  try {
    kept = { at: Date.now(), items: await withPlatform(publishedItems) };
    return kept.items;
  } catch (error) {
    console.error("Couldn't read the roadmap", error);
    return kept?.items ?? null;
  }
}
export const forgetRoadmap = () => {
  kept = null;
};

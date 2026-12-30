import { expect, it } from "vitest";
import { roadmapInput } from "@/core/roadmap";
import { ROADMAP_STARTER, starterLeft } from "@/core/roadmap-starter";
import { ARTICLES } from "./help";

it("every suggestion can be saved, has its own title, and links to a help article that exists", () => {
  const slugs = new Set(ARTICLES.map((a) => `/help/${a.slug}`));
  for (const i of ROADMAP_STARTER) {
    expect(roadmapInput.safeParse(i).success, i.title).toBe(true);
    if (i.link) expect(slugs, i.title).toContain(i.link);
  }
  expect(new Set(ROADMAP_STARTER.map((i) => i.title)).size).toBe(ROADMAP_STARTER.length);
});

it("stops suggesting what's already on the roadmap", () => {
  expect(starterLeft([" dark MODE "]).map((i) => i.title)).not.toContain("Dark mode");
  expect(starterLeft(ROADMAP_STARTER.map((i) => i.title))).toEqual([]);
});

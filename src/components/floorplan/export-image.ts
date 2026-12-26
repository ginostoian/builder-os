/** Saves the plan as a PNG, always in the light colours, like the printed one. */
import { grow } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { buildScene, planBounds } from "@/core/floorplan/scene";
import { paint, readPalette } from "./paint";

export async function downloadPlanImage(doc: PlanDoc, name: string): Promise<boolean> {
  const b = planBounds(doc);
  if (!b) return false;
  const long = 900;
  const scale = Math.max(b.w, b.h) / long;
  const box = grow(b, scale * 45);
  const dpr = 3;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((box.w / scale) * dpr);
  canvas.height = Math.round((box.h / scale) * dpr);
  const light = document.createElement("div");
  light.className = "light";
  document.body.append(light);
  const pal = readPalette(light);
  light.remove();
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const k = dpr / scale;
  ctx.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
  paint(ctx, buildScene({ doc, dimensions: true, scale }), pal, scale, getComputedStyle(document.body).fontFamily);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "Floor plan"}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
  return true;
}

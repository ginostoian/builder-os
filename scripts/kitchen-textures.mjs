/**
 * Made the pictures in public/kitchen from Poly Haven textures (polyhaven.com, CC0: free for any use, no credit needed).
 * Run it again only to change them: node scripts/kitchen-textures.mjs <folder of the 1k jpgs>
 */
import sharp from "sharp";

const from = process.argv[2];
const SIZE = 768;
/** name: [file, turn a quarter, brightness, saturation, tint] */
const MAKE = {
  oak: ["oak_veneer_01", 0, 1.22, 0.85],
  "pale-oak": ["ash_veneer", 90, 1.16, 0.9, [1.02, 1.0, 0.86]],
  "dark-oak": ["black_oak_veneer", 90, 0.62, 0.9],
  walnut: ["white_oak_veneer", 0, 0.78, 0.8, [1.0, 0.86, 0.74]],
  "oak-block": ["laminate_floor", 0, 1.28, 0.75],
  "walnut-block": ["laminate_floor", 0, 0.66, 0.8, [1.05, 0.92, 0.95]],
  herringbone: ["herringbone_parquet", 0, 1.25, 0.8],
  "pale-planks": ["laminate_floor_02", 0, 1.22, 0.8],
  "brown-planks": ["wood_floor", 0, 1.05, 0.95],
  slate: ["granite_tile", 0, 1.1, 0.8],
  terracotta: ["terracotta_floor_tiles", 0, 2.1, 0.85],
};
for (const [name, [file, turn, brightness, saturation, tint]] of Object.entries(MAKE)) {
  let s = sharp(`${from}/${file}.jpg`).rotate(turn).resize(SIZE, SIZE).modulate({ brightness, saturation });
  if (tint) s = s.linear(tint, [0, 0, 0]);
  const info = await s.webp({ quality: 74 }).toFile(`public/kitchen/${name}.webp`);
  console.log(name, Math.round(info.size / 1024), "KB");
}

/** Collects simple solids and joins the ones that share a material, so a whole unit draws in a few steps. Millimetres. */
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, SphereGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Mat } from "./materials";

/** Texture positions from real sizes, so wood grain and tiles are the right scale on everything. */
function realScale(g: BufferGeometry, mm: number, shift: number) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const [u, v] = ay > ax && ay > az ? [p.getX(i) + shift, -p.getZ(i)] : ax > az ? [p.getZ(i) + shift, p.getY(i)] : [p.getX(i) + shift, p.getY(i)];
    uv[i * 2] = u / mm;
    uv[i * 2 + 1] = v / mm;
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

export class Bag {
  private parts = new Map<Mat, BufferGeometry[]>();
  /** Slides the wood grain along, so neighbours don't look copied. */
  constructor(private shift = 0) {}

  add(mat: Mat, g: BufferGeometry, m?: Matrix4) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (m) flat.applyMatrix4(m);
    for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv"].includes(name)) flat.deleteAttribute(name);
    realScale(flat, (mat.userData.mm as number) ?? 1_000, this.shift);
    this.parts.set(mat, [...(this.parts.get(mat) ?? []), flat]);
    return this;
  }
  /** From its left, bottom, back corner. */
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number) {
    if (w <= 0 || h <= 0 || d <= 0) return this;
    return this.add(mat, new BoxGeometry(w, h, d), new Matrix4().makeTranslation(x + w / 2, y + h / 2, z + d / 2));
  }
  /** A round bar between two points along one axis. */
  rod(mat: Mat, axis: "x" | "y" | "z", x: number, y: number, z: number, length: number, r: number, r2 = r, sides = 16) {
    const g = new CylinderGeometry(r2, r, length, sides);
    const m = new Matrix4();
    if (axis === "x") m.makeRotationZ(-Math.PI / 2);
    if (axis === "z") m.makeRotationX(Math.PI / 2);
    const at = axis === "x" ? [x + length / 2, y, z] : axis === "y" ? [x, y + length / 2, z] : [x, y, z + length / 2];
    return this.add(mat, g, m.setPosition(at[0], at[1], at[2]));
  }
  ball(mat: Mat, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, half = false) {
    const g = half ? new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2) : new SphereGeometry(1, 18, 12);
    return this.add(mat, g, new Matrix4().makeScale(rx, ry, rz).setPosition(x, y, z));
  }
  into(group: Group, shadows = true) {
    for (const [mat, list] of this.parts) {
      const g = list.length === 1 ? list[0] : mergeGeometries(list);
      if (!g) continue;
      const mesh = new Mesh(g, mat);
      mesh.castShadow = shadows && !mat.transparent;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

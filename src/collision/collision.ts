import { Box3, type BufferGeometry, Line3, Matrix4, Ray, Vector3, type Triangle } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { WorldData } from '../world/data';
import { isUnderground } from '../world/data';

interface Solid { id: string; bvh: MeshBVH; box: Box3; mat?: Matrix4; inv?: Matrix4; scale: number }
interface Fence { ax: number; ay: number; az: number; bx: number; by: number; bz: number; h: number }
interface Post { x: number; y: number; z: number; r: number; h: number }
const CELL = 16;
const ck = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;

/** Tabrakan kapsul: BVH statis per zona, pagar analitik, tiang/pohon/batu silinder, dan heightfield. */
export class Collision {
  private solids: Solid[] = [];
  private byId = new Map<string, Solid[]>();
  private near: Solid[] = [];
  private nearAt = new Vector3(1e9, 0, 0);
  private fences = new Map<number, Fence[]>();
  private posts = new Map<number, Post[]>();
  private moduleBvh = new Map<BufferGeometry, MeshBVH>();
  /** Lantai bergerak (lift): mengembalikan elevasi lantai atau null. */
  platforms: ((p: Vector3) => number | null)[] = [];
  blockers: ((p: Vector3, r: number) => void)[] = [];

  constructor(private w: WorldData) {}

  addStatic(id: string, geo: BufferGeometry) {
    const bvh = new MeshBVH(geo);
    this.push(id, { id, bvh, box: bvh.getBoundingBox(new Box3()), scale: 1 });
  }
  addInstance(id: string, geo: BufferGeometry, mat: Matrix4) {
    let bvh = this.moduleBvh.get(geo);
    if (!bvh) this.moduleBvh.set(geo, (bvh = new MeshBVH(geo)));
    this.push(id, { id, bvh, box: bvh.getBoundingBox(new Box3()).applyMatrix4(mat), mat, inv: mat.clone().invert(), scale: mat.getMaxScaleOnAxis() });
  }
  private push(id: string, s: Solid) {
    this.solids.push(s);
    const l = this.byId.get(id);
    if (l) l.push(s); else this.byId.set(id, [s]);
    this.nearAt.set(1e9, 0, 0);
  }
  remove(id: string) {
    const l = this.byId.get(id);
    if (!l) return;
    this.solids = this.solids.filter((s) => !l.includes(s));
    this.byId.delete(id);
    this.nearAt.set(1e9, 0, 0);
  }
  addFence(ax: number, ay: number, az: number, bx: number, by: number, bz: number, h = 1.15) {
    const f = { ax, ay, az, bx, by, bz, h }, a = ck(ax, az), b = ck(bx, bz);
    for (const k of a === b ? [a] : [a, b]) { const l = this.fences.get(k); if (l) l.push(f); else this.fences.set(k, [f]); }
  }
  addPost(x: number, y: number, z: number, r: number, h: number) {
    const p = { x, y, z, r, h }, k = ck(x, z), l = this.posts.get(k);
    if (l) l.push(p); else this.posts.set(k, [p]);
  }
  private around<T>(m: Map<number, T[]>, x: number, z: number, fn: (v: T) => void) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = m.get(ck(x + i * CELL, z + j * CELL));
      if (l) for (const v of l) fn(v);
    }
  }

  /** Terrain diabaikan bila kaki jauh di bawah permukaan (poros dan aula Dark Elf). */
  terrain(p: Vector3): number {
    if (isUnderground(p.x, -p.z, p.y)) return -Infinity;
    const g = this.w.ground(p.x, -p.z);
    return Number.isNaN(g) || p.y < g - 6 ? -Infinity : g;
  }

  private refresh(p: Vector3) {
    if (p.distanceToSquared(this.nearAt) < 9) return;
    this.nearAt.copy(p);
    this.near = this.solids.filter((s) => s.box.distanceToPoint(p) < 24);
  }

  /** Dorong kapsul (kaki di p) keluar dari geometri. Mengembalikan normal kontak lantai terbaik. */
  resolve(p: Vector3, r: number, h: number, out: { floor: number; hitCeil: boolean }) {
    this.refresh(p);
    out.floor = 0;
    out.hitCeil = false;
    this.around(this.posts, p.x, p.z, (q) => {
      if (p.y > q.y + q.h - 0.05 || p.y + h < q.y - 1) return;
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), R = q.r + r;
      if (d < R) { const k = (R - d) / (d || 1); p.x += dx * k || R; p.z += dz * k; }
    });
    this.around(this.fences, p.x, p.z, (f) => {
      const dx = f.bx - f.ax, dz = f.bz - f.az, L = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((p.x - f.ax) * dx + (p.z - f.az) * dz) / L));
      const y = f.ay + (f.by - f.ay) * t;
      if (p.y > y + f.h - 0.05 || p.y + h < y) return;
      const ex = p.x - f.ax - dx * t, ez = p.z - f.az - dz * t, d = Math.hypot(ex, ez), R = r * 0.8;
      if (d < R && d > 1e-5) { p.x += (ex / d) * (R - d); p.z += (ez / d) * (R - d); }
    });
    for (const s of this.near) {
      if (p.x < s.box.min.x - 1 || p.x > s.box.max.x + 1 || p.z < s.box.min.z - 1 || p.z > s.box.max.z + 1 || p.y > s.box.max.y + 1 || p.y + h < s.box.min.y - 1) continue;
      const k = s.scale, R = r / k;
      seg.start.set(p.x, p.y + r, p.z);
      seg.end.set(p.x, p.y + h - r, p.z);
      if (s.inv) { seg.start.applyMatrix4(s.inv); seg.end.applyMatrix4(s.inv); }
      start.copy(seg.start);
      box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(R);
      s.bvh.shapecast({
        intersectsBounds: (b: Box3) => b.intersectsBox(box),
        intersectsTriangle: (tri: Triangle) => {
          const d = (tri as Triangle & { closestPointToSegment(s: Line3, a: Vector3, b: Vector3): number }).closestPointToSegment(seg, a, b);
          if (d >= R) return;
          dir.subVectors(b, a);
          if (d < 1e-6) tri.getNormal(dir); else dir.divideScalar(d);
          const ny = dir.y;
          // lantai landai mendorong lurus ke atas agar karakter tidak merosot saat diam
          if (ny > 0.6) { const up = (R - d) / ny; seg.start.y += up; seg.end.y += up; out.floor = Math.max(out.floor, ny); }
          else { seg.start.addScaledVector(dir, R - d); seg.end.addScaledVector(dir, R - d); if (ny < -0.6) out.hitCeil = true; }
        },
      });
      delta.subVectors(seg.start, start);
      if (s.mat) delta.transformDirection2(s.mat);
      p.add(delta);
    }
    for (const b of this.blockers) b(p, r);
  }

  /** Lantai pertama di bawah titik, sampai `drop` meter. */
  floorBelow(p: Vector3, drop: number): number {
    this.refresh(p);
    let y = this.terrain(p);
    if (y < p.y - drop) y = -Infinity;
    for (const f of this.platforms) { const v = f(p); if (v !== null && v <= p.y + 0.6 && v > y && v > p.y - drop) y = v; }
    ray.origin.set(p.x, p.y + 0.6, p.z);
    ray.direction.set(0, -1, 0);
    const hit = this.cast(ray, drop + 0.6);
    return hit < Infinity ? Math.max(y, p.y + 0.6 - hit) : y;
  }
  private cast(r: Ray, far: number): number {
    let best = far, found = Infinity;
    for (const s of this.near) {
      if (!r.intersectsBox(s.box)) continue;
      local.copy(r);
      if (s.inv) local.applyMatrix4(s.inv);
      const h = s.bvh.raycastFirst(local, 2, 0, best / s.scale + 0.01);
      if (h && h.distance * s.scale < best) best = found = h.distance * s.scale;
    }
    return found;
  }
  /** Jarak bebas untuk kamera sepanjang arah, termasuk permukaan tanah. */
  clearance(o: Vector3, d: Vector3, far: number): number {
    this.refresh(o);
    ray.origin.copy(o);
    ray.direction.copy(d);
    let best = Math.min(far, this.cast(ray, far));
    const under = isUnderground(o.x, -o.z, o.y);
    if (!under) for (let t = 0.5; t < best; t += 0.5) {
      tmp.copy(o).addScaledVector(d, t);
      const g = this.w.ground(tmp.x, -tmp.z);
      if (tmp.y < g + 0.25) { best = Math.max(0.3, t - 0.5); break; }
    }
    return best;
  }
  get count() { return this.solids.length; }
}

const seg = new Line3(), start = new Vector3(), a = new Vector3(), b = new Vector3(), dir = new Vector3(), box = new Box3(), ray = new Ray(), local = new Ray(), tmp = new Vector3();
class Delta extends Vector3 {
  /** Terapkan rotasi+skala matriks tanpa translasi dan tanpa normalisasi. */
  transformDirection2(m: Matrix4) {
    const { x, y, z } = this, e = m.elements;
    return this.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z);
  }
}
const delta = new Delta();

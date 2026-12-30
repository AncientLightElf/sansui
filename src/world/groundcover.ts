import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Quaternion, Vector3, Matrix4 } from 'three';
import type { Assets } from '../assets/loader';
import type { Materials } from './materials';
import { layout, type WorldData } from './data';
import type { Quality } from '../quality/quality';
import { clamp, hash2, mulberry, valueNoise, wrapAngle } from '../core/math';

/** Kerapatan per m2 dan skala tiap jenis; bunga bergerombol lewat noise. */
const KINDS = [
  { id: 'grass', n: 2.6, s: [0.75, 1.5], cap: 26000 },
  { id: 'fern', n: 0.2, s: [0.9, 2.3], cap: 2200 },
  { id: 'broad', n: 0.13, s: [0.9, 2.2], cap: 1500 },
  { id: 'bush', n: 0.016, s: [0.45, 0.95], cap: 260 },
  { id: 'flower_white', n: 0.2, s: [0.45, 0.85], cap: 2200 },
  { id: 'flower_violet', n: 0.2, s: [0.45, 0.85], cap: 2200 },
] as const;
const C = 8;

export class GroundCover {
  readonly group = new Group();
  private meshes: { im: InstancedMesh[]; m: InstancedBufferAttribute; c: InstancedBufferAttribute; cap: number }[] = [];
  private cache = new Map<number, Float32Array[]>();
  private last = new Vector3(1e9, 0, 0);
  readonly radius = { value: 40 };
  tris = 0;

  constructor(private w: WorldData, private q: Quality) { this.radius.value = q.cover; }

  async init(assets: Assets, lib: Materials) {
    for (const k of KINDS) {
      const model = await assets.get(k.id, true), cap = Math.ceil(k.cap * this.q.coverDensity * (this.q.cover / 50) ** 2) + 64;
      const m = new InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(DynamicDrawUsage) as InstancedBufferAttribute, c = new InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
      const im = model.lods[this.q.preset === 'low' ? 1 : 0].map((p) => {
        const mat = lib.get(p.mat, ':cover', { wind: 'plant', cover: true, uniforms: { uCoverR: this.radius } });
        const x = new InstancedMesh(p.geo, mat, 1);
        x.instanceMatrix = m as InstancedMesh['instanceMatrix'];
        x.instanceColor = c;
        x.count = 0;
        x.frustumCulled = false;
        x.receiveShadow = true;
        this.group.add(x);
        return x;
      });
      this.meshes.push({ im, m, c, cap });
    }
  }

  /** Dasar batang ditumbuhi tanaman peneduh, kecuali lorong pintu, kaki spiral, dan pelataran lift. */
  private cov(x: number, y: number) {
    const r = Math.hypot(x, y);
    if (r > 109) return this.w.coverAt(x, y);
    if (r < 19) return 0;
    const t = Math.atan2(y, x), lane = (deg: number, w: number) => { const d = Math.abs(wrapAngle(t - (deg * Math.PI) / 180)); return d < 1.5 && r * Math.sin(d) < w; };
    if (layout.trunk.entrances.some((e) => lane(e.angle, 4.6)) || lane(layout.spiral.phase, 6.5) || lane(layout.spiral.phase + 180, 6.5)) return 0;
    return 0.75;
  }
  private cell(i: number, j: number): Float32Array[] {
    const key = (i + 2048) * 4096 + j + 2048, hit = this.cache.get(key);
    if (hit) return hit;
    const rnd = mulberry(hash2(i, j, 3)), out: Float32Array[] = [], M = new Matrix4(), Q = new Quaternion(), T = new Quaternion(), up = new Vector3(0, 1, 0), nv = new Vector3(), P = new Vector3(), S = new Vector3();
    for (const [k, d] of KINDS.entries()) {
      const want = d.n * C * C * this.q.coverDensity, n = Math.floor(want) + (rnd() < want % 1 ? 1 : 0), l: number[] = [];
      for (let a = 0; a < n; a++) {
        const x = (i + rnd()) * C, y = (j + rnd()) * C, cov = this.cov(x, y), clump = valueNoise(x / 11 + k * 37, y / 11 - k * 13) * 0.5 + 0.5;
        const gate = k === 0 ? 0.25 + clump * 0.9 : k >= 4 ? clamp((clump - 0.56) * 5, 0, 1) : clamp((clump - 0.3) * 2.2, 0.06, 1);
        if (rnd() > cov * gate) continue;
        const z = this.w.ground(x, y);
        if (Number.isNaN(z)) continue;
        const e = 0.8;
        nv.set(this.w.groundSafe(x - e, y) - this.w.groundSafe(x + e, y), 2 * e, -(this.w.groundSafe(x, y - e) - this.w.groundSafe(x, y + e))).normalize();
        T.setFromUnitVectors(up, nv.lerp(up, 0.45).normalize());
        const s = d.s[0] + (d.s[1] - d.s[0]) * rnd() ** 1.6 * (0.6 + 0.4 * cov);
        M.compose(P.set(x, z - 0.03, -y), Q.setFromAxisAngle(up, rnd() * 6.283).premultiply(T), S.set(s, s * (0.8 + rnd() * 0.4), s));
        const t = rnd(), b = 0.78 + rnd() * 0.4;
        l.push(...M.elements, b * (0.82 + t * 0.34), b, b * (0.66 + t * 0.12));
      }
      out.push(Float32Array.from(l));
    }
    if (this.cache.size > 1200) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, out);
    return out;
  }

  update(cam: Vector3) {
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 2.5 && Math.abs(cam.y - this.last.y) < 4) return;
    this.last.copy(cam);
    const R = this.radius.value, x = cam.x, y = -cam.z, high = cam.y - this.w.groundSafe(x, y) > R || cam.y < this.w.groundSafe(x, y) - 4, n = KINDS.map(() => 0);
    if (!high) {
      const cells: [number, number, number][] = [];
      for (let j = Math.floor((y - R) / C); j <= Math.floor((y + R) / C); j++) for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) {
        const d = Math.hypot((i + 0.5) * C - x, (j + 0.5) * C - y);
        if (d < R + 6) cells.push([i, j, d]);
      }
      cells.sort((a, b) => a[2] - b[2]);
      for (const [i, j] of cells) this.cell(i, j).forEach((l, k) => {
        const t = this.meshes[k], m = t.m.array as Float32Array, c = t.c.array as Float32Array;
        for (let a = 0; a < l.length && n[k] < t.cap; a += 19) { m.set(l.subarray(a, a + 16), n[k] * 16); c.set(l.subarray(a + 16, a + 19), n[k] * 3); n[k]++; }
      });
    }
    this.tris = 0;
    this.meshes.forEach((t, k) => {
      for (const a of [t.m, t.c]) { a.clearUpdateRanges(); if (n[k]) { a.addUpdateRange(0, n[k] * a.itemSize); a.needsUpdate = true; } }
      for (const m of t.im) { m.count = n[k]; m.visible = n[k] > 0; this.tris += (n[k] * (m.geometry.index?.count ?? 0)) / 3; }
    });
  }
}

import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, Vector4, type Object3D } from 'three';
import type { Model } from '../assets/loader';
import type { Materials } from './materials';
import type { PatchOpts } from './shading';

export interface FieldOpts { d0: number; d1: number; cls: string; wind?: PatchOpts['wind']; shadow?: boolean; lodStep?: number; minCount?: number; far?: boolean }
const CELL = 48, BAND = 4;
const key = (x: number, y: number, z: number) => ((x + 64) << 14) | ((y + 4) << 7) | (z + 64);

/** Ribuan instance satu modul: LOD0 dekat, LOD1 jauh, dipilih ulang saat kamera bergeser. */
export class InstanceField {
  readonly mats: Float32Array;
  private readonly cols: Float32Array | null = null;
  private readonly cells = new Map<number, number[]>();
  private readonly lod: { mesh: InstancedMesh[]; m: InstancedBufferAttribute; c: InstancedBufferAttribute | null }[] = [];
  private readonly last = new Vector3(1e9, 0, 0);
  readonly count: number;
  tris = 0;

  constructor(root: Object3D, readonly id: string, model: Model, lib: Materials, mats: Float32Array, readonly o: FieldOpts, cols?: Float32Array) {
    this.mats = mats;
    this.count = mats.length / 16;
    if (cols) this.cols = cols;
    for (let i = 0; i < this.count; i++) {
      const k = key(Math.floor(mats[i * 16 + 12] / CELL), Math.floor(mats[i * 16 + 13] / CELL), Math.floor(mats[i * 16 + 14] / CELL));
      const l = this.cells.get(k);
      if (l) l.push(i); else this.cells.set(k, [i]);
    }
    const same = model.lods[0] === model.lods[1];
    for (const L of same ? [1] : [0, 1]) {
      const m = new InstancedBufferAttribute(new Float32Array(this.count * 16), 16).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
      const c = this.cols ? (new InstancedBufferAttribute(new Float32Array(this.count * 3), 3).setUsage(DynamicDrawUsage) as InstancedBufferAttribute) : null;
      const range = L === 0 ? new Vector4(-1, -0.5, o.d0 - BAND, o.d0) : new Vector4(same ? -1 : o.d0 - BAND, same ? -0.5 : o.d0, o.far ? 1e6 : o.d1 - Math.min(12, o.d1 * 0.15), o.far ? 2e6 : o.d1);
      const mesh = model.lods[L].map((p) => {
        const leaf = /Leaves|Ivy/.test(p.mat);
        const mat = lib.get(p.mat, `:${o.cls}${L}${leaf ? 'leaf' : ''}`, { fade: true, wind: o.wind }, range);
        const im = new InstancedMesh(p.geo, mat, 1);
        im.instanceMatrix = m as InstancedMesh['instanceMatrix'];
        if (c) im.instanceColor = c;
        im.count = 0;
        im.frustumCulled = false;
        im.castShadow = !!o.shadow && (L === 0 || same);
        im.receiveShadow = true;
        im.name = `${id}:${L}`;
        root.add(im);
        return im;
      });
      this.lod.push({ mesh, m, c });
      if (same) this.lod.unshift({ mesh: [], m, c });
    }
  }

  update(cam: Vector3, force = false) {
    const step = this.o.lodStep ?? 3;
    if (!force && cam.distanceToSquared(this.last) < step * step) return;
    this.last.copy(cam);
    const { d0, d1 } = this.o, R = d1 + step, n = [0, 0], A = this.mats;
    const near = d0 + step, far = d0 - BAND - step, single = !this.lod[0].mesh.length;
    const lo = (v: number) => Math.floor((v - R) / CELL), hi = (v: number) => Math.floor((v + R) / CELL);
    const put = (L: number, i: number) => {
      const t = this.lod[L], k = n[L]++;
      (t.m.array as Float32Array).set(A.subarray(i * 16, i * 16 + 16), k * 16);
      if (t.c) (t.c.array as Float32Array).set(this.cols!.subarray(i * 3, i * 3 + 3), k * 3);
    };
    const visit = (l: number[]) => {
      for (const i of l) {
        const d = Math.hypot(A[i * 16 + 12] - cam.x, A[i * 16 + 13] - cam.y, A[i * 16 + 14] - cam.z);
        if (d > R) continue;
        if (!single && d < near) put(0, i);
        if (single || d > far) put(1, i);
      }
    };
    if (R > 700) this.cells.forEach(visit);
    else for (let x = lo(cam.x); x <= hi(cam.x); x++) for (let y = lo(cam.y); y <= hi(cam.y); y++) for (let z = lo(cam.z); z <= hi(cam.z); z++) {
      const l = this.cells.get(key(x, y, z));
      if (l) visit(l);
    }
    this.tris = 0;
    this.lod.forEach((t, L) => {
      for (const a of [t.m, t.c]) if (a && n[L]) { a.clearUpdateRanges(); a.addUpdateRange(0, n[L] * a.itemSize); a.needsUpdate = true; }
      for (const m of t.mesh) { m.count = n[L]; m.visible = n[L] > 0; this.tris += (n[L] * (m.geometry.index?.count ?? 0)) / 3; }
    });
  }
  invalidate() { this.last.set(1e9, 0, 0); }

  /** Kunjungi indeks instance dalam radius r (untuk tabrakan). */
  near(x: number, y: number, z: number, r: number, fn: (i: number) => void) {
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((y - r) / CELL); b <= Math.floor((y + r) / CELL); b++) for (let c = Math.floor((z - r) / CELL); c <= Math.floor((z + r) / CELL); c++) {
      const l = this.cells.get(key(a, b, c));
      if (l) for (const i of l) fn(i);
    }
  }
}

const q = new Quaternion(), qz = new Quaternion(), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), p = new Vector3(), s = new Vector3(), M = new Matrix4();
/** Transform modul: maju +X, lalu pitch dan yaw peta. */
export function writeMatrix(out: Float32Array, i: number, x: number, y: number, z: number, yaw: number, pitch = 0, sx = 1, sy = sx, sz = sx) {
  q.setFromAxisAngle(Y, yaw).multiply(qz.setFromAxisAngle(Z, pitch));
  // sumbu skala modul Blender (x,y,z) -> Three (x,z,y)
  M.compose(p.set(x, z, -y), q, s.set(sx, sz, sy)).toArray(out, i * 16);
}

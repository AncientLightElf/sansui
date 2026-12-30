import { Group, Matrix4, Object3D, PointLight, Vector3 } from 'three';
import type { Assets } from '../assets/loader';
import type { Collision } from '../collision/collision';
import type { Quality } from '../quality/quality';
import type { WorldData } from './data';
import { layout } from './data';
import { InstanceField, writeMatrix, type FieldOpts } from './instances';
import type { Materials } from './materials';
import { hash2, mulberry } from '../core/math';

const RULES: [RegExp, Omit<FieldOpts, 'cls'> & { cls: string }][] = [
  [/^house_platform/, { d0: 60, d1: 420, cls: 'house', shadow: true }],
  [/^house|^watch/, { d0: 60, d1: 420, cls: 'house', shadow: true }],
  [/^stall/, { d0: 46, d1: 260, cls: 'stall', shadow: true }],
  [/^rail|rope_rail|fence/, { d0: 26, d1: 170, cls: 'rail', shadow: true }],
  [/^lantern/, { d0: 26, d1: 260, cls: 'lamp', shadow: true }],
  [/^planter/, { d0: 34, d1: 240, cls: 'planter', shadow: true }],
  [/./, { d0: 40, d1: 180, cls: 'prop', shadow: true }],
];
const TREES: { r: number; h: number }[] = [{ r: 0.36, h: 9 }, { r: 0.38, h: 10 }, { r: 0.3, h: 7 }, { r: 0.32, h: 12 }, { r: 0.95, h: 18 }];

export class Props {
  readonly forest = new Group();
  readonly built = new Group();
  readonly crown = new Group();
  readonly fields: InstanceField[] = [];
  readonly lamps: Vector3[] = [];
  readonly violet: boolean[] = [];
  private pool: PointLight[] = [];

  constructor(private assets: Assets, private lib: Materials, private w: WorldData, private q: Quality, private col: Collision) {}

  private async field(root: Object3D, id: string, mats: Float32Array, o: FieldOpts, cols?: Float32Array) {
    const k = this.q.detail, f = new InstanceField(root, id, await this.assets.get(id, true), this.lib, mats, { ...o, d0: o.far ? o.d0 : o.d0 * Math.min(k, 1.25), d1: o.far ? o.d1 : o.d1 * Math.min(k, 1.25) }, cols);
    this.fields.push(f);
    return f;
  }

  async init(progress: (f: number) => void) {
    const jobs: Promise<unknown>[] = [];
    this.trees(jobs);
    this.modules(jobs);
    this.leaves(jobs);
    let done = 0;
    await Promise.all(jobs.map((j) => j.then(() => progress(++done / jobs.length))));
    for (let i = 0; i < this.q.lamps; i++) { const l = new PointLight(0xffb060, 0, 22, 1.6); this.pool.push(l); this.built.add(l); }
  }

  private trees(jobs: Promise<unknown>[]) {
    const { trees: T, rocks: R } = this.w;
    for (let t = 0; t < 5; t++) {
      const ix: number[] = [];
      for (let i = 0; i < T.count; i++) if (T.t[i] === t) ix.push(i);
      const m = new Float32Array(ix.length * 16), c = new Float32Array(ix.length * 3);
      ix.forEach((i, k) => {
        writeMatrix(m, k, T.x[i], T.y[i], T.z[i] - 0.1, T.r[i], 0, T.s[i]);
        const v = T.v[i] / 255, b = 0.86 + ((i * 7) % 11) / 38;
        c.set([b * (0.8 + v * 0.36), b * (0.94 + v * 0.12), b * (0.66 + v * 0.14)], k * 3);
        this.col.addPost(T.x[i], T.z[i], -T.y[i], TREES[t].r * T.s[i], TREES[t].h);
      });
      jobs.push(this.field(this.forest, `tree_${t}`, m, { d0: this.q.tree0, d1: this.q.tree1, cls: 'tree', wind: 'leaf', shadow: true, far: false }, c).then((f) => { f.o.d0 = this.q.tree0; f.o.d1 = this.q.tree1; }));
    }
    for (let t = 0; t < 3; t++) {
      const ix: number[] = [];
      for (let i = 0; i < R.count; i++) if (R.t[i] === t) ix.push(i);
      const m = new Float32Array(ix.length * 16);
      ix.forEach((i, k) => {
        writeMatrix(m, k, R.x[i], R.y[i], R.z[i] - 0.12 * R.s[i], R.r[i], 0, R.s[i]);
        if (R.s[i] > 0.55) this.col.addPost(R.x[i], R.z[i], -R.y[i], R.s[i] * 0.72, R.s[i] * 0.95);
      });
      jobs.push(this.field(this.forest, `rock_${t}`, m, { d0: 36, d1: 240, cls: 'rock', shadow: true }));
    }
  }

  private modules(jobs: Promise<unknown>[]) {
    const all = new Map<string, number[][]>();
    for (const zone of Object.values(this.w.placements)) for (const [id, l] of Object.entries(zone)) {
      const t = all.get(id);
      if (t) t.push(...l); else all.set(id, [...l]);
    }
    all.forEach((l, id) => {
      const m = new Float32Array(l.length * 16), rule = RULES.find(([r]) => r.test(id))![1], fence = /rail|fence/.test(id), h = id === 'fence' ? 1 : 1.15;
      l.forEach((p, k) => {
        const [x, y, z, yaw, pitch, sx, sy, sz] = p;
        writeMatrix(m, k, x, y, z, yaw, pitch, sx, sy, sz);
        if (fence) { const L = 2 * sx, c = Math.cos(pitch) * L; this.col.addFence(x, z, -y, x + Math.cos(yaw) * c, z + Math.sin(pitch) * L, -(y + Math.sin(yaw) * c), h); }
        if (id.startsWith('lantern')) {
          const up = id === 'lantern_post' ? 2.55 : id === 'lantern_hook' ? 2.2 : 0, fw = id === 'lantern_hook' ? 0.6 : id === 'lantern_post' ? 0 : 0.35;
          this.lamps.push(new Vector3(x + Math.cos(yaw) * fw, z + up, -(y + Math.sin(yaw) * fw)));
          this.violet.push(id === 'lantern_dark');
          if (up) this.col.addPost(x, z, -y, 0.12, 2.6);
        }
      });
      jobs.push(this.field(this.built, id, m, { ...rule }).then(async () => {
        const g = (await this.assets.get(id, true)).col;
        if (g && !fence) for (let k = 0; k < l.length; k++) this.col.addInstance(id, g, new Matrix4().fromArray(m, k * 16));
      }));
    });
    const [hx, hy] = layout.darkElf.hall, h = layout.levels[1].z;
    for (let i = 0; i < 8; i++) { const b = ((layout.spiral.phase + 45 + 45 * i) * Math.PI) / 180; this.lamps.push(new Vector3(Math.cos(b) * 30, h + 9.3, -Math.sin(b) * 30)); this.violet.push(false); }
    this.lamps.push(new Vector3(hx, layout.darkElf.floorZ + 3.6, -hy));
    this.violet.push(true);
  }

  /** Daun dan sulur: sisi dahan, lengkung akar besar, dan tajuk. */
  private leaves(jobs: Promise<unknown>[]) {
    const S: number[] = [], SC: number[] = [], I: number[] = [], IC: number[] = [], r = mulberry(33), one = new Float32Array(16);
    const add = (out: number[], col: number[], x: number, y: number, z: number, yaw: number, pitch: number, s: number) => { writeMatrix(one, 0, x, y, z, yaw, pitch, s); out.push(...one); const b = 0.8 + r() * 0.35; col.push(b * (0.8 + r() * 0.3), b, b * 0.68); };
    for (const l of this.w.json.levels) for (const b of l.branches) for (let i = 7; i < b.p.length - 1; i += 2) {
      const [x, y, z, rad] = b.p[i], n = b.p[i + 1], yaw = Math.atan2(n[1] - y, n[0] - x), t = i / b.p.length;
      for (const sg of [-1, 1]) {
        if (r() < 0.62) { const a = yaw + (sg * Math.PI) / 2 + (r() - 0.5) * 0.7, d = rad * (0.95 + r() * 0.35) + 1.2; add(S, SC, x + Math.cos(a) * d, y + Math.sin(a) * d, z - 1.6 - r() * 5, a, -0.25 - r() * 0.4, 0.75 + r() * 0.75); }
        if (r() < 0.55) { const d = rad * (0.93 + r() * 0.1), a = yaw + (sg * Math.PI) / 2; add(I, IC, x + Math.cos(a) * d, y + Math.sin(a) * d, z - 0.7 - r() * 0.8, a + Math.PI * (r() < 0.5 ? 1 : 0), 0, 0.8 + r() * 1.3); }
      }
      if (t > 0.72) for (let k = 0; k < 2; k++) { const a = r() * 6.28; add(S, SC, x + Math.cos(a) * rad * 1.5, y + Math.sin(a) * rad * 1.5, z + (r() < 0.45 ? 7 + r() * 5 : -4 - r() * 5), a, 0, 0.9 + r() * 0.8); }
    }
    for (const root of this.w.json.roots) for (let i = 2; i < root.length - 1; i += 2) {
      const [x, y, z, rad] = root[i], g = this.w.groundSafe(x, y);
      if (z - rad - g < 4 || Math.hypot(x, y) < 140) continue;
      const n = root[i + 1], yaw = Math.atan2(n[1] - y, n[0] - x);
      for (const sg of [-1, 1]) if (r() < 0.8) { const a = yaw + (sg * Math.PI) / 2; add(I, IC, x + Math.cos(a) * rad * 0.85, y + Math.sin(a) * rad * 0.85, z - rad * 0.35, a + Math.PI, 0, Math.min(1.5, (z - rad - g) / 5) * (0.6 + r() * 0.6)); }
    }
    jobs.push(this.field(this.crown, 'spray', Float32Array.from(S), { d0: 45, d1: 420, cls: 'spray', wind: 'leaf' }, Float32Array.from(SC)));
    jobs.push(this.field(this.crown, 'ivy', Float32Array.from(I), { d0: 50, d1: 220, cls: 'ivy', wind: 'hang' }, Float32Array.from(IC)));
    const C = this.w.crown, m = new Float32Array(C.length * 16), c = new Float32Array(C.length * 3);
    C.forEach(([x, y, z, s, yaw, t], i) => { writeMatrix(m, i, x, y, z, yaw, 0, s, s, s * 0.8); const v = (hash2(i, 5) % 100) / 100; c.set([t * (0.84 + v * 0.26), t, t * (0.7 + v * 0.12)], i * 3); });
    jobs.push(this.field(this.crown, 'puff', m, { d0: this.q.preset === 'low' ? 1 : 230, d1: 1e5, cls: 'puff', far: true, lodStep: 14 }, c));
  }

  update(cam: Vector3, focus: Vector3, dt: number) {
    let rebuilt = 0;
    for (const f of this.fields) { void rebuilt; f.update(cam); rebuilt++; }
    if (!this.pool.length) return;
    const near = this.lamps.map((p, i) => [p.distanceToSquared(focus), i]).filter((a) => a[0] < 1200).sort((a, b) => a[0] - b[0]).slice(0, this.pool.length);
    const free = this.pool.filter((l) => !near.some(([, i]) => l.userData.i === i));
    for (const [d, i] of near) {
      let l = this.pool.find((x) => x.userData.i === i);
      if (!l) { l = free.pop()!; l.userData.i = i; l.position.copy(this.lamps[i]); l.color.set(this.violet[i] ? 0x9a6cff : 0xffa850); l.intensity = 0; }
      const on = (this.violet[i] ? 60 : 42) * Math.max(0, 1 - d / 1200);
      l.intensity += (on - l.intensity) * Math.min(1, dt * 4);
    }
    for (const l of free) l.intensity *= Math.exp(-dt * 6);
  }
  get tris() { return this.fields.reduce((s, f) => s + f.tris, 0); }
}

import layout from '../data/layout.json';
import trees from '../data/trees.json';
import { assetUrl, fetchRetry } from '../config/target';
import { clamp, fbm, lerp, smooth } from '../core/math';

export { layout };
export interface PathData { id: string; w: number; bridge: [number, number] | null; pts: number[][] }
export interface BranchData { zone: string; p: number[][] }
export interface LevelData {
  id: string; name: string; kind: 'village' | 'hall'; z: number; rin: number; rout: number; rf: number;
  landings: number[]; doors: number[]; branches: BranchData[]; bridges: number[][][];
}
export interface WorldJson {
  half: number; grid: number; n: number; zmin: number; zmax: number; areaZ: Record<string, number>; paths: PathData[];
  river: { split: number; pts: number[][] }; roots: number[][][]; helix: { pts: number[][]; landings: number[] }[];
  levels: LevelData[]; houses: number[][]; darkStair: number[][]; outposts: { id: string; name: string; x: number; y: number; z: number }[];
  trees: { count: number; chunks: number[] }; rocks: { count: number; chunks: number[] };
}
export type Placement = [number, number, number, number, number, number, number, number];
export interface Scatter { x: Float32Array; y: Float32Array; z: Float32Array; s: Float32Array; r: Float32Array; t: Uint8Array; v: Uint8Array; chunks: number[]; count: number }

/** Jenis pohon menurut indeks di trees.bin; dibuat oleh tools/trees/build.mjs. */
export const TREES = trees.map((t) => ({ ...t, bush: t.id.includes('bush') }));
/** Warna acak per pohon: dari hijau dingin ke zaitun hangat. */
export function treeTint(v: number): [number, number, number] {
  const b = 0.84 + ((v * 97) % 1) * 0.3;
  return [b * (0.86 + v * 0.3), b * (0.97 + v * 0.06), b * (0.94 - v * 0.2)];
}

const HOLE = 65535;
async function pixels(url: string) {
  const bmp = await createImageBitmap(await (await fetchRetry(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, bmp.width, bmp.height);
}

export class WorldData {
  json!: WorldJson;
  placements!: Record<string, Record<string, Placement[]>>;
  crown!: number[][];
  height!: Float32Array;
  cover!: Uint8Array;
  /** Kerapatan rumput 0..255 per 1 m, baris pertama di selatan. */
  lawn!: Uint8Array;
  lawnSize = 0;
  trees!: Scatter;
  rocks!: Scatter;
  private riverCells = new Map<number, number[]>();
  private outerRiver: number[][] = [];

  async load(progress: (f: number) => void) {
    let done = 0;
    const get = async <T>(f: string, as: 'json' | 'arrayBuffer') => {
      const r = (await (await fetchRetry(assetUrl(`world/${f}`)))[as]()) as T;
      progress(++done / 8);
      return r;
    };
    const lawn = pixels(assetUrl('world/lawn.webp')).then((v) => { progress(++done / 8); return v; });
    const [json, placements, crown, h, cover, trees, rocks] = await Promise.all([
      get<WorldJson>('world.json', 'json'), get<WorldData['placements']>('placements.json', 'json'), get<number[][]>('crown.json', 'json'),
      get<ArrayBuffer>('height.bin', 'arrayBuffer'), get<ArrayBuffer>('cover.bin', 'arrayBuffer'), get<ArrayBuffer>('trees.bin', 'arrayBuffer'), get<ArrayBuffer>('rocks.bin', 'arrayBuffer'),
    ]);
    Object.assign(this, { json, placements, crown, cover: new Uint8Array(cover) });
    const { data, width, height: rows } = await lawn;
    this.lawnSize = width;
    this.lawn = new Uint8Array(width * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < width; i++) this.lawn[(rows - 1 - j) * width + i] = data[(j * width + i) * 4];
    const q = new Uint16Array(h), k = (json.zmax - json.zmin) / 65535;
    this.height = Float32Array.from(q, (v) => (v === HOLE ? NaN : v * k + json.zmin));
    const last = json.river.pts[json.river.pts.length - 1];
    this.outerRiver = [[last[0], last[1], last[2], 22], [400, -1000, 53, 30], [250, -1350, 50, 40], [420, -1800, 47, 52], [120, -2400, 44, 62], [560, -3200, 41, 80], [200, -4600, 38, 100]];
    json.river.pts.forEach((p, i) => {
      const key = Math.floor((p[0] + 900) / 50) + 100 * Math.floor((p[1] + 900) / 50);
      const l = this.riverCells.get(key);
      if (l) l.push(i); else this.riverCells.set(key, [i]);
    });
    this.trees = this.unpack(trees, json.trees.chunks);
    this.rocks = this.unpack(rocks, json.rocks.chunks);
  }

  private unpack(buf: ArrayBuffer, chunks: number[]): Scatter {
    const n = buf.byteLength / 8, dv = new DataView(buf);
    const o: Scatter = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), s: new Float32Array(n), r: new Float32Array(n), t: new Uint8Array(n), v: new Uint8Array(n), chunks, count: n };
    for (let i = 0; i < n; i++) {
      const p = i * 8;
      o.x[i] = dv.getInt16(p, true) / 40;
      o.y[i] = dv.getInt16(p + 2, true) / 40;
      o.s[i] = dv.getUint8(p + 4) / 50;
      o.r[i] = (dv.getUint8(p + 5) / 256) * Math.PI * 2;
      o.t[i] = dv.getUint8(p + 6);
      o.v[i] = dv.getUint8(p + 7);
      o.z[i] = this.groundSafe(o.x[i], o.y[i]);
    }
    return o;
  }

  /** Elevasi terrain; NaN di lubang poros Dark Elf. */
  ground(x: number, y: number): number {
    const { half, grid, n } = this.json;
    if (Math.abs(x) > half || Math.abs(y) > half) return this.outer(x, y);
    const fx = clamp((x + half) / grid, 0, n - 1.001), fy = clamp((y + half) / grid, 0, n - 1.001);
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, H = this.height, a = j * n + i;
    // segitiga yang sama dengan mesh terrain agar kaki tidak melayang
    return u + v <= 1 ? H[a] + (H[a + 1] - H[a]) * u + (H[a + n] - H[a]) * v : H[a + n + 1] + (H[a + n] - H[a + n + 1]) * (1 - u) + (H[a + 1] - H[a + n + 1]) * (1 - v);
  }
  groundSafe(x: number, y: number) {
    const h = this.ground(x, y);
    return Number.isNaN(h) ? 100 : h;
  }
  lawnAt(x: number, y: number) {
    const { half } = this.json, i = Math.floor(x + half), j = Math.floor(y + half), M = this.lawnSize;
    return i < 0 || j < 0 || i >= M || j >= M ? 0 : this.lawn[j * M + i] / 255;
  }
  coverAt(x: number, y: number) {
    const { half, grid, n } = this.json;
    if (Math.abs(x) > half || Math.abs(y) > half) return 0.8;
    return this.cover[Math.round((y + half) / grid) * n + Math.round((x + half) / grid)] / 255;
  }
  /** Bentang di luar batas playable, hanya untuk latar dan titik pandang 4 km. */
  outer(x: number, y: number): number {
    const { half } = this.json, cx = clamp(x, -half, half), cy = clamp(y, -half, half), d = Math.hypot(x - cx, y - cy);
    const e = d < 420 ? this.edge(cx, cy) : 0, r = Math.hypot(x, y);
    let hills = 88 + fbm(x / 900 + 3, y / 900, 4) * 62 + fbm(x / 210, y / 210 + 9, 3) * 13 + smooth(r, 2600, 5200) * 190 * (0.45 + 0.55 * fbm(x / 1500 + 8, y / 1500, 2));
    if (y > 0) hills += smooth(y, 500, 1700) * 80;
    const vx = layout.vista.x, vy = layout.vista.y, dv = Math.hypot(x - vx, y - vy);
    hills = lerp(layout.vista.z + fbm(x / 26, y / 26, 3) * 1.2 - Math.max(0, (y - vy - 8) * 0.2), hills, smooth(dv, 20, 420));
    let h = lerp(e, hills, smooth(d, 0, 420));
    if (y < -790) {
      const [rd, lev, hw] = this.outerRiverAt(x, y);
      h = lerp(lev - 3, h, smooth(rd, hw * 0.8, hw + 170));
    }
    return h;
  }
  private edge(x: number, y: number) {
    const { half, grid, n } = this.json;
    return this.height[Math.round((y + half) / grid) * n + Math.round((x + half) / grid)];
  }
  private outerRiverAt(x: number, y: number): [number, number, number] {
    let best = 1e9, lev = 0, hw = 0;
    for (let i = 0; i < this.outerRiver.length - 1; i++) {
      const a = this.outerRiver[i], b = this.outerRiver[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
      if (d < best) { best = d; lev = lerp(a[2], b[2], t); hw = lerp(a[3], b[3], t); }
    }
    return [best, lev, hw];
  }
  get outerRiverNodes() { return this.outerRiver; }

  /** Sungai terdekat: [jarak ke tengah, elevasi muka air, setengah lebar] atau null bila >50 m. */
  river(x: number, y: number): [number, number, number] | null {
    const ci = Math.floor((x + 900) / 50), cj = Math.floor((y + 900) / 50), P = this.json.river.pts;
    let best = 2500, k = -1;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) for (const q of this.riverCells.get(i + 100 * j) ?? []) {
      const d = (P[q][0] - x) ** 2 + (P[q][1] - y) ** 2;
      if (d < best) { best = d; k = q; }
    }
    return k < 0 ? null : [Math.sqrt(best), P[k][2], P[k][3]];
  }
  pathDistance(x: number, y: number) {
    let best = 1e9;
    for (const p of this.json.paths) for (const q of p.pts) best = Math.min(best, Math.hypot(q[0] - x, q[1] - y) - p.w / 2);
    return best;
  }
}

/** Radius rongga batang pada elevasi z (0 di luar rentang rongga). */
export function hollowRadius(z: number) {
  const tab = (t: number[][]) => {
    if (z <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) if (z <= t[i][0]) return lerp(t[i - 1][1], t[i][1], (z - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
    return t[t.length - 1][1];
  };
  return tab(layout.trunk.profile) - tab(layout.trunk.wall);
}
export const isInsideTrunk = (x: number, y: number, z: number) => z > 98 && z < layout.trunk.hollowTop + 20 && Math.hypot(x, y) < hollowRadius(z) + 1;
export function isUnderground(x: number, y: number, z: number) {
  const { shaft: [sx, sy], hall: [hx, hy] } = layout.darkElf;
  if (z > 101) return false;
  if (Math.hypot(x - sx, y - sy) < 10 && z < 99.2) return true;
  const dx = hx - sx, dy = hy - sy, t = clamp(((x - sx) * dx + (y - sy) * dy) / (dx * dx + dy * dy), 0, 1);
  return z < 58 && Math.hypot(x - sx - dx * t, y - sy - dy * t) < 52;
}

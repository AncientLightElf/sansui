import { Box3, BufferAttribute, Group, Mesh, Vector3, type BufferGeometry } from 'three';
import type { Assets, Model } from '../assets/loader';
import type { Collision } from '../collision/collision';
import type { Materials } from './materials';
import type { WorldData } from './data';
import type { Quality } from '../quality/quality';

interface Zone {
  id: string; box: Box3; load: number; near: number; keep: boolean; shadow: boolean;
  state: 'idle' | 'loading' | 'ready' | 'error'; model?: Model; root?: Group; lods?: Group[]; seen: number; retry: number; lod: number;
}

/** Streaming GLB berzona: muat menurut jarak kotak, tukar LOD, buang setelah lama jauh. */
export class Zones {
  readonly group = new Group();
  private zones: Zone[] = [];
  private farBranches = new Map<string, Mesh>();
  private busy = 0;
  tris = 0;
  onError: (id: string) => void = () => {};

  constructor(private assets: Assets, private lib: Materials, private col: Collision, private w: WorldData, q: Quality) {
    const k = q.detail, low = q.preset === 'low';
    const rule = (id: string): Partial<Zone> | null => {
      if (/^batang_luar/.test(id)) return { load: 1e6, near: 110 * k, keep: true };
      if (/^batang_dalam/.test(id)) return { load: 90, near: low ? 30 : 60 };
      if (/^akar_/.test(id)) return { load: 1400, near: 80 * k, keep: !low, shadow: true };
      if (id === 'tajuk') return { load: 1e6, near: 1e6, keep: true };
      if (/^tingkat-aula/.test(id)) return { load: 90, near: 60 };
      if (/^tingkat-.*-b\d/.test(id)) return { load: 330 * k, near: 80 * k, shadow: true };
      if (/^tingkat-/.test(id)) return { load: 90, near: 40 };
      if (/^jembatan-gantung/.test(id)) return { load: 330 * k, near: 1e6 };
      if (id === 'dark-elf') return { load: 160, near: 1e6 };
      if (id === 'tebing') return { load: 900, near: 1e6, keep: true };
      if (id === 'gerbang') return { load: 520 * k, near: 95 * k, shadow: true };
      if (/^(guild|portal|paviliun|jembatan-selatan)$/.test(id)) return { load: 420 * k, near: 1e6, shadow: true };
      return null;
    };
    for (const [id, e] of Object.entries(assets.manifest)) {
      const r = rule(id);
      if (r) this.zones.push({ id, box: new Box3(new Vector3(...e.min), new Vector3(...e.max)), load: 0, near: 0, keep: false, shadow: false, state: 'idle', seen: 0, retry: 0, lod: -1, ...r });
    }
  }

  private dist(z: Zone, p: Vector3) {
    if (z.id.startsWith('batang_dalam') || z.id.startsWith('tingkat-aula')) {
      // Isi batang hanya relevan dari dalam atau dekat pintunya.
      const r = Math.hypot(p.x, p.z), dy = Math.max(z.box.min.y - p.y, p.y - z.box.max.y, 0), R = Math.max(z.box.max.x, 40);
      return Math.max(dy, r - R);
    }
    return z.box.distanceToPoint(p);
  }

  update(p: Vector3, now: number, burst = false) {
    this.tris = 0;
    for (const z of this.zones) {
      const d = this.dist(z, p);
      if (d < z.load) {
        z.seen = now;
        if ((z.state === 'idle' || (z.state === 'error' && now > z.retry)) && (burst || this.busy < 5)) void this.load(z);
      } else if (z.state === 'ready' && !z.keep && now - z.seen > 20 && d > z.load * 1.25) this.unload(z);
      if (z.state !== 'ready') continue;
      const lod = d < z.near * (z.lod === 0 ? 1.12 : 1) ? 0 : 1;
      if (lod !== z.lod) { z.lod = lod; for (const g of z.lods!) g.visible = false; z.lods![lod].visible = true; }
      for (const q of z.model!.lods[lod]) this.tris += (q.geo.index?.count ?? 0) / 3;
    }
  }

  private async load(z: Zone) {
    z.state = 'loading';
    this.busy++;
    try {
      const m = await this.assets.get(z.id);
      z.model = m;
      z.root = new Group();
      z.root.name = z.id;
      z.lods = m.lods.map((parts) => {
        const g = new Group();
        for (const q of parts) {
          const mesh = new Mesh(q.geo, this.lib.get(q.mat, /Leaves|Ivy/.test(q.mat) ? ':zone' : ''));
          mesh.applyMatrix4(q.matrix);
          mesh.matrixAutoUpdate = false;
          mesh.castShadow = z.shadow;
          mesh.receiveShadow = true;
          g.add(mesh);
        }
        g.visible = false;
        z.root!.add(g);
        return g;
      });
      if (m.lods[0] === m.lods[1]) z.lods[1] = z.lods[0];
      await this.lib.ready();
      if (m.col) this.col.addStatic(z.id, m.col);
      this.group.add(z.root);
      const far = this.farBranches.get(z.id);
      if (far) far.visible = false;
      z.state = 'ready';
      z.lod = -1;
    } catch {
      z.state = 'error';
      z.retry = performance.now() / 1000 + 6;
      this.onError(z.id);
    } finally {
      this.busy--;
    }
  }

  private unload(z: Zone) {
    this.group.remove(z.root!);
    for (const l of z.model!.lods) for (const q of l) q.geo.dispose();
    this.col.remove(z.id);
    this.assets.release(z.id);
    const far = this.farBranches.get(z.id);
    if (far) far.visible = true;
    Object.assign(z, { state: 'idle', model: undefined, root: undefined, lods: undefined, lod: -1 });
  }

  /** Dahan jauh dipecah per cabang supaya tiap potong padam saat versi dekatnya sudah dimuat. */
  async initFar() {
    const m = await this.assets.get('dahan_jauh', true);
    const list = this.w.json.levels.flatMap((l) => l.branches.map((b) => ({ id: b.zone, z: l.z, p: b.p })));
    for (const part of m.lods[0]) {
      const pos = part.geo.getAttribute('position'), idx = part.geo.index!, buckets = new Map<string, number[]>();
      for (let i = 0; i < idx.count; i += 3) {
        const [a, b, c] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)], x = pos.getX(a), y = -pos.getZ(a), h = pos.getY(a);
        let best = 1e9, id = '';
        for (const q of list) if (Math.abs(q.z - h) < 60) for (let k = 0; k < q.p.length; k += 4) { const d = Math.hypot(q.p[k][0] - x, q.p[k][1] - y); if (d < best) { best = d; id = q.id; } }
        const l = buckets.get(id);
        if (l) l.push(a, b, c); else buckets.set(id, [a, b, c]);
      }
      buckets.forEach((l, id) => {
        const g = part.geo.clone() as BufferGeometry;
        g.setIndex(new BufferAttribute(new Uint16Array(l), 1));
        const mesh = new Mesh(g, this.lib.get(part.mat));
        this.farBranches.set(id, mesh);
        this.group.add(mesh);
      });
    }
  }

  /** Zona yang wajib ada (geometri dan tabrakan) sebelum karakter boleh berdiri di p. */
  ready(p: Vector3, r = 14) {
    return this.zones.every((z) => z.state === 'ready' || z.box.distanceToPoint(p) > r);
  }
  get stats() {
    const c = { siap: 0, memuat: 0, gagal: 0, total: this.zones.length };
    for (const z of this.zones) { if (z.state === 'ready') c.siap++; else if (z.state === 'loading') c.memuat++; else if (z.state === 'error') c.gagal++; }
    return c;
  }
}

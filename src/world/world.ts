import { Group, Scene, Vector3, type WebGLRenderer } from 'three';
import { Assets } from '../assets/loader';
import { Collision } from '../collision/collision';
import { damp } from '../core/math';
import type { Quality } from '../quality/quality';
import { TREES, hollowRadius, isUnderground, WorldData } from './data';
import { Grass } from './grass';
import { GroundCover } from './groundcover';
import { Impostors } from './impostor';
import { Lifts } from './lifts';
import { Materials } from './materials';
import { Props } from './props';
import { shared } from './shading';
import { makeShafts } from './shafts';
import { Sky } from './sky';
import { Terrain } from './terrain';
import { Water } from './water';
import { Zones } from './zones';

export const FAR = 9000;
const FORWARD = new Vector3(0, -1, 0);

export class World {
  readonly scene = new Scene();
  readonly data = new WorldData();
  readonly assets = new Assets();
  readonly lib: Materials;
  readonly col = new Collision(this.data);
  readonly lifts = new Lifts();
  readonly water = new Water();
  readonly sky: Sky;
  terrain!: Terrain;
  cover!: GroundCover;
  grass!: Grass;
  props!: Props;
  zones!: Zones;
  impostors!: Impostors;
  private outdoor: Group[] = [];

  constructor(private renderer: WebGLRenderer, readonly q: Quality) {
    this.lib = new Materials(renderer, q);
    this.sky = new Sky(q);
  }

  async init(progress: (f: number, label: string) => void) {
    const { data, assets, lib, q, scene } = this;
    progress(0.02, 'Membaca peta Yggdrasil');
    await Promise.all([assets.init(), data.load((f) => progress(0.02 + f * 0.12, 'Membaca peta Yggdrasil')), lib.loadShared()]);
    progress(0.16, 'Menyusun tanah dan sungai');
    this.terrain = new Terrain(data, lib, q);
    this.cover = new GroundCover(data, q);
    this.grass = new Grass(data, q);
    this.props = new Props(assets, lib, data, q, this.col);
    this.zones = new Zones(assets, lib, this.col, data, q);
    await Promise.all([this.terrain.init(), this.sky.init(lib, this.renderer, scene), this.water.init(assets, lib, data, this.sky.sunColor)]);
    progress(0.34, 'Menanam hutan');
    await Promise.all([this.props.init((f) => progress(0.34 + f * 0.36, 'Menanam hutan')), this.cover.init(assets, lib), this.lifts.init(assets, lib, this.col), this.zones.initFar()]);
    const trees = await Promise.all(TREES.filter((t) => !t.bush).map((t) => assets.get(t.id, true)));
    for (const t of trees) for (const p of t.lods[0]) lib.get(p.mat);
    await lib.ready();
    progress(0.74, 'Membentuk cakrawala');
    this.impostors = new Impostors(this.renderer, trees, lib, q, this.sky.sunColor, this.sky.ambientColor);
    this.impostors.build(data);
    this.outdoor = [this.terrain.group, this.impostors.group, this.cover.group, this.grass.group, this.props.forest, this.props.crown, this.water.group];
    if (q.preset !== 'low') scene.add(makeShafts(data, q.preset === 'high' ? 620 : 320, this.sky.sunColor));
    scene.add(this.sky.group, ...this.outdoor, this.props.built, this.zones.group, this.lifts.group);
  }

  /** Muat semua zona di sekitar titik sampai siap dipijak. */
  async prepare(p: Vector3, progress?: (f: number) => void, timeout = 45000) {
    const t0 = performance.now();
    this.terrain.settle(p);
    for (;;) {
      this.zones.update(p, performance.now() / 1000, true);
      const s = this.zones.stats;
      progress?.(s.siap / Math.max(1, s.siap + s.memuat));
      if (s.memuat === 0 && this.zones.ready(p)) break;
      if (performance.now() - t0 > timeout) throw new Error('Zona sekitar belum termuat');
      await new Promise((r) => setTimeout(r, 50));
    }
    await this.lib.ready();
  }

  update(dt: number, time: number, cam: Vector3, focus: Vector3, dir = FORWARD) {
    shared.uTime.value = time;
    shared.uPlayer.value.copy(focus);
    const r = Math.hypot(cam.x, cam.z), inside = cam.y > 99 && cam.y < 1100 && r < hollowRadius(cam.y) + 4 ? 1 : 0, under = isUnderground(cam.x, -cam.z, cam.y) ? 1 : 0;
    shared.uCamIn.value = damp(shared.uCamIn.value, inside, 2.4, dt);
    shared.uCamUnder.value = damp(shared.uCamUnder.value, under, 2.4, dt);
    const deep = under && cam.y < 88;
    for (const g of this.outdoor) g.visible = !deep;
    this.sky.group.children.forEach((c) => { if ('isMesh' in c) c.visible = !deep; });
    this.sky.sun.castShadow = !under && !(inside && r < hollowRadius(cam.y) - 14);
    this.terrain.update(cam);
    this.cover.update(cam);
    if (!deep) this.grass.update(cam, dir);
    this.props.update(cam, focus, dt);
    this.zones.update(cam, performance.now() / 1000);
    this.sky.update(cam, FAR);
  }
}

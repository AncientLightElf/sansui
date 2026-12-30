import { Group, Mesh, Vector3 } from 'three';
import { layout } from './data';
import type { Assets } from '../assets/loader';
import type { Materials } from './materials';
import type { Collision } from '../collision/collision';

export const STOPS = [{ z: 100.05, name: 'Lantai Akar' }, ...layout.levels.map((l) => ({ z: l.z, name: l.name }))];
const VMAX = 38, ACC = 9;

export class Lift {
  readonly root = new Group();
  z = STOPS[0].z;
  dz = 0;
  goal = 0;
  private v = 0;
  hold = false;
  constructor(readonly x: number) { this.root.position.set(x, this.z, 0); }
  get moving() { return Math.abs(STOPS[this.goal].z - this.z) > 0.001; }
  get stop() { return this.moving ? -1 : this.goal; }

  call(i: number) {
    this.goal = i;
    // Lift yang jauh dari pandangan langsung didekatkan; menunggu 25 detik tidak menambah apa pun.
    const d = STOPS[i].z - this.z;
    if (Math.abs(d) > 70 && !this.hold) this.z = STOPS[i].z - Math.sign(d) * 70;
  }
  has(p: Vector3, pad = 0) { return Math.hypot(p.x - this.x, p.z) < layout.lift.radius + pad && p.y > this.z - 0.8 && p.y < this.z + 3.5; }

  update(dt: number, clear: boolean) {
    const goal = STOPS[this.goal].z, d = goal - this.z, z0 = this.z;
    if (Math.abs(d) < 0.01 && Math.abs(this.v) < 0.3) { this.z = goal; this.v = 0; }
    else if (clear) {
      const want = Math.sign(d) * Math.min(VMAX, Math.sqrt(2 * ACC * Math.abs(d)) * 0.92 + 0.05);
      this.v += Math.max(-ACC * 1.6 * dt, Math.min(ACC * dt, want - this.v)) ;
      if (Math.abs(want) < Math.abs(this.v) && Math.sign(want) === Math.sign(this.v)) this.v = want;
      this.z += this.v * dt;
      if ((goal - this.z) * d < 0) this.z = goal;
    } else this.v = 0;
    this.dz = this.z - z0;
    this.root.position.y = this.z;
  }
  get speed() { return Math.abs(this.v); }
}

export class Lifts {
  readonly group = new Group();
  readonly cars = [new Lift(layout.lift.offset), new Lift(-layout.lift.offset)];

  async init(assets: Assets, lib: Materials, col: Collision) {
    const m = await assets.get('lift');
    for (const c of this.cars) {
      for (const p of m.lods[0]) { const mesh = new Mesh(p.geo, lib.get(p.mat)); mesh.applyMatrix4(p.matrix); mesh.receiveShadow = true; c.root.add(mesh); }
      this.group.add(c.root);
      col.platforms.push((p) => (Math.hypot(p.x - c.x, p.z) < layout.lift.radius + 0.2 ? c.z : null));
      col.blockers.push((p, r) => this.fence(c, p, r));
    }
  }
  /** Poros kosong tertutup; saat bergerak penumpang tertahan di dalam keranjang. */
  private fence(c: Lift, p: Vector3, r: number) {
    if (p.y < 99 || p.y > 1050) return;
    const dx = p.x - c.x, d = Math.hypot(dx, p.z) || 1e-4, R = layout.lift.radius, here = p.y > c.z - 0.8 && p.y < c.z + 3.2;
    if (here && d < R - 0.05) {
      const open = !c.moving && Math.abs(p.z) < 1.25, lim = R - r - 0.15;
      if (!open && d > lim) { p.x = c.x + (dx / d) * lim; p.z = (p.z / d) * lim; }
    } else if (here && !c.moving) {
      if (Math.abs(p.z) > 1.25 - r * 0.4 && d < R + 0.15 + r) { p.x = c.x + (dx / d) * (R + 0.15 + r); p.z = (p.z / d) * (R + 0.15 + r); }
    } else if (d < R + 0.2 + r) { p.x = c.x + (dx / d) * (R + 0.2 + r); p.z = (p.z / d) * (R + 0.2 + r); }
  }
  /** Penumpang ikut naik/turun persis sebesar gerak lantai pada frame ini. */
  update(dt: number, clear: boolean, rider: Vector3) {
    for (const c of this.cars) {
      const on = c.has(rider, -0.1);
      c.hold = on;
      c.update(dt, clear || !on);
      if (on) rider.y += c.dz;
    }
  }
  riding(p: Vector3) { return this.cars.find((c) => c.has(p, -0.1)) ?? null; }
  nearest(p: Vector3) {
    const i = STOPS.findIndex((s) => Math.abs(s.z - p.y) < 2.5);
    if (i < 0) return null;
    const c = this.cars.reduce((a, b) => (Math.hypot(p.x - a.x, p.z) < Math.hypot(p.x - b.x, p.z) ? a : b));
    return Math.hypot(p.x - c.x, p.z) < 7.5 ? { car: c, stop: i } : null;
  }
}

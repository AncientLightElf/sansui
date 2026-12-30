import { Vector3 } from 'three';
import type { Collision } from '../collision/collision';
import { clamp, damp, wrapAngle } from '../core/math';
import { isInsideTrunk, isUnderground, type WorldData } from '../world/data';
import type { Lifts } from '../world/lifts';
import type { Motion } from './avatar';

export type Surface = 'tanah' | 'rumput' | 'kayu' | 'batu' | 'air';
const R = 0.34, H = 1.7, G = 17, WALK = 2.6, RUN = 7.6, SWIM = 2.6, LIMIT = 793;

/** Pengendali kapsul: gerak relatif kamera, tangga, lereng, renang, dan titik aman. */
export class Player {
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  yaw = Math.PI / 2;
  grounded = true;
  swimming = false;
  speed = 0;
  surface: Surface = 'tanah';
  motion: Motion = 'idle';
  stride = 0;
  readonly safe = new Vector3();
  private safeT = 0;
  private acc = 0;
  private air = 0;
  private peak = 0;
  private readonly prev = new Vector3();
  private readonly hit = { floor: 0, hitCeil: false };
  onStep: (s: Surface, run: boolean) => void = () => {};
  onLand: (v: number) => void = () => {};
  onJump: () => void = () => {};
  onLost: () => void = () => {};

  constructor(private col: Collision, private w: WorldData, private lifts: Lifts) {}

  place(p: Vector3, yaw?: number) {
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    const f = this.col.floorBelow(p, 6);
    if (f > -1e6) this.pos.y = f;
    this.safe.copy(this.pos);
    this.peak = this.pos.y;
    this.grounded = true;
    this.air = 0;
    if (yaw !== undefined) this.yaw = yaw;
  }

  update(dt: number, mx: number, my: number, camYaw: number, run: boolean, jump: boolean) {
    const car = this.lifts.riding(this.pos);
    if (jump && (this.grounded || this.air < 0.12 || this.swimming) && !(car && car.moving)) {
      this.vel.y = this.swimming ? 4.2 : 6.3;
      this.grounded = false;
      this.air = 1;
      this.onJump();
    }
    this.acc = Math.min(this.acc + dt, 0.1);
    const step = 1 / 90;
    while (this.acc >= step) { this.step(step, mx, my, camYaw, run); this.acc -= step; }

    const horiz = this.speed;
    this.motion = !this.grounded && !this.swimming && this.air > 0.14 ? 'jump' : horiz > WALK * 1.25 ? 'run' : horiz > 0.25 ? 'walk' : 'idle';
    if (this.grounded || this.swimming) {
      this.stride += horiz * dt;
      const len = this.swimming ? 2.2 : horiz > WALK * 1.25 ? 1.55 : 0.82;
      if (this.stride > len) { this.stride = 0; this.surface = this.surfaceAt(); this.onStep(this.surface, horiz > WALK * 1.25); }
      this.safeT += dt;
      if (this.safeT > 0.8 && this.grounded && !car) { this.safeT = 0; this.safe.copy(this.pos); }
    }
    if (this.pos.y < this.peak - 42 || this.pos.y < 18 || !Number.isFinite(this.pos.y)) this.onLost();
  }

  private step(dt: number, mx: number, my: number, cy: number, run: boolean) {
    const p = this.pos, v = this.vel, amount = Math.min(1, Math.hypot(mx, my));
    this.prev.copy(p);
    const riv = this.col.terrain(p) > -1e6 ? this.w.river(p.x, -p.z) : null, depth = riv && riv[0] < riv[2] + 2.5 ? riv[1] - p.y : -1;
    this.swimming = depth > 1.05 || (this.swimming && depth > 0.9);
    const top = this.swimming ? SWIM : run ? RUN : WALK, wade = depth > 0.25 ? 1 - clamp(depth, 0, 1) * 0.4 : 1;
    let tx = 0, tz = 0;
    if (amount > 0.05) {
      const fx = Math.cos(cy), fz = -Math.sin(cy), dx = (fx * my - fz * mx) / amount, dz = (fz * my + fx * mx) / amount;
      tx = dx * top * wade * amount;
      tz = dz * top * wade * amount;
      const want = Math.atan2(-dz, dx);
      this.yaw += wrapAngle(want - this.yaw) * (1 - Math.exp(-12 * dt));
    }
    const k = this.grounded || this.swimming ? (amount > 0.05 ? 11 : 14) : 2.6;
    v.x = damp(v.x, tx, k, dt);
    v.z = damp(v.z, tz, k, dt);

    if (this.swimming) {
      v.y = damp(v.y, clamp((depth - 1.12) * 5, -2, 3), 6, dt);
    } else v.y = Math.max(v.y - G * dt, -38);

    // Lereng curam menahan langkah naik, bukan memantulkan pemain.
    const g0 = this.col.terrain(p);
    if (this.grounded && g0 > p.y - 0.2) {
      const e = 0.5, gx = (this.w.groundSafe(p.x + e, -p.z) - this.w.groundSafe(p.x - e, -p.z)) / (2 * e), gz = (this.w.groundSafe(p.x, -p.z - e) - this.w.groundSafe(p.x, -p.z + e)) / (2 * e), s = Math.hypot(gx, gz);
      // Bibir poros juga bergradien tajam; hanya tanah yang benar-benar menanjak di depan yang menahan.
      const h = Math.hypot(v.x, v.z), rise = h > 0.05 ? (this.w.groundSafe(p.x + (v.x / h) * e, -(p.z + (v.z / h) * e)) - g0) / e : 0;
      if (s > 1.05 && rise > 0.7) { const up = (v.x * gx + v.z * gz) / s; const cut = Math.max(0, up) + (s - 1.05) * 2; v.x -= (gx / s) * cut; v.z -= (gz / s) * cut; }
    }
    p.x = clamp(p.x + v.x * dt, -LIMIT, LIMIT);
    p.z = clamp(p.z + v.z * dt, -LIMIT, LIMIT);
    p.y += v.y * dt;

    const wasGround = this.grounded;
    let ground = false;
    for (let i = 0; i < 2; i++) {
      this.col.resolve(p, R, H, this.hit);
      if (this.hit.floor > 0.6 && v.y <= 0.5) ground = true;
      if (this.hit.hitCeil && v.y > 0) v.y = 0;
    }
    const t = this.col.terrain(p);
    if (p.y <= t + 0.001) { p.y = t; if (v.y <= 0) ground = true; }
    for (const f of this.col.platforms) { const y = f(p); if (y !== null && p.y <= y + 0.02 && p.y > y - 0.9) { p.y = y; if (v.y <= 0.01) ground = true; } }
    // Tempel ke lantai saat menuruni tangga dan jalur spiral.
    if (!ground && wasGround && v.y <= 0 && !this.swimming) {
      const f = this.col.floorBelow(p, 0.42);
      if (f > -1e6 && f <= p.y + 0.05) { p.y = f; ground = true; }
    }
    if (ground) {
      if (!wasGround && this.air > 0.25) this.onLand(-v.y);
      v.y = 0;
      this.air = 0;
      this.peak = p.y;
    } else { this.air += dt; if (this.swimming) this.peak = p.y; }
    this.grounded = ground;
    if (this.lifts.riding(p)) this.peak = p.y;
    this.speed = damp(this.speed, Math.hypot(p.x - this.prev.x, p.z - this.prev.z) / dt, 14, dt);
  }

  surfaceAt(): Surface {
    const { x, y, z } = this.pos;
    const riv = this.w.river(x, -z);
    if (riv && riv[0] < riv[2] + 1 && riv[1] - y > 0.08 && y > riv[1] - 3) return 'air';
    if (isUnderground(x, -z, y)) return 'batu';
    if (y - this.w.groundSafe(x, -z) > 0.12) return Math.abs(y - 410) < 4 && isInsideTrunk(x, -z, y) ? 'batu' : 'kayu';
    if (isInsideTrunk(x, -z, y)) return Math.hypot(x, z) < 17 ? 'batu' : 'tanah';
    return this.w.coverAt(x, -z) > 0.4 ? 'rumput' : 'tanah';
  }
}

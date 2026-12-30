import { Vector3, type PerspectiveCamera } from 'three';
import type { Collision } from '../collision/collision';
import { settings } from '../core/store';
import { clamp, damp } from '../core/math';

/** Kamera orang ketiga: menjauh pelan, mendekat seketika saat terhalang dinding. */
export class FollowCamera {
  yaw = Math.PI / 2;
  pitch = -0.12;
  dist = 4.8;
  private readonly eye = new Vector3();
  private readonly target = new Vector3();
  private readonly dir = new Vector3();
  private readonly right = new Vector3();
  constructor(readonly cam: PerspectiveCamera, private col: Collision) {}

  snap(p: Vector3, yaw: number) {
    this.yaw = yaw;
    this.pitch = -0.13;
    this.target.set(p.x, p.y + 1.65, p.z);
    this.dist = settings.distance;
  }
  update(dt: number, p: Vector3, lx: number, ly: number, zoom: number) {
    const s = settings.sensitivity;
    this.yaw -= lx * s;
    this.pitch = clamp(this.pitch - ly * s * (settings.invertY ? -1 : 1), -1.25, 0.85);
    if (zoom) settings.distance = clamp(settings.distance + zoom, 1.6, 9);
    const t = this.target;
    t.x = p.x;
    t.z = p.z;
    // Tinggi dihaluskan sendiri agar anak tangga tidak mengguncang pandangan.
    t.y = Math.abs(p.y + 1.65 - t.y) > 1.2 ? p.y + 1.65 : damp(t.y, p.y + 1.65, 16, dt);
    const cp = Math.cos(this.pitch), fx = Math.cos(this.yaw) * cp, fy = Math.sin(this.pitch), fz = -Math.sin(this.yaw) * cp;
    this.dir.set(-fx, -fy, -fz);
    this.right.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const want = settings.distance, off = Math.min(0.34, want * 0.08), free = this.col.clearance(t, this.dir, want + 0.35) - 0.35, d = clamp(free, 0.35, want);
    this.dist = d < this.dist ? d : damp(this.dist, d, 4, dt);
    this.eye.copy(t).addScaledVector(this.dir, this.dist).addScaledVector(this.right, off * Math.min(1, this.dist / 2));
    this.cam.position.copy(this.eye);
    this.cam.lookAt(this.eye.x + fx, this.eye.y + fy, this.eye.z + fz);
    this.cam.updateMatrixWorld();
  }
}

import type { View } from '../core/renderer';
import type { World } from '../world/world';
import type { Player } from '../character/player';
import { settings } from '../core/store';
import { floorAt } from '../data/places';

/** Mengukur waktu frame dan menurunkan resolusi render bila tersendat terus-menerus. */
export class Monitor {
  fps = 60;
  worst = 0;
  private acc = 0;
  private n = 0;
  private slow = 0;
  private fast = 0;
  private peak = 0;
  constructor(private view: View, private world: World) {}

  frame(ms: number): boolean {
    this.acc += ms;
    this.n++;
    this.peak = Math.max(this.peak, ms);
    if (this.acc < 500) return false;
    this.fps = (this.n * 1000) / this.acc;
    this.worst = this.peak;
    this.acc = this.n = this.peak = 0;
    if (settings.adaptive) {
      this.slow = this.fps < 38 ? this.slow + 1 : 0;
      this.fast = this.fps > 57 ? this.fast + 1 : 0;
      if (this.slow >= 4 && this.view.scale > 0.55) { this.view.setScale(Math.max(0.55, this.view.scale - 0.12)); this.slow = 0; }
      if (this.fast >= 24 && this.view.scale < 1) { this.view.setScale(Math.min(1, this.view.scale + 0.12)); this.fast = 0; }
    } else this.view.setScale(1);
    return true;
  }
  text(p: Player) {
    const { view: v, world: w } = this, i = v.renderer.info, z = w.zones.stats, mem = (performance as { memory?: { usedJSHeapSize: number } }).memory, f = (n: number) => n.toLocaleString('id-ID');
    return [
      `FPS ${this.fps.toFixed(0)}   frame terburuk ${this.worst.toFixed(0)} ms`,
      `Draw call ${f(v.drawCalls)}   segitiga ${f(v.triangles)}`,
      `Geometri ${i.memory.geometries}   tekstur ${i.memory.textures}   program ${i.programs?.length ?? 0}`,
      `Tekstur dunia ~${(w.lib.bytes / 1048576).toFixed(0)} MB${mem ? `   heap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''}`,
      `Zona ${z.siap}/${z.total} siap, ${z.memuat} memuat, ${z.gagal} gagal   GLB ${(w.assets.loaded / 1048576).toFixed(1)} MB`,
      `Mutu ${w.q.preset}   skala render ${(v.scale * v.renderer.getPixelRatio() / v.scale).toFixed(2)}x`,
      `x ${p.pos.x.toFixed(1)}  y ${(-p.pos.z).toFixed(1)}  z ${p.pos.y.toFixed(1)}   ${floorAt(p.pos)}   ${p.surface}`,
      `${p.motion}${p.grounded ? '' : ' (udara)'}${p.swimming ? ' (renang)' : ''}   ${p.speed.toFixed(1)} m/dtk`,
    ].join('\n');
  }
}

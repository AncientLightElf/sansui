import type { Vector3 } from 'three';
import { floorAt, FLOORS, type FloorId, type Place } from '../data/places';
import { clamp } from '../core/math';
import { h, icon } from '../ui/dom';
import { type Chart, drawArrow, drawPin, INK } from './chart';

/** Peta dunia layar penuh: pilih lantai, geser, perbesar, dan pindah ke tempat yang sudah ditemukan. */
export class WorldMap {
  readonly root = h('section', { class: 'lapis peta', role: 'dialog', 'aria-label': 'Peta dunia', hidden: true });
  private cv = h('canvas', { tabindex: 0 });
  private list = h('ul', { class: 'batang' });
  private card = h('div', { class: 'kartu', hidden: true });
  private where = h('p', { class: 'kini-di' });
  private floor: FloorId = 'permukaan';
  private cx = 0;
  private cy = 0;
  private scale = 0.6;
  private sel: Place | null = null;
  private pos = { x: 0, y: 0, z: 0, yaw: 0, floor: 'permukaan' as FloorId };
  private known = new Set<string>();
  private goal: string | null = null;
  private ptr = new Map<number, { x: number; y: number }>();
  private moved = 0;
  onTravel: (p: Place) => void = () => {};
  onClose: () => void = () => {};

  constructor(private chart: Chart, private places: Place[]) {
    for (const f of FLOORS) this.list.append(h('li', {}, h('button', { class: 'simpul', 'data-f': f.id, onclick: () => this.pick(f.id) }, f.name, ' ', h('small', {}, `+${f.z}\u00a0m`))));
    const box = h('div', { style: 'position:relative;overflow:hidden;min-height:0' }, this.cv, this.card, h('button', { class: 'bulat tutup-peta', 'aria-label': 'Tutup peta', onclick: () => this.onClose() }, icon('tutup')));
    this.root.append(h('aside', {}, h('h2', {}, 'Peta Yggdrasil'), this.where, this.list), box);
    const c = this.cv;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = 0; });
    c.addEventListener('pointermove', (e) => {
      const o = this.ptr.get(e.pointerId);
      if (!o) return;
      const before = [...this.ptr.values()], d0 = before.length === 2 ? Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y) : 0, dx = e.clientX - o.x, dy = e.clientY - o.y;
      o.x = e.clientX; o.y = e.clientY;
      this.moved += Math.hypot(dx, dy);
      if (this.ptr.size === 1) { this.cx -= dx / this.scale; this.cy += dy / this.scale; }
      else if (d0) { const a = [...this.ptr.values()]; this.zoom(Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / d0); }
      this.draw();
    });
    const up = (e: PointerEvent) => { if (this.ptr.delete(e.pointerId) && this.moved < 7 && e.type === 'pointerup') this.tap(e); };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.16 : 0.86); this.draw(); }, { passive: false });
    c.addEventListener('keydown', (e) => { const s = 60 / this.scale, k: Record<string, () => void> = { ArrowLeft: () => (this.cx -= s), ArrowRight: () => (this.cx += s), ArrowUp: () => (this.cy += s), ArrowDown: () => (this.cy -= s), '+': () => this.zoom(1.2), '=': () => this.zoom(1.2), '-': () => this.zoom(0.83) }; if (k[e.key]) { e.preventDefault(); k[e.key](); this.draw(); } });
    addEventListener('resize', () => { if (!this.root.hidden) this.draw(); });
    chart.image.addEventListener('load', () => { if (!this.root.hidden) this.draw(); });
  }
  private zoom(k: number) { this.scale = clamp(this.scale * k, 0.22, 7); }

  open(p: Vector3, yaw: number, known: Set<string>, goal: string | null, name: string) {
    const f = floorAt(p);
    this.pos = { x: p.x, y: -p.z, z: p.y, yaw, floor: f === 'spiral' ? this.near(p.y) : f };
    this.known = known;
    this.goal = goal;
    this.where.textContent = `Anda di ${name}`;
    this.root.hidden = false;
    this.pick(this.pos.floor);
    this.cv.focus({ preventScroll: true });
  }
  private near(z: number) { return FLOORS.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a)).id; }
  private pick(id: FloorId) {
    this.floor = id;
    this.sel = null;
    this.card.hidden = true;
    this.list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.f === id)));
    const r = this.cv.getBoundingClientRect(), m = Math.min(r.width, r.height) || 600, hall = id === 'aula-410';
    [this.cx, this.cy, this.scale] = id === 'permukaan' ? [0, 0, m / 1560] : id === 'bawah' ? [-215, 160, m / 190] : [0, 0, m / (hall ? 250 : 600)];
    const lv = this.places.find((p) => p.floor === id && (p.icon === 'tingkat' || id === 'bawah'));
    if (lv) this.select(lv);
    this.draw();
  }
  private tap(e: PointerEvent) {
    const r = this.cv.getBoundingClientRect(), mx = (e.clientX - r.left - r.width / 2) / this.scale + this.cx, my = -(e.clientY - r.top - r.height / 2) / this.scale + this.cy;
    let best = 26 / this.scale, hit: Place | null = null;
    for (const p of this.places) if (p.floor === this.floor && p.icon !== 'tingkat') { const d = Math.hypot(p.x - mx, p.y - my); if (d < best) { best = d; hit = p; } }
    if (hit) this.select(hit);
    else if (this.floor === 'permukaan') { this.sel = null; this.card.hidden = true; }
    this.draw();
  }
  private select(p: Place) {
    this.sel = p;
    const known = this.known.has(p.id);
    this.card.hidden = false;
    this.card.replaceChildren(h('h3', {}, p.name), h('p', {}, known ? p.hint : 'Belum dikunjungi. Datangi langsung sekali untuk membuka perpindahan ke sini.'), ...(known ? [h('button', { class: 'utama', onclick: () => this.onTravel(p) }, 'Pergi ke sini')] : []));
  }
  draw() {
    const r = this.cv.getBoundingClientRect(), k = Math.min(devicePixelRatio, 2), g = this.cv.getContext('2d')!;
    if (!r.width) return;
    if (this.cv.width !== Math.round(r.width * k) || this.cv.height !== Math.round(r.height * k)) { this.cv.width = Math.round(r.width * k); this.cv.height = Math.round(r.height * k); }
    this.cx = clamp(this.cx, -800, 800);
    this.cy = clamp(this.cy, -800, 800);
    const s = this.scale * k, X = (x: number) => (x - this.cx) * s + this.cv.width / 2, Y = (y: number) => -(y - this.cy) * s + this.cv.height / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0b1b14';
    g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(s, 0, 0, s, X(0), Y(0));
    const f = FLOORS.find((a) => a.id === this.floor)!;
    this.chart.floor(g, this.floor, f.z, k / s);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `400 ${17 * k}px Marcellus, serif`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const boxes: [number, number, number][] = [];
    for (const p of this.places) {
      if (p.floor !== this.floor || p.icon === 'tingkat') continue;
      const x = X(p.x), y = Y(p.y), known = this.known.has(p.id);
      drawPin(g, x, y, p, known, this.sel === p || this.goal === p.id, 9 * k);
      if (this.scale > 0.34 || p.icon !== 'pos') {
        g.lineWidth = 4.5 * k;
        g.strokeStyle = 'rgba(8,22,16,.88)';
        g.fillStyle = known ? INK.cream : 'rgba(239,230,205,.74)';
        const w = g.measureText(p.name).width / 2 + 5 * k;
        const ly = [27, -17, 46].map((d) => y + d * k).find((v) => boxes.every(([bx, by, bw]) => Math.abs(by - v) > 18 * k || Math.abs(bx - x) > bw + w));
        if (ly === undefined) continue;
        boxes.push([x, ly, w]);
        g.strokeText(p.name, x, ly);
        g.fillText(p.name, x, ly);
      }
    }
    if (this.pos.floor === this.floor) drawArrow(g, X(this.pos.x), Y(this.pos.y), this.pos.yaw, 12 * k);
  }
}

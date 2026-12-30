import type { FloorId, Place } from '../data/places';
import { hollowRadius, layout, type WorldData } from '../world/data';

export const INK = { gold: '#c9b27a', cream: '#efe6cd', green: '#10261c', teal: '#5fb9bc', violet: '#a58ac9', wood: '#8a6a40', floor: '#b79a68', dim: '#1b3b2d' };
type G = CanvasRenderingContext2D;

/** Denah satu lantai dalam koordinat peta (x timur, y utara). ctx sudah ditransformasi: 1 satuan = 1 m, y ke bawah = selatan. */
export class Chart {
  readonly image = new Image();
  constructor(private w: WorldData, url: string) { this.image.src = url; }

  floor(g: G, id: FloorId, z: number, px: number) {
    if (id === 'permukaan') {
      if (this.image.complete && this.image.naturalWidth) g.drawImage(this.image, -800, -800, 1600, 1600);
      this.lifts(g, px);
      return;
    }
    g.fillStyle = id === 'bawah' ? '#120d1c' : '#0d2219';
    g.fillRect(-900, -900, 1800, 1800);
    if (id === 'bawah') return this.under(g, px);
    const l = this.w.json.levels.find((a) => a.id === id);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (!l) return this.trunk(g, z, px);
    for (const b of l.branches) {
      const n = b.p.length;
      for (const [pad, col] of [[2.4, '#2d2213'], [0, INK.wood]] as const) for (let i = 0; i < n - 3; i += 3) this.line(g, [b.p[i], b.p[i + 3]], b.p[i][3] * 1.5 + pad, col);
      this.line(g, b.p.filter((_, i) => i % 3 === 0 && i > 0 && i < n - 4), 5, INK.floor);
    }
    for (const b of l.bridges) this.line(g, b, 2.6, INK.cream);
    this.ring(g, (l.rin + l.rout) / 2, l.rout - l.rin, INK.wood);
    this.disc(g, 0, 0, l.rf, INK.floor);
    if (l.kind === 'hall') { this.disc(g, 0, 0, 40, '#cdb587'); this.ring(g, 40, 0.8, INK.gold); }
    for (const d of l.doors) { const c = Math.cos(d), s = Math.sin(d), R = l.kind === 'hall' ? l.rout + 4 : l.rout; this.line(g, [[c * (l.rf - 2), s * (l.rf - 2)], [c * R, s * R]], 5.4, INK.floor); if (l.kind === 'hall') this.disc(g, c * R, s * R, 11, INK.floor); }
    this.disc(g, 0, 0, layout.lift.opening, '#0a1711');
    for (const sg of [-1, 1]) this.line(g, [[sg * 13, 0], [sg * 8, 0]], 3.4, INK.floor);
    this.spiral(g, z, 14);
    for (const h of this.w.json.houses) if (Math.abs(h[2] - l.z) < 14) { g.fillStyle = '#e9d6a4'; g.beginPath(); g.arc(h[0], -h[1], Math.max(2.6, 2.5 * px), 0, 7); g.fill(); }
    this.lifts(g, px);
  }
  private trunk(g: G, z: number, px: number) {
    const r = hollowRadius(z);
    this.disc(g, 0, 0, r + 14, INK.wood);
    this.disc(g, 0, 0, r, '#14281d');
    this.ring(g, layout.lift.opening, 1, INK.dim);
    this.spiral(g, z, 34);
    this.lifts(g, px);
  }
  private spiral(g: G, z: number, span: number) {
    for (const h of this.w.json.helix) {
      const q = h.pts.filter((p) => Math.abs(p[2] - z) < span);
      if (q.length > 1) this.line(g, q.filter((_, i) => i % 3 === 0 || i === q.length - 1), layout.spiral.width, INK.floor);
    }
  }
  private lifts(g: G, px: number) {
    for (const s of [-1, 1]) { const r = Math.max(layout.lift.radius, 3.2 * px); this.disc(g, s * layout.lift.offset, 0, r, INK.green); this.ring(g, r, Math.max(0.6, 1.4 * px), INK.gold, s * layout.lift.offset); }
  }
  private under(g: G, px: number) {
    const { shaft: [sx, sy], hall: [hx, hy], hallR } = layout.darkElf, st = this.w.json.darkStair;
    this.line(g, [[sx, sy], [hx, hy]], 8.4, '#3a2d52');
    this.line(g, [[sx, sy], [hx, hy]], 5.8, '#6a5688');
    this.disc(g, sx, sy, 10.4, '#3a2d52');
    this.disc(g, sx, sy, 8.9, '#4b3b68');
    this.line(g, st.filter((_, i) => i % 5 === 0).map((p) => [p[0], p[1]]), 3.4, '#8d78b4');
    this.disc(g, hx, hy, hallR + 2, '#3a2d52');
    this.disc(g, hx, hy, hallR, '#6a5688');
    for (const r of [9.3, 16.2]) { g.strokeStyle = INK.violet; g.lineWidth = 0.6; g.beginPath(); g.arc(hx, -hy, r, 0, 7); g.stroke(); }
    const b0 = Math.atan2(sy - hy, sx - hx);
    for (let i = 0; i < 9; i++) { const b = b0 + ((i + 0.5) * Math.PI * 2) / 9, R = 27 + 2 * Math.sin(i * 2.3); this.disc(g, hx + R * Math.cos(b), hy + R * Math.sin(b), 1.7, '#241a35'); }
    this.disc(g, hx, hy, Math.max(3.4, 3 * px), INK.violet);
  }
  private line(g: G, p: number[][], w: number, c: string) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0], -q[1]) : g.moveTo(q[0], -q[1])));
    g.stroke();
  }
  private disc(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, -y, r, 0, 7); g.fill(); }
  private ring(g: G, r: number, w: number, c: string, x = 0) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, 0, r, 0, 7); g.stroke(); }
}

export function drawArrow(g: G, x: number, y: number, heading: number, s: number) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI / 2 - heading);
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(s * 0.68, s * 0.8);
  g.lineTo(0, s * 0.42);
  g.lineTo(-s * 0.68, s * 0.8);
  g.closePath();
  g.fillStyle = '#fffaf0';
  g.strokeStyle = 'rgba(8,22,16,.9)';
  g.lineWidth = s * 0.24;
  g.lineJoin = 'round';
  g.stroke();
  g.fill();
  g.restore();
}
export function drawPin(g: G, x: number, y: number, p: Pick<Place, 'icon'>, known: boolean, active: boolean, s: number) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  if (p.icon === 'pos') { g.moveTo(0, -s); g.lineTo(s * 0.9, s * 0.75); g.lineTo(-s * 0.9, s * 0.75); g.closePath(); }
  else { g.moveTo(0, -s * 1.15); g.lineTo(s * 0.86, 0); g.lineTo(0, s * 1.15); g.lineTo(-s * 0.86, 0); g.closePath(); }
  g.lineWidth = Math.max(1.6, s * 0.24);
  g.strokeStyle = active ? '#fffaf0' : known ? INK.gold : 'rgba(239,230,205,.55)';
  g.fillStyle = active ? '#c98b2e' : known ? (p.icon === 'gelap' ? '#4a3870' : '#14402f') : 'rgba(16,38,28,.75)';
  g.fill();
  g.stroke();
  g.restore();
}

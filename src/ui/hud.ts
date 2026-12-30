import { Vector3, type PerspectiveCamera } from 'three';
import { Chart, drawArrow, drawPin, INK } from '../minimap/chart';
import { floorAt, FLOORS, waypoint, type Place } from '../data/places';
import { clamp } from '../core/math';
import { isTouch } from '../quality/quality';
import type { Input } from '../controls/input';
import { h, icon, meters } from './dom';

const STEM = [...FLOORS].reverse();

export class Hud {
  readonly root = h('section', { class: 'lapis hud', 'aria-label': 'HUD eksplorasi', hidden: true });
  private map = h('canvas', { width: 344, height: 344 });
  private here = h('div', { class: 'sini' });
  private elev = h('div', { class: 'elev' });
  private stem = h('div', { class: 'tinggi', 'aria-hidden': true });
  private cursor = h('i');
  private ticks: HTMLElement[] = [];
  private goal = h('div', { class: 'tujuan' });
  private goalText = h('h3');
  private goalSub = h('p');
  private pin = h('div', { class: 'penanda', hidden: true });
  private pinText = h('span');
  private ask = h('button', { class: 'ajak', hidden: true });
  private askText = h('span');
  private news = h('div', { class: 'kabar', role: 'status', 'aria-live': 'polite' });
  private keys: HTMLElement;
  private touch = h('div', { class: 'lapis sentuh', hidden: !isTouch });
  private actBtn: HTMLButtonElement;
  private runBtn: HTMLButtonElement;
  readonly debug = h('div', { class: 'debug', hidden: true });
  private rot: HTMLElement;
  private t = 0;
  private newsQ: [string, string][] = [];
  private newsBusy = false;
  private at = new Vector3();
  private v = new Vector3();

  constructor(private chart: Chart, private input: Input, private places: Place[]) {
    STEM.forEach((f, i) => { const s = h('span', {}, f.z >= 280 ? `+${f.z}` : f.name); s.style.bottom = `${(i / (STEM.length - 1)) * 100}%`; this.ticks.push(s); this.stem.append(s); });
    this.stem.append(this.cursor);
    this.goal.append(this.goalText, this.goalSub);
    this.pin.append(h('i'), this.pinText);
    this.ask.append(h('kbd', { hidden: isTouch }, 'E'), this.askText);
    this.ask.addEventListener('click', () => input.press('interact'));
    this.keys = h('div', { class: 'kunci', hidden: true },
      h('span', {}, h('kbd', {}, 'W'), h('kbd', {}, 'A'), h('kbd', {}, 'S'), h('kbd', {}, 'D')), h('span', {}, 'berjalan'),
      h('span', {}, h('kbd', {}, 'Shift')), h('span', {}, 'lari'), h('span', {}, h('kbd', {}, 'Spasi')), h('span', {}, 'lompat'),
      h('span', {}, h('kbd', {}, 'M')), h('span', {}, 'peta'), h('p', {}, 'Klik layar lalu gerakkan mouse untuk melihat sekeliling.'));
    const btn = (c: string, n: string, label: string, fn: () => void) => h('button', { class: `bulat ${c}`, 'aria-label': label, title: label, onclick: fn }, icon(n));
    const top = h('div', { class: 'tombol-atas' }, btn('', 'peta', 'Peta', () => input.press('map')), btn('', 'jeda', 'Jeda', () => input.press('pause')));
    const knob = h('i'), stick = h('div', { class: 'stik', 'aria-label': 'Joystick gerak' }, knob);
    this.runBtn = h('button', { class: 'bulat b-lari', 'aria-label': 'Lari', 'aria-pressed': 'false', onclick: () => { input.touchRun = !input.touchRun; } }, icon('lari'));
    const jump = h('button', { class: 'bulat b-lompat', 'aria-label': 'Lompat' }, icon('lompat'));
    jump.addEventListener('pointerdown', (e) => { e.preventDefault(); input.press('jump'); });
    this.actBtn = h('button', { class: 'bulat b-aksi', 'aria-label': 'Interaksi', hidden: true, onclick: () => input.press('interact') }, icon('aksi'));
    this.touch.append(stick, h('div', { class: 'jempol' }, this.runBtn, jump, this.actBtn));
    input.bindStick(stick, knob);
    this.rot = h('div', { class: 'putar', hidden: true }, 'Putar HP ke mendatar agar pandangan lebih luas.', h('button', { class: 'garis', style: 'pointer-events:auto', onclick: () => { this.rot.remove(); } }, 'Mengerti'));
    this.root.append(this.goal, h('div', { class: 'mahkota' }, this.map, this.here, this.elev, this.stem), top, this.pin, this.keys, this.touch, this.ask, this.news, this.debug, this.rot);
    const orient = () => { this.rot.hidden = !(isTouch && innerHeight > innerWidth); };
    addEventListener('resize', orient);
    orient();
    input.onTouchUsed = () => { this.touch.hidden = false; this.keys.hidden = true; };
  }

  hints(on: boolean) { this.keys.hidden = !on || isTouch; this.keys.style.opacity = '1'; if (on) { setTimeout(() => (this.keys.style.opacity = '0'), 16000); setTimeout(() => (this.keys.hidden = true), 16800); } }
  setGoal(text: string | null, sub = '') { this.goalText.textContent = text ?? 'Semua tujuan telah dikunjungi'; this.goalSub.textContent = text ? sub : 'Jelajahi dengan bebas; buka peta untuk berpindah tempat.'; }
  setAsk(text: string | null) { this.ask.hidden = !text || isTouch; this.actBtn.hidden = !text; if (text) { this.askText.textContent = text; this.actBtn.title = text; this.actBtn.setAttribute('aria-label', text); } if (isTouch) { this.ask.hidden = !text; } }
  announce(title: string, text: string) {
    this.newsQ.push([title, text]);
    if (!this.newsBusy) void this.nextNews();
  }
  private async nextNews() {
    this.newsBusy = true;
    for (let n = this.newsQ.shift(); n; n = this.newsQ.shift()) {
      this.news.replaceChildren(h('h2', {}, n[0]), h('p', {}, n[1]));
      this.news.classList.add('tampil');
      await new Promise((r) => setTimeout(r, 3400));
      this.news.classList.remove('tampil');
      await new Promise((r) => setTimeout(r, 550));
    }
    this.newsBusy = false;
  }

  update(dt: number, p: Vector3, yaw: number, cam: PerspectiveCamera, goal: Place | null, goalText: string, here: Place | null, known: Set<string>) {
    this.runBtn.setAttribute('aria-pressed', String(this.input.touchRun));
    let via: string | null = null, dist = 0;
    if (goal) {
      const w = waypoint(goal, p, this.at);
      via = w.via;
      dist = this.at.distanceTo(p);
      this.v.copy(this.at).project(cam);
      const behind = this.v.z > 1, W = innerWidth, H = innerHeight;
      let x = (this.v.x * 0.5 + 0.5) * W, y = (-this.v.y * 0.5 + 0.5) * H;
      if (behind) { x = W - x; y = H * 0.72; }
      const near = dist < 7 || here?.id === goal.id;
      this.pin.hidden = near;
      if (!near) {
        const mx = Math.min(70, W * 0.12), side = innerWidth > 700 ? 230 : 40;
        x = clamp(x, mx, W - (y < H * 0.62 ? side : mx));
        y = clamp(y, H * 0.17, H * 0.76);
        this.pin.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        this.pinText.textContent = `${via ?? goal.name}, ${meters(dist)}`;
      }
    } else this.pin.hidden = true;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.09;
    if (goal) this.setGoal(goalText, via ? `Lewat ${via.toLowerCase()}, ${meters(dist)}` : dist > 1 ? meters(dist) : '');
    else this.setGoal(null);
    const f = floorAt(p);
    this.here.textContent = here?.name ?? (f === 'spiral' ? 'Jalur spiral' : f === 'bawah' ? 'Tangga akar' : p.y > 250 ? 'Dahan' : 'Hutan Yggdrasil');
    this.elev.textContent = `Elevasi ${p.y >= 0 ? '+' : ''}${Math.round(p.y)} m`;
    let k = 0;
    for (; k < STEM.length - 2 && p.y > STEM[k + 1].z; k++);
    this.cursor.style.bottom = `${clamp((k + (p.y - STEM[k].z) / (STEM[k + 1].z - STEM[k].z)) / (STEM.length - 1), 0, 1) * 100}%`;
    this.ticks.forEach((s, i) => s.classList.toggle('kini', STEM[i].id === f));
    this.drawMap(p, yaw, cam, goal, known, f);
  }

  private drawMap(p: Vector3, yaw: number, cam: PerspectiveCamera, goal: Place | null, known: Set<string>, f: string) {
    const g = this.map.getContext('2d')!, S = 344, R = 158, span = f === 'permukaan' ? 130 : f === 'bawah' ? 70 : 92, s = R / span, x = p.x, y = -p.z;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(S / 2, S / 2, R, 0, 7);
    g.clip();
    g.fillStyle = INK.green;
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.scale(s, s);
    g.translate(-x, y);
    this.chart.floor(g, f, p.y, 1 / s);
    g.restore();
    const d = new Vector3();
    cam.getWorldDirection(d);
    const look = Math.atan2(-d.z, d.x);
    g.save();
    g.translate(S / 2, S / 2);
    g.fillStyle = 'rgba(255,250,240,.20)';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, R * 0.62, -look - 0.5, -look + 0.5);
    g.fill();
    g.restore();
    for (const a of this.places) {
      if (a.icon === 'tingkat' || a.floor !== f) continue;
      const px = (a.x - x) * s, py = -(a.y - y) * s;
      if (Math.hypot(px, py) < R - 12) drawPin(g, S / 2 + px, S / 2 + py, a, known.has(a.id), goal?.id === a.id, 9);
    }
    if (goal) {
      const px = (this.at.x - x) * s, py = (this.at.z + y) * s, l = Math.hypot(px, py), k = l > R - 14 ? (R - 14) / l : 1;
      if (l > 6) drawPin(g, S / 2 + px * k, S / 2 + py * k, goal, true, true, 11);
    }
    drawArrow(g, S / 2, S / 2, yaw, 15);
    g.strokeStyle = 'rgba(8,22,16,.8)';
    g.lineWidth = 9;
    g.beginPath(); g.arc(S / 2, S / 2, R + 1, 0, 7); g.stroke();
    g.strokeStyle = INK.gold;
    g.lineWidth = 3;
    g.beginPath(); g.arc(S / 2, S / 2, R + 2, 0, 7); g.stroke();
    // tajuk: daun kecil mengitari lingkaran, U ditandai simpul besar
    g.fillStyle = INK.gold;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2, big = i % 6 === 0;
      g.save();
      g.translate(S / 2 + Math.cos(a) * (R + 2), S / 2 + Math.sin(a) * (R + 2));
      g.rotate(a + Math.PI / 4);
      const q = big ? 9 : 4;
      g.fillRect(-q / 2, -q / 2, q, q);
      g.restore();
    }
    g.fillStyle = INK.green;
    g.beginPath(); g.arc(S / 2, 13, 13, 0, 7); g.fill();
    g.strokeStyle = INK.gold; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = INK.cream;
    g.font = '600 17px "Alegreya Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('U', S / 2, 14);
  }
}

import { settings } from '../core/store';

export type Action = 'jump' | 'interact' | 'map' | 'pause';
const KEYS: Record<string, string> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run',
};
const ONCE: Record<string, Action> = { Space: 'jump', KeyE: 'interact', Enter: 'interact', KeyM: 'map', Escape: 'pause', KeyP: 'pause' };

/** Satu keadaan aksi untuk keyboard, mouse, dan sentuh. */
export class Input {
  move = { x: 0, y: 0 };
  look = { x: 0, y: 0 };
  zoom = 0;
  run = false;
  enabled = false;
  onAction: (a: Action) => void = () => {};
  onTouchUsed: () => void = () => {};
  private held = new Set<string>();
  private queue = new Set<Action>();
  private stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0, run: false };
  private touches = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private drag = false;
  touchRun = false;

  constructor(canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).matches?.('input,select,textarea')) return;
      const act = ONCE[e.code];
      if (this.enabled && (KEYS[e.code] || e.code === 'Space')) e.preventDefault();
      if (KEYS[e.code]) {
        if (KEYS[e.code] === 'run' && settings.runToggle && !e.repeat) this.touchRun = !this.touchRun;
        this.held.add(KEYS[e.code]);
      } else if (act && !e.repeat) {
        if (act === 'jump') { if (this.enabled) this.queue.add('jump'); }
        else if (act !== 'interact' || this.enabled) this.onAction(act);
      }
    });
    addEventListener('keyup', (e) => { if (KEYS[e.code]) this.held.delete(KEYS[e.code]); });
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        this.drag = true;
        if (e.button === 0 && !document.pointerLockElement) void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } else { this.onTouchUsed(); canvas.setPointerCapture(e.pointerId); this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.pinch = 0; }
    });
    addEventListener('pointerup', (e) => { this.drag = false; this.touches.delete(e.pointerId); this.pinch = 0; });
    addEventListener('pointercancel', (e) => { this.touches.delete(e.pointerId); this.pinch = 0; });
    addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement === canvas || this.drag) { this.look.x += e.movementX * 0.0024; this.look.y += e.movementY * 0.0024; }
        return;
      }
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      if (this.touches.size === 1) { this.look.x += (e.clientX - t.x) * 0.0052; this.look.y += (e.clientY - t.y) * 0.0046; }
      t.x = e.clientX;
      t.y = e.clientY;
      if (this.touches.size === 2) {
        const [a, b] = [...this.touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.zoom += (this.pinch - d) * 0.014;
        this.pinch = d;
      }
    });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.enabled) this.zoom += Math.sign(e.deltaY) * 0.45; }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.enabled && !this.releasing) this.onAction('pause'); this.releasing = false; });
  }
  private releasing = false;
  release() { if (document.pointerLockElement) { this.releasing = true; document.exitPointerLock(); } this.reset(); }

  /** Joystick kiri: jari boleh keluar dari lingkaran; dorong penuh berarti lari. */
  bindStick(zone: HTMLElement, knob: HTMLElement) {
    const s = this.stick, R = 52;
    const set = (x: number, y: number) => {
      const d = Math.hypot(x, y), k = d > R ? R / d : 1;
      s.x = (x * k) / R;
      s.y = (-y * k) / R;
      s.run = d > R * 1.35;
      knob.style.transform = `translate(${x * k}px,${y * k}px)`;
      zone.classList.toggle('lari', s.run);
    };
    const end = (e: PointerEvent) => { if (e.pointerId === s.id) { s.id = -1; s.run = false; set(0, 0); } };
    zone.addEventListener('pointerdown', (e) => {
      if (s.id >= 0) return;
      e.preventDefault();
      this.onTouchUsed();
      s.id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      s.ox = r.left + r.width / 2;
      s.oy = r.top + r.height / 2;
      set(e.clientX - s.ox, e.clientY - s.oy);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === s.id) set(e.clientX - s.ox, e.clientY - s.oy); });
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }
  press(a: Action) { if (a === 'jump') this.queue.add('jump'); else this.onAction(a); }
  take(a: Action) { return this.queue.delete(a); }

  update() {
    const h = this.held, s = this.stick;
    let x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0) + s.x, y = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0) + s.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.move.x = this.enabled ? x : 0;
    this.move.y = this.enabled ? y : 0;
    this.run = (settings.runToggle ? false : h.has('run')) || this.touchRun || s.run;
  }
  reset() { this.held.clear(); this.queue.clear(); this.touches.clear(); this.look.x = this.look.y = 0; this.drag = false; }
}

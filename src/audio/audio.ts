import type { Surface } from '../character/player';
import { settings } from '../core/store';
import { clamp } from '../core/math';

export interface Scene { river: number; falls: number; height: number; inside: number; under: number; wind: number; lift: number; forest: number }
type Bed = { g: GainNode; f?: BiquadFilterNode };

/** Seluruh suara disintesis di perangkat; tidak ada berkas audio pihak ketiga. */
export class Audio {
  private c: AudioContext | null = null;
  private master!: GainNode;
  private bus!: { amb: GainNode; sfx: GainNode; mus: GainNode };
  private wet!: GainNode;
  private noise!: AudioBuffer;
  private beds: Record<string, Bed> = {};
  private next = { bird: 2, note: 3, drip: 1 };
  private under = 0;
  private inside = 0;

  /** Dipanggil dari ketukan pertama pengguna; gagal pun permainan tetap berjalan. */
  start() {
    if (this.c) { void this.c.resume(); return; }
    try { this.build(); } catch { this.c = null; }
  }
  private build() {
    const c = (this.c = new AudioContext()), N = c.sampleRate * 4;
    this.noise = c.createBuffer(2, N, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = this.noise.getChannelData(k); let b = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = w * 0.35 + b * 3.2; } const F = 4000; for (let i = 0; i < F; i++) d[i] = d[i] * (i / F) + d[N - F + i] * (1 - i / F); }
    this.master = c.createGain();
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    const g = (v = 1) => { const x = c.createGain(); x.gain.value = v; x.connect(this.master); return x; };
    this.bus = { amb: g(), sfx: g(), mus: g() };
    const conv = c.createConvolver(), L = c.sampleRate * 3.4, ir = c.createBuffer(2, L, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3.2; }
    conv.buffer = ir;
    this.wet = c.createGain();
    this.wet.gain.value = 0;
    this.bus.sfx.connect(conv);
    this.bus.mus.connect(conv);
    conv.connect(this.wet).connect(this.master);
    const bed = (n: string, type: BiquadFilterType, f: number, q = 0.6, rate = 1) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain();
      s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate;
      fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.value = 0;
      s.connect(fl).connect(a).connect(this.bus.amb);
      s.start(0, Math.random() * 3);
      this.beds[n] = { g: a, f: fl };
    };
    bed('wind', 'bandpass', 320, 0.5, 0.7);
    bed('leaves', 'highpass', 3200, 0.3);
    bed('river', 'bandpass', 900, 0.4);
    bed('falls', 'lowpass', 1500, 0.3, 0.9);
    bed('lift', 'bandpass', 170, 1.6, 0.6);
    const hum = c.createGain();
    hum.gain.value = 0;
    for (const f of [55, 82.6, 110.4]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const a = c.createGain(); a.gain.value = f === 55 ? 0.5 : 0.2; o.connect(a).connect(hum); o.start(); }
    hum.connect(this.bus.amb);
    this.beds.hum = { g: hum };
    this.apply();
  }
  apply() {
    if (!this.c) return;
    const t = this.c.currentTime, s = settings;
    this.master.gain.setTargetAtTime(s.mute ? 0 : s.volume, t, 0.05);
    this.bus.amb.gain.setTargetAtTime(s.ambience, t, 0.05);
    this.bus.sfx.gain.setTargetAtTime(s.steps, t, 0.05);
    this.bus.mus.gain.setTargetAtTime(s.music, t, 0.05);
  }
  suspend(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }

  update(dt: number, s: Scene, time: number) {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime, gust = 0.6 + 0.4 * Math.sin(time * 0.23) * Math.sin(time * 0.071 + 1), out = (1 - s.inside * 0.75) * (1 - s.under);
    const set = (n: string, v: number) => this.beds[n].g.gain.setTargetAtTime(v, t, 0.35);
    this.under = s.under;
    this.inside = s.inside;
    set('wind', out * gust * (0.05 + s.height * 0.3));
    this.beds.wind.f!.frequency.setTargetAtTime(260 + s.height * 380 + gust * 120, t, 0.8);
    set('leaves', out * gust * 0.055 * (0.4 + s.forest));
    set('river', s.river * 0.26 * out);
    set('falls', s.falls * 0.75 * out);
    set('hum', s.under * 0.16 + s.inside * 0.035);
    set('lift', clamp(s.lift / 38, 0, 1) * 0.6 + (s.lift > 0.2 ? 0.1 : 0));
    this.wet.gain.setTargetAtTime(s.under * 0.5 + s.inside * 0.42, t, 0.6);
    const n = this.next;
    if ((n.bird -= dt) < 0) { n.bird = 2.5 + Math.random() * 7; if (s.under < 0.1 && s.height < 0.8) this.bird(0.05 * (1 - s.inside * 0.6)); }
    if ((n.drip -= dt) < 0) { n.drip = 1.5 + Math.random() * 4; if (s.under > 0.5) this.pluck(900 + Math.random() * 900, 0.03, 0.16, this.bus.sfx); }
    if ((n.note -= dt) < 0) this.music();
  }
  private bird(v: number) {
    const c = this.c!, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), base = 2200 + Math.random() * 1900, k = 2 + Math.floor(Math.random() * 4);
    p.pan.value = Math.random() * 1.6 - 0.8;
    g.gain.value = 0;
    for (let i = 0; i < k; i++) { const a = t + i * 0.13; o.frequency.setValueAtTime(base * (1 + Math.random() * 0.12), a); o.frequency.exponentialRampToValueAtTime(base * (0.82 + Math.random() * 0.4), a + 0.09); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v * (0.5 + Math.random() * 0.5), a + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.11); }
    o.connect(g).connect(p).connect(this.bus.amb);
    o.start(t);
    o.stop(t + k * 0.13 + 0.2);
  }
  private pluck(f: number, v: number, len: number, to: AudioNode, at = 0) {
    const c = this.c!, t = c.currentTime + at;
    for (const [m, a] of [[1, 1], [2.003, 0.34], [3.01, 0.12]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len / m ** 0.5); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.05); }
  }
  /** Petikan pentatonik jarang; di bawah akar turun ke modus lebih gelap. */
  private music() {
    const root = this.under > 0.5 ? 110 : 146.83, S = this.under > 0.5 ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12, 14, 16], n = 2 + Math.floor(Math.random() * 4);
    let i = Math.floor(Math.random() * S.length);
    for (let k = 0; k < n; k++) { i = clamp(i + Math.floor(Math.random() * 5) - 2, 0, S.length - 1); this.pluck(root * 2 ** (S[i] / 12) * (this.inside > 0.5 ? 2 : 1), 0.075, 2.8, this.bus.mus, k * (0.34 + Math.random() * 0.12)); }
    this.pluck(root / 2, 0.06, 4.5, this.bus.mus);
    this.next.note = 5 + Math.random() * 8;
  }
  private burst(f: number, q: number, v: number, len: number, type: BiquadFilterType = 'bandpass') {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    fl.type = type; fl.frequency.value = f * (0.88 + Math.random() * 0.24); fl.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(fl).connect(g).connect(this.bus.sfx);
    s.start(t, Math.random() * 3, len + 0.05);
  }
  step(s: Surface, run: boolean) {
    const v = run ? 1.35 : 1;
    if (s === 'rumput') { this.burst(2600, 0.6, 0.12 * v, 0.13); this.burst(240, 0.9, 0.3 * v, 0.07); }
    else if (s === 'tanah') { this.burst(900, 0.6, 0.18 * v, 0.09); this.burst(150, 0.9, 0.4 * v, 0.08); }
    else if (s === 'kayu') { this.burst(330, 3.4, 0.85 * v, 0.1); this.burst(1500, 1, 0.07 * v, 0.03); }
    else if (s === 'batu') { this.burst(1500, 1.6, 0.26 * v, 0.05); this.burst(280, 1.2, 0.3 * v, 0.05); }
    else { this.burst(700, 0.7, 0.4 * v, 0.24); this.burst(2300, 0.7, 0.14 * v, 0.3); }
  }
  land(v: number) { this.burst(120, 0.8, clamp(v * 0.09, 0.2, 1.1), 0.16, 'lowpass'); }
  chime() { if (this.c?.state === 'running') [0, 4, 7, 12].forEach((n, i) => this.pluck(293.66 * 2 ** (n / 12), 0.09, 2.2, this.bus.mus, i * 0.11)); }
  tick() { if (this.c?.state === 'running') this.pluck(740, 0.035, 0.16, this.bus.sfx); }
}

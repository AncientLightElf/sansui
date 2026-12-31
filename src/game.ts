import { Vector3 } from 'three';
import { Audio } from './audio/audio';
import { FollowCamera } from './camera/follow';
import { Avatar } from './character/avatar';
import { Player } from './character/player';
import { assetUrl } from './config/target';
import { Input, type Action } from './controls/input';
import { clamp } from './core/math';
import { View } from './core/renderer';
import { progress, saveProgress, saveSettings, settings, type Settings } from './core/store';
import { buildPlaces, floorAt, OBJECTIVES, placeAt, type Place } from './data/places';
import { Interactions, type Offer } from './interactions/interactions';
import { Chart } from './minimap/chart';
import { WorldMap } from './minimap/worldmap';
import { Monitor } from './quality/monitor';
import { makeQuality } from './quality/quality';
import { h } from './ui/dom';
import { Hud } from './ui/hud';
import { Menus } from './ui/menus';
import { LoadingScreen, TitleScreen } from './ui/screens';
import { isUnderground, layout } from './world/data';
import { STOPS, type Lift } from './world/lifts';
import { World } from './world/world';

type State = 'muat' | 'judul' | 'main' | 'jeda' | 'peta' | 'pindah';

export class Game {
  readonly view: View;
  readonly world: World;
  readonly input: Input;
  readonly avatar = new Avatar();
  readonly audio = new Audio();
  player!: Player;
  camera!: FollowCamera;
  places: Place[] = [];
  state: State = 'muat';
  private hud!: Hud;
  private map!: WorldMap;
  private menus!: Menus;
  private title!: TitleScreen;
  private loading = new LoadingScreen();
  private veil = h('div', { class: 'ganti' });
  private inter!: Interactions;
  private monitor!: Monitor;
  private offer: Offer | null = null;
  private here: Place | null = null;
  private readonly dir = new Vector3();
  private known = new Set(progress.discovered);
  private time = 0;
  private last = 0;
  private saveT = 0;
  private slowT = 0;
  private readonly vista = new Vector3();
  private readonly look = new Vector3();

  constructor(canvas: HTMLCanvasElement, private ui: HTMLElement) {
    const q = makeQuality(settings.preset);
    this.view = new View(canvas, q);
    this.world = new World(this.view.renderer, q);
    this.input = new Input(canvas);
    this.input.onAction = (a) => this.act(a);
    ui.append(this.loading.root);
    addEventListener('resize', () => this.view.resize());
    addEventListener('pointerdown', () => this.audio.start(), { once: false, passive: true });
    addEventListener('keydown', () => this.audio.start());
    document.addEventListener('visibilitychange', () => { this.audio.suspend(document.hidden); if (document.hidden) { this.save(); if (this.state === 'main') this.pause(); } });
    addEventListener('pagehide', () => this.save());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.save(); this.ui.append(h('section', { class: 'lapis tirai' }, h('div', { class: 'panel' }, h('header', {}, h('h2', {}, 'Gambar terhenti')), h('div', { class: 'isi' }, h('p', {}, 'Perangkat kehabisan memori grafis. Posisimu tersimpan; pilih mutu Rendah bila ini terulang.'), h('div', { class: 'deret' }, h('button', { class: 'utama', onclick: () => location.reload() }, 'Muat ulang')))))); });
  }

  async start() {
    try {
      const w = this.world;
      await w.init((f, l) => this.loading.set(f, l));
      this.view.attach(w.scene);
      this.places = buildPlaces(w.data);
      const chart = new Chart(w.data, assetUrl('world/peta.webp'));
      this.player = new Player(w.col, w.data, w.lifts);
      this.camera = new FollowCamera(this.view.camera, w.col);
      this.inter = new Interactions(w.data, w.lifts);
      this.monitor = new Monitor(this.view, w);
      this.hud = new Hud(chart, this.input, this.places);
      this.map = new WorldMap(chart, this.places);
      this.map.onClose = () => this.closeMap();
      this.map.onTravel = (p) => { this.map.root.hidden = true; void this.travel(p); };
      this.menus = new Menus({
        resume: () => this.resume(), toTitle: () => void this.toTitle(), settingsChanged: (k) => this.changed(k), rideTo: (c, i) => this.ride(c, i), tick: () => this.audio.tick(), avatar: () => this.avatar,
      });
      this.menus.onEmpty = () => { if (this.state === 'jeda') this.resume(); };
      this.title = new TitleScreen({ play: () => void this.play(), settings: () => this.menus.settings(), character: () => this.menus.character(), credits: () => this.menus.credits() });
      this.ui.prepend(this.hud.root, this.title.root, this.map.root, this.veil, this.menus.root);
      this.wire();
      this.loading.set(0.8, 'Menyambut pemandangan Yggdrasil');
      await this.avatar.init();
      w.scene.add(this.avatar.root);
      this.setVista();
      await w.prepare(this.vista, (f) => this.loading.set(0.8 + f * 0.19, 'Menyambut pemandangan Yggdrasil'));
      this.loading.set(1, 'Siap');
      this.showTitle();
      this.last = performance.now();
      this.view.renderer.setAnimationLoop((t) => this.frame(t));
      this.loading.done();
    } catch (e) {
      console.error('[terra] gagal memuat', e);
      const gl = !this.view.renderer.getContext();
      this.loading.fail(gl ? 'Perangkat ini tidak mendukung WebGL 2.' : 'Dunia gagal dimuat. Periksa koneksi internet lalu coba lagi.', () => location.reload());
    }
  }

  private wire() {
    const p = this.player;
    p.onStep = (s, r) => this.audio.step(s, r);
    p.onLand = (v) => this.audio.land(v);
    p.onJump = () => this.audio.step(p.surfaceAt(), false);
    p.onLost = () => void this.rescue();
  }

  private setVista() {
    const v = layout.vista;
    this.vista.set(v.x, this.world.data.outer(v.x, v.y) + 13, -v.y);
    this.look.set(120, 640, 0);
  }
  private showTitle() {
    this.state = 'judul';
    this.input.enabled = false;
    this.hud.root.hidden = true;
    this.avatar.root.visible = false;
    const at = progress.at, near = at ? placeAt(this.places, new Vector3(at[0], at[2], -at[1]))?.name ?? 'hutan' : null;
    this.title.show(near);
  }
  private async toTitle() {
    this.save();
    this.state = 'pindah';
    await this.fade(async () => { await this.world.prepare(this.vista); this.showTitle(); });
  }

  private async fade(work: () => Promise<void>, text = '') {
    this.veil.textContent = text;
    this.veil.classList.add('tutup');
    await new Promise((r) => setTimeout(r, 340));
    try { await work(); } finally { this.veil.classList.remove('tutup'); }
  }

  private async play() {
    if (this.state !== 'judul') return;
    this.state = 'pindah';
    const s = layout.spawn, at = progress.at;
    await this.fade(async () => {
      if (at) await this.moveTo(at[0], at[1], at[2], at[3]);
      else await this.moveTo(s.x, s.y, this.world.data.groundSafe(s.x, s.y), Math.PI / 2);
      this.title.hide();
      this.enter();
    }, 'Memasuki Kerajaan Elf');
    if (!progress.seenHints) { this.hud.hints(true); progress.seenHints = true; saveProgress(); }
    if (!at) this.hud.announce('Kerajaan Elf', 'Kamu terbangun di tepi hutan, di bawah tajuk Yggdrasil.');
  }
  private enter() {
    this.view.lens();
    this.avatar.root.visible = true;
    this.hud.root.hidden = false;
    this.state = 'main';
    this.input.enabled = true;
    this.input.reset();
  }

  async moveTo(x: number, y: number, z: number, yaw: number) {
    const p = new Vector3(x, z, -y);
    await this.world.prepare(p);
    this.player.place(p, yaw);
    this.camera.snap(this.player.pos, yaw);
  }
  async travel(p: Place) {
    this.state = 'pindah';
    this.input.enabled = false;
    try {
      await this.fade(async () => { const a = p.arrive; await this.moveTo(a.x, a.y, a.z, a.yaw); this.enter(); }, p.name);
    } catch {
      this.enter();
      this.hud.announce('Belum bisa ke sana', 'Zona tujuan gagal dimuat. Periksa koneksi lalu coba lagi.');
    }
    this.save();
  }
  private async rescue() {
    if (this.state !== 'main') return;
    this.state = 'pindah';
    this.input.enabled = false;
    const s = this.player.safe.clone();
    await this.fade(async () => { await this.world.prepare(s); this.player.place(s); this.camera.snap(this.player.pos, this.camera.yaw); this.enter(); }, 'Kembali ke pijakan terakhir');
  }

  private pause() { if (this.state !== 'main') return; this.state = 'jeda'; this.halt(); this.menus.pause(); }
  private halt() { this.input.enabled = false; this.input.release(); }
  private resume() { this.menus.close(); if (this.state === 'jeda') { this.state = 'main'; this.input.enabled = true; } }
  private closeMap() { this.map.root.hidden = true; if (this.state === 'peta') { this.state = 'main'; this.input.enabled = true; } }

  private act(a: Action) {
    if (a === 'pause') {
      if (this.state === 'peta') this.closeMap();
      else if (this.menus.open) this.menus.back();
      else this.pause();
    } else if (a === 'map') {
      if (this.state === 'peta') return this.closeMap();
      if (this.state !== 'main') return;
      this.state = 'peta';
      this.halt();
      this.map.open(this.player.pos, this.player.yaw, this.known, this.goal()?.id ?? null, this.here?.name ?? 'Hutan Yggdrasil');
    } else if (a === 'interact' && this.state === 'main' && this.offer) {
      const o = this.offer;
      this.audio.tick();
      if (o.kind === 'lift-panggil') { o.car.call(o.stop); this.hud.announce('Lift datang', `Tunggu di tepi poros ${STOPS[o.stop].name}.`); return; }
      if (o.kind === 'portal') { this.act('map'); return; }
      this.state = 'jeda';
      this.halt();
      if (o.kind === 'papan') this.reveal(this.places.find((p) => p.id === 'guild')!);
      if (o.kind === 'lift-naik') this.menus.lift(o.car);
      else if (o.kind === 'papan') this.menus.message('Papan petualang', this.board());
      else if (o.kind === 'lihat') this.menus.message(o.title, o.text);
    }
  }
  private board() {
    const left = this.places.filter((p) => !this.known.has(p.id)).map((p) => p.name), n = this.places.length;
    return [`Kamu sudah menemukan ${n - left.length} dari ${n} tempat.`, left.length ? `Belum dikunjungi: ${left.join(', ')}.` : 'Semua tempat di Kerajaan Elf sudah kamu temukan.', 'Tempat yang sudah ditemukan bisa dituju lewat portal di seberang plaza.'];
  }
  private ride(c: Lift, i: number) { this.resume(); c.goal = i; }

  private changed(k: keyof Settings) {
    this.audio.apply();
    if (k === 'preset') { this.save(); location.reload(); }
  }
  private goal(): Place | null {
    const o = OBJECTIVES[progress.objective];
    return o ? this.places.find((p) => p.id === o.place)! : null;
  }
  private discover() {
    this.here = placeAt(this.places, this.player.pos);
    this.reveal(this.here);
  }
  private reveal(p: Place | null) {
    if (p && !this.known.has(p.id)) {
      this.known.add(p.id);
      progress.discovered = [...this.known];
      this.audio.chime();
      this.hud.announce(p.name, p.hint);
      this.save();
    }
    while (OBJECTIVES[progress.objective] && this.known.has(OBJECTIVES[progress.objective].place)) { progress.objective++; saveProgress(); }
  }
  private save() {
    if (this.player && this.state !== 'judul' && this.state !== 'muat') {
      const p = this.world.lifts.riding(this.player.pos) ? this.player.safe : this.player.grounded ? this.player.pos : this.player.safe;
      progress.at = [+p.x.toFixed(2), +(-p.z).toFixed(2), +p.y.toFixed(2), +this.player.yaw.toFixed(3)];
      saveProgress();
    }
    saveSettings();
  }

  private frame(t: number) {
    const ms = Math.min(t - this.last, 1000), dt = clamp(ms / 1000, 0, 0.1);
    this.last = t;
    this.time += dt;
    const { world: w, player: p, input: i } = this, cam = this.view.camera;
    if (this.state === 'judul') {
      const a = Math.sin(this.time * 0.05) * 26;
      cam.position.set(this.vista.x + a, this.vista.y + Math.sin(this.time * 0.11) * 1.2, this.vista.z);
      // Pohon digeser ke kanan agar menu kiri tidak menutupinya.
      const wide = innerWidth > innerHeight, L = this.look;
      cam.fov = wide ? 32 : 50;
      cam.updateProjectionMatrix();
      const dx = L.x - cam.position.x, dz = L.z - cam.position.z, s = wide ? 0.17 : 0;
      cam.lookAt(L.x + dz * s, wide ? 640 : 420, L.z - dx * s);
      cam.updateMatrixWorld();
      w.update(dt, this.time, cam.position, this.vista);
    } else {
      if (this.state === 'main') {
        i.update();
        // Dunia menunggu bila lantai di depan belum termuat, supaya pemain tidak jatuh menembus zona kosong.
        const ready = w.zones.ready(p.pos, 8);
        w.lifts.update(dt, this.liftClear(), p.pos);
        if (ready) p.update(dt, i.move.x, i.move.y, this.camera.yaw, i.run, i.take('jump'));
        this.camera.update(dt, p.pos, i.look.x, i.look.y, i.zoom);
        i.look.x = i.look.y = i.zoom = 0;
        this.discover();
        if ((this.saveT += dt) > 10) { this.saveT = 0; this.save(); }
      }
      this.avatar.root.position.copy(p.pos);
      this.avatar.root.rotation.y = p.yaw;
      this.avatar.update(this.state === 'main' ? dt : 0, p.motion, p.speed, this.camera.dist);
      w.update(dt, this.time, cam.position, p.pos, cam.getWorldDirection(this.dir));
      if ((this.slowT += dt) > 0.12 && this.state === 'main') {
        this.slowT = 0;
        this.offer = this.inter.find(p.pos);
        this.hud.setAsk(this.offer?.label ?? null);
        this.sound(0.12);
      }
      if (this.state === 'main') this.hud.update(dt, p.pos, p.yaw, cam, this.goal(), OBJECTIVES[progress.objective]?.text ?? '', this.here, this.known);
    }
    this.view.render(dt);
    if (this.monitor.frame(ms)) { this.hud.debug.hidden = !settings.debug; if (settings.debug) this.hud.debug.textContent = this.monitor.text(p); }
  }
  /** Lift berpenumpang melambat bila ruang batang di atasnya belum siap. */
  private liftClear() {
    const c = this.world.lifts.riding(this.player.pos);
    if (!c || !c.moving) return true;
    const d = Math.sign(STOPS[c.goal].z - c.z);
    return this.world.zones.ready(new Vector3(c.x, clamp(c.z + d * 45, 101, 1040), 0), 6);
  }
  private sound(dt: number) {
    const p = this.player.pos, x = p.x, y = -p.z, riv = this.world.data.river(x, y), under = isUnderground(x, y, p.y) ? 1 : 0, [lx, ly] = layout.river.lip, f = floorAt(p), inside = f !== 'permukaan' && !under && Math.hypot(x, y) < 100 ? 1 : 0;
    const car = this.world.lifts.cars.reduce((a, b) => (Math.abs(a.z - p.y) < Math.abs(b.z - p.y) ? a : b));
    this.audio.update(dt, { river: riv ? clamp(1 - Math.max(0, riv[0] - riv[2]) / 34, 0, 1) * clamp(1 - Math.abs(p.y - riv[1]) / 40, 0, 1) : 0, falls: clamp(1 - Math.hypot(x - lx, y - ly, p.y - 110) / 210, 0, 1) ** 2, height: clamp((p.y - 100) / 940, 0, 1), inside, under, wind: 0.5, lift: Math.abs(car.z - p.y) < 40 && Math.hypot(x, y) < 40 ? car.speed : 0, forest: p.y < 140 ? 1 : 0.4 }, this.time);
  }
}

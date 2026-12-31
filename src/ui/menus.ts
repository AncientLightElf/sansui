import { CAPSULE_ID, OWN_ID, ROSTER, type Avatar } from '../character/avatar';
import { progress, resetProgress, saveSettings, settings, type Settings } from '../core/store';
import { target } from '../config/target';
import { isTouch, type Preset } from '../quality/quality';
import type { Lift } from '../world/lifts';
import { STOPS } from '../world/lifts';
import { h, icon } from './dom';

type Kid = Node | string | null;
export interface MenuHost {
  resume(): void; toTitle(): void; settingsChanged(k: keyof Settings): void; rideTo(car: Lift, stop: number): void; tick(): void; avatar(): Avatar | null;
}
const MOTION = { idle: 'diam', walk: 'jalan', run: 'lari', jump: 'lompat' } as const;

/** Panel bertumpuk; tombol kembali selalu menutup satu tingkat. */
export class Menus {
  readonly root = h('section', { class: 'lapis tirai', hidden: true });
  private stack: (() => HTMLElement)[] = [];
  onEmpty: () => void = () => {};
  constructor(private host: MenuHost) {
    this.root.addEventListener('pointerdown', (e) => { if (e.target === this.root) this.back(); });
    this.root.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button')) host.tick(); });
  }
  get open() { return this.stack.length > 0; }
  private show(f: () => HTMLElement) { this.stack.push(f); this.paint(); }
  private paint() {
    const f = this.stack[this.stack.length - 1];
    this.root.hidden = !f;
    this.root.replaceChildren(...(f ? [f()] : []));
    this.root.querySelector<HTMLElement>('.isi button, .isi input')?.focus({ preventScroll: true });
  }
  back() { this.stack.pop(); this.paint(); if (!this.stack.length) this.onEmpty(); }
  close() { this.stack = []; this.paint(); }
  private panel(title: string, ...kids: Kid[]) {
    return h('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', {}, h('h2', {}, title), h('button', { class: 'bulat', 'aria-label': 'Tutup', onclick: () => this.back() }, icon('tutup'))), h('div', { class: 'isi' }, ...kids));
  }
  private stem(items: [string, string | null, () => void, boolean?][]) {
    return h('ul', { class: 'batang' }, ...items.map(([t, s, fn, off]) => h('li', {}, h('button', { class: 'simpul', disabled: off, onclick: fn }, t, s ? h('small', {}, s) : null))));
  }

  pause() {
    this.show(() => this.panel('Jeda', this.stem([
      ['Lanjutkan', null, () => this.host.resume()],
      ['Pengaturan', 'Grafis, kamera, dan suara', () => this.settings()],
      ['Karakter', 'Pilih karakter atau muat GLB', () => this.character()],
      ['Kendali', null, () => this.controls()],
      ['Kembali ke layar judul', 'Posisimu tersimpan', () => { this.close(); this.host.toTitle(); }],
    ])));
  }
  message(title: string, text: string[]) {
    this.show(() => this.panel(title, ...text.map((t) => h('p', {}, t)), h('div', { class: 'deret' }, h('button', { class: 'utama', onclick: () => this.back() }, 'Tutup'))));
  }
  lift(car: Lift) {
    this.show(() => this.panel('Lift akar', this.stem([...STOPS.entries()].reverse().map(([i, s]) => [s.name, `${i === car.stop ? 'Anda di sini, ' : ''}+${Math.round(s.z)} m`, () => { this.close(); this.host.rideTo(car, i); this.onEmpty(); }, i === car.stop]))));
  }
  controls() {
    const row = (a: string, b: string) => h('div', { class: 'baris' }, h('span', {}, a), h('span', {}, b));
    this.show(() => this.panel('Kendali',
      h('h3', {}, 'Papan ketik dan mouse'), row('Berjalan', 'W A S D atau tombol panah'), row('Lari', settings.runToggle ? 'Shift (tekan sekali)' : 'Tahan Shift'), row('Lompat', 'Spasi'), row('Interaksi', 'E'), row('Peta', 'M'), row('Jeda', 'Esc atau P'), row('Kamera', 'Klik layar, gerakkan mouse; roda untuk jarak'),
      h('h3', {}, 'Layar sentuh'), row('Berjalan', 'Joystick kiri'), row('Lari', 'Dorong joystick melewati lingkaran, atau tombol panah ganda'), row('Kamera', 'Geser di area kanan; cubit untuk jarak'), row('Lompat dan interaksi', 'Tombol di kanan bawah')));
  }
  credits() {
    this.show(() => this.panel('Kredit',
      h('p', {}, 'Terra: Isekai Reincarnation, wilayah pertama: Kerajaan Elf di bawah Yggdrasil. Status: prototipe internal.'),
      h('h3', {}, 'Tekstur dan langit'), h('p', {}, 'Poly Haven dan ambientCG (CC0), batu berlumut oleh rubberduck (CC0), pohon dibuat dengan ez-tree oleh Daniel Greenheck (MIT), kulit pinus dari TextureCan (CC0).'), h('p', {}, 'Tekstur semak dan rumput oleh LOLIPOP (@lolipop_1707), lisensi CC BY 4.0, dipotong dan digabung ke atlas.'),
      h('h3', {}, 'Karakter'), ...ROSTER.map((r) => h('p', {}, `${r.name}: ${r.credit}`)),
      h('h3', {}, 'Huruf'), h('p', {}, 'Marcellus dan Alegreya Sans, SIL Open Font License.'),
      h('h3', {}, 'Perangkat lunak'), h('p', {}, 'three.js, three-mesh-bvh, postprocessing, n8ao, meshoptimizer. Model dibuat dengan Blender. Seluruh suara disintesis langsung di perangkat.')));
  }

  settings() {
    const s = settings, changed = (k: keyof Settings) => { saveSettings(); this.host.settingsChanged(k); };
    const range = (k: 'sensitivity' | 'distance' | 'volume' | 'ambience' | 'music' | 'steps', label: string, a: number, b: number, st: number) => { const i = h('input', { type: 'range', min: a, max: b, step: st, value: s[k], 'aria-label': label }); i.addEventListener('input', () => { s[k] = Number(i.value); changed(k); }); return h('div', { class: 'baris' }, h('span', {}, label), i); };
    const check = (k: 'adaptive' | 'invertY' | 'mute' | 'debug' | 'runToggle', label: string, note?: string) => { const i = h('input', { type: 'checkbox', 'aria-label': label }); i.checked = s[k]; i.addEventListener('change', () => { s[k] = i.checked; changed(k); }); return h('label', { class: 'baris' }, h('span', {}, label, note ? h('small', {}, note) : null), i); };
    this.show(() => {
      const pick = h('div', { class: 'pilih', role: 'group', 'aria-label': 'Mutu grafis' }, ...(['low', 'medium', 'high', 'ultra'] as Preset[]).map((p, i) => h('button', { 'aria-pressed': String(s.preset === p), onclick: () => { if (s.preset === p) return; s.preset = p; saveSettings(); this.confirmReload(); } }, ['Rendah', 'Sedang', 'Tinggi', 'Ultra'][i])));
      return this.panel('Pengaturan',
        h('h3', {}, 'Grafis'), h('div', { class: 'baris' }, h('span', {}, 'Mutu', h('small', {}, 'Mengubahnya memuat ulang dunia')), pick), check('adaptive', 'Resolusi menyesuaikan', 'Turun sementara saat gambar tersendat'), check('debug', 'Panel pengujian', 'FPS, draw call, segitiga, memori, zona'),
        h('h3', {}, 'Kamera dan gerak'), range('sensitivity', 'Kepekaan', 0.3, 2.5, 0.05), range('distance', 'Jarak kamera', 1.6, 9, 0.1), check('invertY', 'Balik arah tegak'), isTouch ? null : check('runToggle', 'Shift sekali tekan untuk lari'),
        h('h3', {}, 'Suara'), range('volume', 'Keseluruhan', 0, 1, 0.01), range('ambience', 'Alam', 0, 1, 0.01), range('music', 'Musik', 0, 1, 0.01), range('steps', 'Langkah', 0, 1, 0.01), check('mute', 'Bisukan'),
        h('h3', {}, 'Perjalanan'), h('div', { class: 'baris' }, h('span', {}, 'Tempat ditemukan', h('small', {}, `${progress.discovered.length} dari 19`)), h('button', { class: 'garis', onclick: () => this.confirmReset() }, 'Ulangi dari awal')));
    });
  }
  private confirmReload() {
    this.show(() => this.panel('Muat ulang dunia?', h('p', {}, 'Mutu grafis baru dipakai setelah dunia dimuat ulang. Posisimu tersimpan.'), h('div', { class: 'deret' }, h('button', { class: 'utama', onclick: () => { this.host.settingsChanged('preset'); } }, 'Muat ulang'), h('button', { class: 'garis', onclick: () => this.back() }, 'Nanti saja'))));
  }
  private confirmReset() {
    this.show(() => this.panel('Ulangi perjalanan?', h('p', {}, 'Daftar tempat, tujuan, dan posisi terakhir dihapus dari perangkat ini. Pengaturan tidak berubah.'), h('div', { class: 'deret' }, h('button', { class: 'utama', onclick: () => { resetProgress(); location.reload(); } }, 'Ulangi perjalanan'), h('button', { class: 'garis', onclick: () => this.back() }, 'Batal'))));
  }

  character(note = '') {
    this.show(() => {
      const a = this.host.avatar(), i = a?.info, file = h('input', { type: 'file', accept: '.glb,model/gltf-binary', hidden: true });
      const again = (n: string) => { this.stack.pop(); this.character(n); };
      file.addEventListener('change', () => { const f = file.files?.[0]; if (f && a) a.loadFile(f).then(() => again('')).catch((e: Error) => again(`Berkas tidak dapat dipakai: ${e.message}`)); });
      const rows = (Object.keys(MOTION) as (keyof typeof MOTION)[]).map((m) => h('div', { class: 'baris' }, h('span', {}, `Animasi ${MOTION[m]}`), h('span', {}, i?.mapped[m] ?? 'tidak ada di GLB')));
      const choose = (id: string) => void a?.choose(id).then(() => again('')).catch((e: Error) => again(`Karakter tidak dapat dimuat: ${e.message}`));
      const opt = (id: string, name: string, note: string) => h('button', { class: 'tokoh', 'aria-pressed': String(i?.id === id), onclick: () => choose(id) }, h('span', {}, name), h('small', {}, note));
      return this.panel('Karakter',
        note || i?.error ? h('p', { class: 'salah', role: 'alert' }, note || i!.error!) : null,
        h('div', { class: 'roster', role: 'group', 'aria-label': 'Pilih karakter' },
          ...ROSTER.map((r) => opt(r.id, r.name, r.credit)),
          i?.id === OWN_ID ? opt(OWN_ID, i.name, 'GLB milikmu, tersimpan di perangkat ini') : null,
          opt(CAPSULE_ID, 'Kapsul uji', 'Bentuk sederhana untuk memeriksa ukuran dan tabrakan')),
        h('div', { class: 'deret', style: 'margin:14px 0' }, h('button', { class: 'garis', onclick: () => file.click() }, 'Pilih berkas GLB'), file),
        h('p', {}, 'Berkas GLB pilihanmu hanya disimpan di perangkat ini dan tidak diunggah.'),
        ...(i?.placeholder ? [] : rows), i && !i.placeholder && !i.clips.length ? h('p', {}, 'GLB ini tidak membawa klip animasi, jadi karakter bergerak tanpa animasi.') : null);
    });
  }
  static version = `Prototipe internal, target ${target}`;
}

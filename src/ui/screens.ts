import { h } from './dom';
import { Menus } from './menus';

export class LoadingScreen {
  readonly root = h('section', { class: 'lapis muat', role: 'progressbar', 'aria-label': 'Memuat dunia', 'aria-valuemin': 0, 'aria-valuemax': 100 });
  private bar = h('i');
  private pct = h('span', { class: 'persen' }, '0%');
  private text = h('p', {}, 'Menyiapkan dunia');
  private body = h('div', {}, h('h1', {}, 'Terra'), this.text, this.pct);
  constructor() { this.root.append(h('div', { class: 'muat-isi' }, h('div', { class: 'tumbuh' }, this.bar), this.body)); }
  set(f: number, label: string) {
    this.bar.style.transform = `scaleY(${f})`;
    this.pct.textContent = `${Math.round(f * 100)}%`;
    this.text.textContent = label;
    this.root.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  }
  fail(msg: string, retry: () => void) {
    this.pct.remove();
    this.text.textContent = msg;
    this.body.append(h('div', { class: 'deret' }, h('button', { class: 'utama', onclick: retry }, 'Coba lagi')));
  }
  done() { this.root.style.opacity = '0'; this.root.style.pointerEvents = 'none'; setTimeout(() => this.root.remove(), 900); }
}

export class TitleScreen {
  readonly root = h('section', { class: 'lapis judul', hidden: true });
  constructor(on: { play(): void; settings(): void; character(): void; credits(): void }) {
    const item = (t: string, fn: () => void, id = '') => h('li', {}, h('button', { class: 'simpul', onclick: fn, id }, t));
    this.root.append(h('div', { class: 'judul-isi' }, h('h1', {}, 'Terra'), h('p', { class: 'anak' }, 'Isekai Reincarnation'), h('ul', { class: 'batang' }, item('Masuk ke hutan', on.play, 'mulai'), item('Karakter', on.character), item('Pengaturan', on.settings), item('Kredit', on.credits))), h('p', { class: 'versi' }, Menus.version));
  }
  show(saved: string | null) {
    const b = this.root.querySelector('#mulai')!;
    b.replaceChildren(saved ? 'Lanjutkan perjalanan' : 'Masuk ke hutan', ...(saved ? [h('small', {}, `Terakhir di ${saved}`)] : []));
    this.root.hidden = false;
    this.root.style.opacity = '1';
    (b as HTMLElement).focus({ preventScroll: true });
  }
  hide() { this.root.style.opacity = '0'; setTimeout(() => (this.root.hidden = true), 700); }
}

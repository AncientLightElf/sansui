import type { Vector3 } from 'three';
import { layout, type WorldData } from '../world/data';
import { STOPS, type Lift, type Lifts } from '../world/lifts';

export type Offer =
  | { kind: 'lihat'; label: string; title: string; text: string[] }
  | { kind: 'portal' | 'papan'; label: string }
  | { kind: 'lift-panggil'; label: string; car: Lift; stop: number }
  | { kind: 'lift-naik'; label: string; car: Lift };
interface Spot { x: number; y: number; z: number; r: number; label: string; title: string; text: string[]; kind?: 'portal' | 'papan' }

/** Benda yang dapat ditindak; hanya satu tawaran aktif, yang paling dekat. */
export class Interactions {
  private spots: Spot[] = [];
  constructor(w: WorldData, private lifts: Lifts) {
    const Z = w.json.areaZ, hall = w.json.levels.find((l) => l.kind === 'hall')!, ax = hall.landings[0] + Math.PI / 2, { hall: [hx, hy], floorZ } = layout.darkElf;
    const a = (id: string) => layout.areas.find((q) => q.id === id)!;
    const add = (x: number, y: number, z: number, r: number, label: string, title: string, ...text: string[]) => this.spots.push({ x, y, z, r, label, title, text });
    add(Math.cos(ax) * 58, Math.sin(ax) * 58, hall.z + 2.8, 4.6, 'Dekati buaian', 'Buaian kelahiran', 'Kelopak akar terbuka hangat. Di sinilah Yggdrasil menerima jiwa yang datang dari dunia lain.', 'Wujud yang akan kamu ambil belum ditentukan. Pohon ini hanya mencatat bahwa kamu telah tiba.');
    const p = a('portal'), py = Math.atan2(-p.y, -p.x);
    add(p.x - Math.cos(py) * 2.4, p.y - Math.sin(py) * 2.4, Z.portal, 3.4, 'Periksa portal', 'Portal Kayu', 'Permukaannya berputar seperti air tenang, tetapi tanganmu tertahan seolah menyentuh kaca.', 'Jalur ke wilayah lain belum terbuka.');
    add(hx, hy, floorZ, 5.4, 'Amati kristal akar', 'Kristal akar', 'Kristal tumbuh dari simpul akar terdalam. Cahayanya berdenyut pelan, seirama dengan sesuatu di atas sana.', 'Kaum yang tinggal di bawah menjaganya, dan jarang mengambil pecahannya.');
    add(a('pasar').x, a('pasar').y, Z.pasar, 6, 'Lihat pasar', 'Pasar Akar', 'Sepuluh kios berjajar di sela akar besar. Lentera sudah menyala, tetapi para pedagang belum datang.');
    add(387, 114, Z.paviliun + 0.55, 3, 'Duduk memandang sungai', 'Paviliun Sungai', 'Air dari mata air timur laut lewat di bawah lantai kayu ini sebelum mengalir ke selatan, keluar dari kerajaan.');
    add(a('arena').x, a('arena').y, Z.arena, 7, 'Lihat lapangan', 'Arena Hutan', 'Tanah lapang ini dipadatkan oleh langkah latihan bertahun-tahun. Sasaran kayu berdiri di sisi barat.');
    const g = layout.gate, gy = (g.guildYaw * Math.PI) / 180, gp = (g.portalYaw * Math.PI) / 180, at = (u: number, v: number): [number, number] => [g.guild[0] + u * Math.cos(gy) - v * Math.sin(gy), g.guild[1] + u * Math.sin(gy) + v * Math.cos(gy)];
    const act = (x: number, y: number, r: number, label: string, kind: 'portal' | 'papan') => this.spots.push({ x, y, z: Z.gerbang, r, label, title: '', text: [], kind });
    act(g.portal[0] + Math.cos(gp) * 1.4, g.portal[1] + Math.sin(gp) * 1.4, 3.6, 'Masuki portal', 'portal');
    act(...at(4.4, 5.2), 2.4, 'Baca papan petualang', 'papan');
    act(...at(-5.6, -5.2), 2.2, 'Baca papan petualang', 'papan');
    add(...at(-7.2, 0), Z.gerbang, 2.4, 'Dekati meja guild', 'Meja pendaftaran', 'Buku tamu terbuka di halaman kosong. Petugas cabang belum datang.', 'Papan di dinding kanan mencatat tempat yang sudah dan belum dijelajahi.');
    for (const o of w.json.outposts) add(o.x, o.y, o.z, 7, 'Periksa pos', o.name, o.id === 'mata-air' ? 'Air jernih keluar dari sela batu dan akar. Sungai kerajaan bermula di sini.' : 'Menara ini mengawasi jalur lingkar dan batas hutan di luar kerajaan.');
  }
  find(p: Vector3): Offer | null {
    const car = this.lifts.riding(p);
    if (car) return car.moving ? null : { kind: 'lift-naik', label: 'Pilih lantai', car };
    const near = this.lifts.nearest(p);
    if (near && near.car.stop !== near.stop && !(near.car.moving && near.car.goal === near.stop)) return { kind: 'lift-panggil', label: `Panggil lift ke ${STOPS[near.stop].name}`, car: near.car, stop: near.stop };
    let best: Spot | null = null, q = 1;
    for (const s of this.spots) {
      if (Math.abs(p.y - s.z) > 3.5) continue;
      const d = Math.hypot(p.x - s.x, -p.z - s.y) / s.r;
      if (d < q) { q = d; best = s; }
    }
    if (best?.kind) return { kind: best.kind, label: best.label };
    return best && { kind: 'lihat', label: best.label, title: best.title, text: best.text };
  }
}

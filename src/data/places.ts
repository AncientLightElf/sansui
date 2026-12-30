import { Vector3 } from 'three';
import { isInsideTrunk, isUnderground, layout, type WorldData } from '../world/data';

export type FloorId = 'permukaan' | 'spiral' | 'bawah' | string;
export interface Place { id: string; name: string; hint: string; x: number; y: number; z: number; r: number; floor: FloorId; arrive: { x: number; y: number; z: number; yaw: number }; icon: 'wilayah' | 'tingkat' | 'pos' | 'gelap' }
export interface Floor { id: FloorId; name: string; z: number }

export const FLOORS: Floor[] = [
  ...[...layout.levels].reverse().map((l) => ({ id: l.id as string, name: l.name, z: l.z })),
  { id: 'permukaan', name: 'Permukaan', z: 100 },
  { id: 'bawah', name: 'Bawah akar', z: 30 },
];
const LEVEL_HINT: Record<string, string> = {
  'dahan-280': 'Permukiman terendah; tiga jembatan gantung menghubungkan enam dahan',
  'aula-410': 'Balai besar di tengah batang, tempat buaian kelahiran',
  'dahan-530': 'Permukiman di atas awan pagi',
  'dahan-800': 'Rumah-rumah tinggi dengan pandangan ke seluruh lembah',
  'dahan-1040': 'Dahan teratas, tepat di bawah tajuk',
};

export function buildPlaces(w: WorldData): Place[] {
  const out: Place[] = [], j = w.json;
  const approach = (x: number, y: number, r: number) => {
    let best = 1e9, q = [x, y, 0];
    for (const p of j.paths) for (const c of p.pts) { const e = Math.abs(Math.hypot(c[0] - x, c[1] - y) - r); if (e < best && Math.hypot(c[0], c[1]) > 146) { best = e; q = c; } }
    return { x: q[0], y: q[1], z: w.groundSafe(q[0], q[1]), yaw: Math.atan2(y - q[1], x - q[0]) };
  };
  for (const a of layout.areas) {
    const z = j.areaZ[a.id] ?? w.groundSafe(a.x, a.y), arrive = a.id === 'batang' ? { x: -46, y: -31, z: 100.05, yaw: 0.6 } : approach(a.x, a.y, a.id === 'air-terjun' ? 82 : a.r * 0.9);
    out.push({ id: a.id, name: a.name, hint: a.hint, x: a.x, y: a.y, z, r: a.id === 'batang' ? 108 : a.id === 'air-terjun' ? 84 : a.r, floor: 'permukaan', arrive, icon: a.id === 'dark-elf' ? 'gelap' : 'wilayah' });
  }
  for (const l of layout.levels) out.push({ id: l.id, name: l.name, hint: LEVEL_HINT[l.id], x: 0, y: 0, z: l.z, r: 340, floor: l.id, arrive: { x: 20, y: 0, z: l.z, yaw: 0 }, icon: 'tingkat' });
  const { shaft: [sx, sy], hall: [hx, hy], floorZ } = layout.darkElf, dl = Math.hypot(sx - hx, sy - hy), ux = (sx - hx) / dl, uy = (sy - hy) / dl;
  out.push({ id: 'aula-akar', name: 'Aula Bawah Akar', hint: 'Ruang Dark Elf 70 meter di bawah lantai hutan', x: hx, y: hy, z: floorZ, r: 46, floor: 'bawah', arrive: { x: hx + ux * 36, y: hy + uy * 36, z: floorZ, yaw: Math.atan2(-uy, -ux) }, icon: 'gelap' });
  const { guild: [gx, gy], guildYaw, guildDepth } = layout.gate, ga = (guildYaw * Math.PI) / 180, gc = Math.cos(ga), gs = Math.sin(ga);
  out.push({ id: 'guild', name: 'Guild Petualang', hint: 'Cabang Pintu Hutan, tempat para penjelajah berkumpul', x: gx - (gc * guildDepth) / 2, y: gy - (gs * guildDepth) / 2, z: j.areaZ.gerbang, r: 11, floor: 'permukaan', arrive: { x: gx + gc * 6, y: gy + gs * 6, z: j.areaZ.gerbang, yaw: ga + Math.PI }, icon: 'pos' });
  for (const o of j.outposts) out.push({ id: o.id, name: o.name, hint: o.id === 'mata-air' ? 'Hulu sungai di dataran timur laut' : 'Menara jaga di jalur lingkar', x: o.x, y: o.y, z: o.z, r: 22, floor: 'permukaan', arrive: approach(o.x, o.y, 14), icon: 'pos' });
  return out;
}

export function floorAt(p: Vector3): FloorId {
  if (isUnderground(p.x, -p.z, p.y)) return 'bawah';
  if (p.y > 250) for (const l of layout.levels) if (Math.abs(p.y - l.z) < 9) return l.id;
  if (p.y > 104 && isInsideTrunk(p.x, -p.z, p.y)) return 'spiral';
  return 'permukaan';
}
export function placeAt(places: Place[], p: Vector3): Place | null {
  const f = floorAt(p);
  let best: Place | null = null, q = 1;
  for (const a of places) {
    if (a.floor !== f) continue;
    const d = Math.hypot(p.x - a.x, -p.z - a.y) / a.r;
    if (d < q && Math.abs(p.y - a.z) < 45) { q = d; best = a; }
  }
  return best;
}

export const OBJECTIVES: { place: string; text: string }[] = [
  { place: 'gerbang', text: 'Masuk lewat Pintu Hutan' },
  { place: 'guild', text: 'Singgah ke cabang Guild Petualang' },
  { place: 'pasar', text: 'Ikuti jalur tanah ke Pasar Akar' },
  { place: 'batang', text: 'Masuk ke Batang Yggdrasil' },
  { place: 'aula-410', text: 'Naik ke Aula Kelahiran di tengah batang' },
  { place: 'dahan-530', text: 'Kunjungi permukiman Dahan Senandung' },
  { place: 'dahan-1040', text: 'Capai Dahan Mahkota di bawah tajuk' },
  { place: 'portal', text: 'Turun dan temukan Portal Kayu' },
  { place: 'paviliun', text: 'Beristirahat di Paviliun Sungai' },
  { place: 'air-terjun', text: 'Susuri sungai sampai Air Terjun' },
  { place: 'dark-elf', text: 'Cari Pintu Dark Elf di sela akar' },
  { place: 'aula-akar', text: 'Turuni tangga ke Aula Bawah Akar' },
  { place: 'arena', text: 'Kunjungi Arena Hutan di barat' },
];

/** Titik petunjuk berikutnya: lift, pintu batang, atau tangga bila tujuan berada di lantai lain. */
export function waypoint(t: Place, p: Vector3, out: Vector3): { at: Vector3; via: string | null } {
  const f = floorAt(p), lx = p.x >= 0 ? layout.lift.offset : -layout.lift.offset, high = p.y > 130;
  const up = t.icon === 'tingkat';
  if (f === 'bawah' && t.floor !== 'bawah') return { at: out.set(layout.darkElf.shaft[0], 101, -layout.darkElf.shaft[1]), via: 'Tangga ke permukaan' };
  if (up && f !== t.floor) {
    if (isInsideTrunk(p.x, -p.z, p.y) || high) return { at: out.set(lx, (high ? p.y : 100) + 1.4, 0), via: 'Lift akar' };
    let best = 1e9;
    for (const e of layout.trunk.entrances) { const a = (e.angle * Math.PI) / 180, x = Math.cos(a) * 128, y = Math.sin(a) * 128, d = Math.hypot(p.x - x, -p.z - y); if (d < best) { best = d; out.set(x, 106, -y); } }
    return { at: out, via: 'Pintu batang' };
  }
  if (!up && high) return { at: out.set(lx, p.y + 1.4, 0), via: 'Lift akar' };
  if (t.floor === 'bawah' && f !== 'bawah') return { at: out.set(layout.darkElf.shaft[0], 102, -layout.darkElf.shaft[1]), via: 'Tangga turun' };
  if (up) return { at: out.set(p.x, p.y, p.z), via: null };
  return { at: out.set(t.x, t.z + 2.4, -t.y), via: null };
}

import { detectPreset, isTouch, type Preset } from '../quality/quality';

export interface Settings {
  preset: Preset; adaptive: boolean; sensitivity: number; invertY: boolean; distance: number;
  volume: number; ambience: number; music: number; steps: number; mute: boolean; debug: boolean; hints: boolean; runToggle: boolean; character: string;
}
export interface Progress { discovered: string[]; objective: number; at: [number, number, number, number] | null; seenHints: boolean }

const K = 'terra.pengaturan', P = 'terra.perjalanan';
const read = <T extends object>(k: string, d: T): T => {
  try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan penuh atau diblokir: permainan tetap jalan */ } };

export const settings: Settings = read<Settings>(K, {
  preset: detectPreset(), adaptive: true, sensitivity: 1, invertY: false, distance: isTouch ? 6 : 5.8,
  volume: 0.8, ambience: 0.8, music: 0.5, steps: 0.7, mute: false, debug: false, hints: true, runToggle: false, character: '2b',
});
const fresh = (): Progress => ({ discovered: [], objective: 0, at: null, seenHints: false });
export const progress: Progress = read<Progress>(P, fresh());
export const saveSettings = () => write(K, settings);
let wiped = false;
export const saveProgress = () => { if (!wiped) write(P, progress); };
/** Hapus perjalanan lalu kunci penyimpanan sampai halaman dimuat ulang, agar `pagehide` tidak menulis posisi lama. */
export const resetProgress = () => { write(P, fresh()); wiped = true; };

/** Penyimpanan berkas karakter milik pengguna di perangkat ini saja. */
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('terra', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('berkas');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export async function fileStore(op: 'get'): Promise<{ name: string; data: ArrayBuffer } | null>;
export async function fileStore(op: 'put', v: { name: string; data: ArrayBuffer }): Promise<null>;
export async function fileStore(op: 'delete'): Promise<null>;
export async function fileStore(op: 'get' | 'put' | 'delete', v?: { name: string; data: ArrayBuffer }) {
  const d = await db();
  return new Promise<{ name: string; data: ArrayBuffer } | null>((ok, no) => {
    const s = d.transaction('berkas', op === 'get' ? 'readonly' : 'readwrite').objectStore('berkas');
    const r: IDBRequest = op === 'get' ? s.get('karakter') : op === 'put' ? s.put(v, 'karakter') : s.delete('karakter');
    r.onsuccess = () => ok(op === 'get' ? (r.result ?? null) : null);
    r.onerror = () => no(r.error);
  });
}

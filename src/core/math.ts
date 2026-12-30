import { Vector3 } from 'three';

/** Satu-satunya konversi koordinat: peta (x timur, y utara, z elevasi) -> Three.js (x, z, -y). */
export const toThree = (x: number, y: number, z: number, out = new Vector3()) => out.set(x, z, -y);

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash2 = (x: number, y: number, s = 0) => (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177)) >>> 0;

const lattice = (x: number, y: number) => {
  const h = hash2(x, y, 7);
  return ((Math.imul(h ^ (h >>> 13), 1274126177) >>> 8) & 0xffff) / 0xffff;
};
export function valueNoise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return lerp(lerp(lattice(i, j), lattice(i + 1, j), u), lerp(lattice(i, j + 1), lattice(i + 1, j + 1), u), v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0, a = 1;
  for (let k = 0; k < oct; k++) {
    s += a * valueNoise(x + k * 19.1, y - k * 7.7);
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s;
}

export type Preset = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality {
  preset: Preset; pixelRatio: number; textureSize: number; normalMaps: boolean; anisotropy: number; shadowSize: number; shadowRadius: number; shadowEvery: number;
  tree0: number; tree1: number; cover: number; coverDensity: number; grassR: number; grassD: number; lamps: number; ao: boolean; bloom: boolean; smaa: boolean; msaa: number; terrainDetail: number; detail: number; water: number; clouds: number;
}
const PRESETS: Record<Preset, Omit<Quality, 'preset'>> = {
  low: { pixelRatio: 1, textureSize: 512, normalMaps: false, anisotropy: 2, shadowSize: 1024, shadowRadius: 40, shadowEvery: 2, tree0: 20, tree1: 70, cover: 20, coverDensity: 0.4, grassR: 24, grassD: 3, lamps: 0, ao: false, bloom: false, smaa: false, msaa: 4, terrainDetail: 0, detail: 0.6, water: 0, clouds: 10 },
  medium: { pixelRatio: 1.5, textureSize: 1024, normalMaps: true, anisotropy: 4, shadowSize: 1024, shadowRadius: 80, shadowEvery: 2, tree0: 30, tree1: 95, cover: 34, coverDensity: 0.7, grassR: 34, grassD: 4, lamps: 3, ao: false, bloom: true, smaa: false, msaa: 4, terrainDetail: 1, detail: 1, water: 1, clouds: 18 },
  high: { pixelRatio: 2, textureSize: 2048, normalMaps: true, anisotropy: 8, shadowSize: 2048, shadowRadius: 115, shadowEvery: 1, tree0: 38, tree1: 125, cover: 50, coverDensity: 1, grassR: 48, grassD: 7, lamps: 6, ao: true, bloom: true, smaa: false, msaa: 4, terrainDetail: 1, detail: 1.5, water: 1, clouds: 26 },
  ultra: { pixelRatio: 2, textureSize: 2048, normalMaps: true, anisotropy: 8, shadowSize: 3072, shadowRadius: 150, shadowEvery: 1, tree0: 50, tree1: 150, cover: 60, coverDensity: 1, grassR: 62, grassD: 9, lamps: 6, ao: true, bloom: true, smaa: false, msaa: 4, terrainDetail: 1, detail: 1.5, water: 1, clouds: 26 },
};
export const isTouch = matchMedia('(pointer: coarse)').matches;

export function makeQuality(preset: Preset): Quality {
  const p = { preset, ...PRESETS[preset] };
  // Layar HP rapat piksel: batasi resolusi render, bukan komposisi dunia.
  if (isTouch) p.pixelRatio = Math.min(p.pixelRatio, preset === 'high' ? 1.5 : 1.15);
  return p;
}
export function detectPreset(): Preset {
  // HP selalu mulai dari rendah; browser tidak memberi tahu kelas GPU, dan pemain bisa menaikkannya di menu.
  if (isTouch) return 'low';
  return (navigator.hardwareConcurrency ?? 4) >= 8 ? 'high' : 'medium';
}

export type Preset = 'low' | 'medium' | 'high';
export interface Quality {
  preset: Preset; pixelRatio: number; textureSize: number; normalMaps: boolean; anisotropy: number; shadowSize: number; shadowRadius: number;
  tree0: number; tree1: number; cover: number; coverDensity: number; lamps: number; ao: boolean; bloom: boolean; smaa: boolean; terrainDetail: number; detail: number; water: number; clouds: number;
}
const PRESETS: Record<Preset, Omit<Quality, 'preset'>> = {
  low: { pixelRatio: 1, textureSize: 512, normalMaps: false, anisotropy: 2, shadowSize: 1024, shadowRadius: 32, tree0: 20, tree1: 76, cover: 20, coverDensity: 0.4, lamps: 0, ao: false, bloom: false, smaa: false, terrainDetail: 0, detail: 0.6, water: 0, clouds: 10 },
  medium: { pixelRatio: 1.5, textureSize: 1024, normalMaps: true, anisotropy: 4, shadowSize: 2048, shadowRadius: 48, tree0: 34, tree1: 105, cover: 34, coverDensity: 0.7, lamps: 3, ao: false, bloom: true, smaa: true, terrainDetail: 1, detail: 1, water: 1, clouds: 18 },
  high: { pixelRatio: 2, textureSize: 2048, normalMaps: true, anisotropy: 8, shadowSize: 4096, shadowRadius: 70, tree0: 56, tree1: 165, cover: 50, coverDensity: 1, lamps: 6, ao: true, bloom: true, smaa: true, terrainDetail: 1, detail: 1.5, water: 1, clouds: 26 },
};
export const isTouch = matchMedia('(pointer: coarse)').matches;

export function makeQuality(preset: Preset): Quality {
  const p = { preset, ...PRESETS[preset] };
  // Layar HP rapat piksel: batasi resolusi render, bukan komposisi dunia.
  if (isTouch) p.pixelRatio = Math.min(p.pixelRatio, preset === 'high' ? 1.5 : 1.15);
  return p;
}
export function detectPreset(): Preset {
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if (isTouch) return mem >= 8 ? 'medium' : 'low';
  return (navigator.hardwareConcurrency ?? 4) >= 8 ? 'high' : 'medium';
}

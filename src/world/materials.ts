import { Color, DoubleSide, FrontSide, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture, Vector4, type WebGLRenderer } from 'three';
import defs from '../data/materials.json';
import { assetUrl } from '../config/target';
import { patch, shared, type PatchOpts } from './shading';
import type { Quality } from '../quality/quality';

interface Def { map?: string; set?: string; normal?: string; alpha?: number; rough?: number; metal?: number; color?: number[]; emissive?: number[]; emit?: number; emissiveMap?: string; side?: string; foliage?: number; moss?: number; inlay?: string }

export class Materials {
  private tex = new Map<string, Promise<Texture>>();
  private mats = new Map<string, MeshStandardMaterial>();
  private readonly aniso: number;
  bytes = 0;

  constructor(renderer: WebGLRenderer, private q: Quality) {
    this.aniso = Math.min(q.anisotropy, renderer.capabilities.getMaxAnisotropy());
  }

  /** Tekstur WebP -> ImageBitmap, diperkecil pada preset rendah. */
  texture(name: string, srgb = !/_(n|orm)$|fx$|noise/.test(name), maxSize = this.q.textureSize): Promise<Texture> {
    const key = `${name}@${maxSize}`;
    let p = this.tex.get(key);
    if (!p) {
      p = this.load(name, srgb, maxSize);
      this.tex.set(key, p);
    }
    return p;
  }
  private async load(name: string, srgb: boolean, maxSize: number) {
    const loader = new ImageBitmapLoader();
    loader.setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' });
    let bmp = await loader.loadAsync(assetUrl(`assets/textures/${name}.webp`));
    if (bmp.width > maxSize) bmp = await createImageBitmap(bmp, { resizeWidth: maxSize, resizeHeight: Math.round((bmp.height * maxSize) / bmp.width), resizeQuality: 'high', premultiplyAlpha: 'none' });
    const t = new Texture(bmp);
    t.flipY = false;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = srgb ? SRGBColorSpace : LinearSRGBColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = this.aniso;
    t.needsUpdate = true;
    this.bytes += bmp.width * bmp.height * 5.33;
    return t;
  }

  /** Material bersama menurut nama di GLB. `variant` memisahkan material ber-fade/angin. */
  get(name: string, variant = '', extra: PatchOpts = {}, range?: Vector4): MeshStandardMaterial {
    const key = name + variant;
    const hit = this.mats.get(key);
    if (hit) return hit;
    const d = ((defs as Record<string, Def>)[name] ?? { color: [0.6, 0.5, 0.4] }) as Def;
    const m = new MeshStandardMaterial({ name: key, roughness: d.rough ?? 1, metalness: d.metal ?? 0, vertexColors: true });
    m.side = d.side === 'double' ? DoubleSide : FrontSide;
    if (d.color) m.color = new Color(...(d.color as [number, number, number]));
    const uniforms: PatchOpts['uniforms'] = {};
    const pend: Promise<unknown>[] = [];
    // Slot diisi tekstur kosong lebih dulu agar define shader stabil sejak kompilasi pertama.
    const slot = (k: 'map' | 'normalMap' | 'roughnessMap' | 'aoMap' | 'metalnessMap' | 'emissiveMap', n: string) => {
      m[k] = placeholder(k === 'normalMap');
      pend.push(this.texture(n).then((t) => { m[k] = t; }));
    };
    if (d.map) slot('map', d.map);
    if (d.set) {
      slot('roughnessMap', `${d.set}_orm`);
      slot('aoMap', `${d.set}_orm`);
      if (this.q.normalMaps) slot('normalMap', `${d.set}_n`);
    } else if (d.normal && this.q.normalMaps) slot('normalMap', d.normal);
    if (d.alpha) { m.alphaTest = d.alpha; m.alphaToCoverage = !!d.foliage && this.q.msaa > 0; }
    if (d.emissive) { m.emissive = new Color(...(d.emissive as [number, number, number])); m.emissiveIntensity = d.emit ?? 1; }
    if (d.emissiveMap) slot('emissiveMap', d.emissiveMap);
    if (d.moss) {
      uniforms.tMoss = { value: placeholder() };
      uniforms.tMossN = { value: placeholder(true) };
      pend.push(this.texture('moss_c').then((t) => (uniforms.tMoss.value = t)), this.texture('moss_n').then((t) => (uniforms.tMossN.value = t)));
    }
    if (d.inlay) {
      uniforms.tInlay = { value: placeholder() };
      pend.push(this.texture(d.inlay).then((t) => (uniforms.tInlay.value = t)));
      Object.assign(extra, INLAY);
    }
    if (name === 'M_Portal') Object.assign(extra, PORTAL);
    if (range) uniforms.uRange = { value: range };
    if (name === 'M_InnerBark') extra = { ...extra, ...SAP };
    if (name === 'M_Wood') m.color.setRGB(0.82, 0.76, 0.72);
    if (name === 'M_Bark' && !extra.macro) extra = { ...extra, macro: 90 };
    if (name === 'M_Canopy') extra = { ...extra, macro: 700, map: CANOPY_MAP };
    patch(m, { moss: d.moss, foliage: d.foliage, ...extra, uniforms: { ...uniforms, ...extra.uniforms } });
    if (d.alpha && variant.includes('leaf')) m.defines = { ...m.defines, TERRA_LEAF: '' };
    this.mats.set(key, m);
    this.pending.push(...pend);
    return m;
  }
  pending: Promise<unknown>[] = [];
  async ready() {
    while (this.pending.length) await Promise.all(this.pending.splice(0));
  }
  async loadShared() {
    shared.uNoise.value = await this.texture('noise', false, 512);
  }
}

let white: Texture | undefined, flat: Texture | undefined;
function placeholder(normal = false): Texture {
  const make = (c: string) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1;
    const g = cv.getContext('2d')!;
    g.fillStyle = c;
    g.fillRect(0, 0, 1, 1);
    const t = new Texture(cv);
    t.needsUpdate = true;
    return t;
  };
  return normal ? (flat ??= make('#8080ff')) : (white ??= make('#888'));
}

const CANOPY_MAP = `#include <map_fragment>
 { vec3 far=texture2D(map,vMapUv*.19).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35+far*.75,.6)*1.25; }`;
/** Urat getah: garis cahaya hangat yang mengalir naik di dinding dalam batang; ungu redup di bawah akar. */
const SAP: PatchOpts = {
  key: 'getah',
  emissive: `float an=atan(vTerra.z,vTerra.x)*9.; vec2 sq=vec2(an+.22*sin(vTerra.y*.05+an)+1.5*texture2D(uNoise,vec2(an*.13,vTerra.y/160.)).r,vTerra.y/34.);
 float nv=texture2D(uNoise,vec2(sq.x*.115,sq.y*.16)).g-.5; float px=max(length(fwidth(vTerra)),1e-4), gn=length(vec2(dFdx(nv),dFdy(nv)))*1.4/px;
 float dv=abs(nv)/max(gn,.012); float vein=smoothstep(.20+px*.5,.03,dv)*smoothstep(.40,.62,texture2D(uNoise,vec2(an*.05,vTerra.y/220.)).b);
 float flow=.55+.45*sin(vTerra.y*.12-uTime*.8+an); totalEmissiveRadiance+=vein*flow*(vec3(.95,.42,.09)*.85*gIn+vec3(.40,.16,.95)*1.1*gUnder);`,
};
const INLAY: PatchOpts = {
  fragmentPars: 'uniform sampler2D tInlay;',
  map: `vec4 sampledDiffuseColor=texture2D(map,vTerra.xz/3.); float gi=texture2D(tInlay,vMapUv).r; diffuseColor.rgb*=mix(sampledDiffuseColor.rgb*vec3(.92,.88,.84),vec3(.62,.44,.18),gi);`,
  rough: `float roughnessFactor=mix(texture2D(roughnessMap,vTerra.xz/3.).g*.72,.34,gi);`,
  normal: `#ifdef USE_NORMALMAP_TANGENTSPACE\n vec3 mapN=texture2D(normalMap,vTerra.xz/3.).xyz*2.-1.; normal=normalize(tbn*mix(mapN,vec3(0.,0.,1.),gi));\n#endif`,
  key: 'inlay',
};
const PORTAL: PatchOpts = {
  emissive: `vec2 pq=vTerra.xz; vec3 pv=vec3(length(pq-vec2(200.,130.)),vTerra.y,0.); vec2 c=vPUv-.5; float r=length(c)*2.; float a=atan(c.y,c.x);
 float sw=texture2D(uNoise,vec2(a/6.2832*2.+r*1.1-uTime*.05,r*.7-uTime*.09)).g; float s2=texture2D(uNoise,vec2(a/6.2832*3.-r*1.7+uTime*.03,r*1.3+uTime*.05)).r;
 float ring=smoothstep(.55,1.,r); float core=1.-smoothstep(0.,.75,r); totalEmissiveRadiance=mix(vec3(.02,.16,.18),vec3(.16,.82,.78),pow(sw*s2*2.2,1.6))*(.35+1.2*ring)+vec3(.25,.7,.66)*core*.18;`,
  vertexPars: 'varying vec2 vPUv;', vertexMain: 'vPUv=uv;', fragmentPars: 'varying vec2 vPUv;', key: 'portal',
};

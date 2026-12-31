import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataArrayTexture, DataTexture, RedFormat, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace, NoColorSpace, Group, Vector3, ImageBitmapLoader, Texture } from 'three';
import { assetUrl } from '../config/target';
import type { WorldData } from './data';
import type { Materials } from './materials';
import type { Quality } from '../quality/quality';
import { MEADOW, patch } from './shading';
import { layout } from './data';

const LAYERS = ['soil', 'forest', 'litter', 'rock', 'moss', 'turf'];

async function pixels(lib: Materials, name: string, size: number) {
  const t = await lib.texture(name), cv = new OffscreenCanvas(size, size), g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(t.image as ImageBitmap, 0, 0, size, size);
  return g.getImageData(0, 0, size, size).data;
}

async function layerArrays(lib: Materials, q: Quality) {
  const S = Math.min(1024, q.textureSize), n = LAYERS.length, A = new Uint8Array(S * S * 4 * n), B = new Uint8Array(S * S * 4 * n);
  await Promise.all(LAYERS.map(async (l, k) => {
    const [c, nn, o] = await Promise.all([pixels(lib, `${l}_c`, S), pixels(lib, `${l}_n`, S), pixels(lib, `${l}_orm`, S)]);
    const off = k * S * S * 4;
    for (let i = 0; i < S * S * 4; i += 4) {
      A[off + i] = c[i]; A[off + i + 1] = c[i + 1]; A[off + i + 2] = c[i + 2]; A[off + i + 3] = o[i + 2];
      B[off + i] = nn[i]; B[off + i + 1] = nn[i + 1]; B[off + i + 2] = o[i + 1]; B[off + i + 3] = o[i];
    }
  }));
  return [A, B].map((d, i) => {
    const t = new DataArrayTexture(d, S, S, n);
    t.format = RGBAFormat;
    t.colorSpace = i ? NoColorSpace : SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = q.anisotropy;
    t.needsUpdate = true;
    return t;
  });
}

const FRAG = /* glsl */ `
vec2 gp=vec2(vTerra.x,-vTerra.z); vec2 suv=gp/1600.+.5; float inn=step(max(abs(gp.x),abs(gp.y)),800.);
vec3 sp=texture2D(tSplat,suv).rgb*inn; float lawn=texture2D(tLawn,suv).r*inn; float shd=mix(.75,texture2D(tShade,suv).r,inn);
vec3 gN=normalize(transpose(mat3(viewMatrix))*vNormal); float camD=distance(vTerra,cameraPosition);
float n1=texture2D(uNoise,gp/57.).r, n2=texture2D(uNoise,gp/9.3).g, n3=texture2D(uNoise,gp/210.).b;
float steep=max(sp.g,smoothstep(.80,.66,gN.y));
float w[5]; w[0]=smoothstep(.22,.62,sp.r+(n2-.5)*.38); w[3]=smoothstep(.30,.62,steep+(n2-.5)*.4);
w[4]=smoothstep(.42,.66,n1*.8+sp.b*.55+(n2-.5)*.25); w[2]=smoothstep(.38,.70,shd*.62+(n2-.5)*.6+(n3-.5)*.5); w[1]=.55;
w[2]*=(1.-w[4]*.7);
for(int i=1;i<5;i++) if(i!=3) w[i]*=(1.-w[0])*(1.-w[3]); w[0]*=1.-w[3];
vec4 cA=vec4(0.), cB=vec4(0.); float tot=0.; vec2 gdx=dFdx(gp), gdy=dFdy(gp);
for(int i=0;i<5;i++){ if(w[i]<.02) continue; float sc=i==3?6.5:(i==0?3.1:(i==4?2.2:3.6)); vec2 u=gp/sc;
 if(i==3&&abs(gN.y)<.75){ u=(abs(gN.x)>abs(gN.z)?vec2(vTerra.z,vTerra.y):vec2(vTerra.x,vTerra.y))/sc; }
 vec4 a=textureGrad(tLA,vec3(u,float(i)),gdx/sc,gdy/sc); vec4 b=textureGrad(tLB,vec3(u,float(i)),gdx/sc,gdy/sc);
 float hw=w[i]*(.25+a.a); hw=pow(hw,2.2); cA+=a*hw; cB+=b*hw; tot+=hw; }
cA/=max(tot,1e-4); cB/=max(tot,1e-4);
vec3 col=cA.rgb; col=mix(col,mix(vec3(dot(col,vec3(.33))),col,.62)*vec3(.74,.70,.56),w[0]); col*=(.62+.75*n3)*(.82+.36*n1); col=mix(col,col*vec3(.80,1.02,.62),.55*(1.-w[0])*(1.-w[3]));
col*=1.-.55*sp.b*(1.-smoothstep(.0,.3,w[3]))*.6;
{ vec3 mw=meadow(gp), gb, gt; meadowCol(mw,gb,gt); vec2 tu=gp/1.9; vec4 tA=textureGrad(tLA,vec3(tu,5.),gdx/1.9,gdy/1.9), tB=textureGrad(tLB,vec3(tu,5.),gdx/1.9,gdy/1.9); float lum=mix(.35+tA.r*2.9,1.,smoothstep(16.,60.,camD)), near=1.-smoothstep(uGrassR*.62,uGrassR*.98,camD);
 vec3 turf=mix(gb,gt,clamp(lum*.30+.14*n2,0.,1.))*mix(.86,.30+.52*lum,near); float tw=smoothstep(.12,.70,lawn+(n2-.5)*.3)*.96*(1.-w[3]); col=mix(col,turf,tw); cB=mix(cB,tB,tw); }
vec3 farC=texture2D(tCanopy,gp/62.).rgb*(.55+.9*texture2D(uNoise,gp/390.).r); float farW=smoothstep(170.,520.,camD)*(1.-w[3]*.8)*(1.-w[0]*inn*.75)*(1.-.8*inn*(1.-shd));
col=mix(col,farC*vec3(.72,.86,.60),farW); diffuseColor.rgb=col; float tRough=mix(cB.b,.95,farW)*mix(1.,.55,sp.b); float tAO=mix(cB.a,1.,farW);
`;

/** Terrain 1,6 km: 64 chunk, empat LOD dengan rok penutup celah; di luar batas satu grid renggang. */
export class Terrain {
  readonly group = new Group();
  private chunks: { mesh: Mesh; c: Vector3; lod: number; i: number; j: number }[] = [];
  private index = new Map<number, BufferAttribute>();
  private geos = new Map<string, BufferGeometry>();
  mat!: MeshStandardMaterial;
  tris = 0;

  constructor(private w: WorldData, private lib: Materials, private q: Quality) {}

  async init() {
    const clamp = (t: Texture) => { t.wrapS = t.wrapT = ClampToEdgeWrapping; return t; };
    const [[la, lb], splat, shade, canopy] = await Promise.all([layerArrays(this.lib, this.q), this.map('splat'), this.map('shade'), this.lib.texture('canopy_c')]);
    clamp(splat); clamp(shade);
    this.mat = new MeshStandardMaterial({ roughness: 1 });
    patch(this.mat, {
      key: 'terrain',
      uniforms: { tLA: { value: la }, tLB: { value: lb }, tSplat: { value: splat }, tShade: { value: shade }, tCanopy: { value: canopy }, tLawn: { value: this.lawn() }, uGrassR: { value: this.q.grassR } },
      fragmentPars: 'precision highp sampler2DArray; uniform sampler2DArray tLA, tLB; uniform sampler2D tSplat, tShade, tCanopy, tLawn; uniform float uGrassR;' + MEADOW,
      map: FRAG,
      rough: 'float roughnessFactor=tRough;',
      normal: `vec2 dn=(cB.xy*2.-1.)*(1.-farW*.6)*1.15; vec3 tn=normalize(vec3(gN.x+dn.x,gN.y,gN.z-dn.y)); normal=normalize((viewMatrix*vec4(tn,0.)).xyz); diffuseColor.rgb*=mix(1.,tAO,.8);`,
    });
    const n = layout.half * 2 / layout.chunk;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const mesh = new Mesh(this.geometry(i, j, 20), this.mat);
      mesh.receiveShadow = true;
      const x = -800 + 200 * i + 100, y = -800 + 200 * j + 100;
      this.chunks.push({ mesh, c: new Vector3(x, this.w.groundSafe(x, y), -y), lod: 20, i, j });
      this.group.add(mesh);
    }
    const outer = new Mesh(this.outer(), this.mat);
    outer.receiveShadow = false;
    this.group.add(outer);
  }
  private lawn() {
    const M = this.w.lawnSize, t = new DataTexture(this.w.lawn, M, M, RedFormat);
    t.unpackAlignment = 1; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true;
    return t;
  }
  private async map(name: string) {
    const l = new ImageBitmapLoader();
    l.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new Texture(await l.loadAsync(assetUrl(`world/${name}.webp`)));
    t.flipY = false; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.needsUpdate = true;
    return t;
  }

  update(cam: Vector3) {
    this.tris = 0;
    let budget = 2;
    for (const c of this.chunks) {
      const d = Math.max(0, Math.hypot(cam.x - c.c.x, (cam.y - c.c.y) * 0.8, cam.z - c.c.z) - 141);
      const k = this.q.terrainDetail ? 1 : 0.6, want = d < 90 * k ? 2 : d < 280 * k ? 4 : d < 650 * k ? 8 : 20;
      if (want !== c.lod && budget > 0) {
        const key = `${c.i},${c.j},${want}`;
        if (!this.geos.has(key)) budget--;
        c.mesh.geometry = this.geometry(c.i, c.j, want);
        c.lod = want;
      }
      this.tris += (c.mesh.geometry.index?.count ?? 0) / 3;
    }
  }
  settle(cam: Vector3) { for (let i = 0; i < 40; i++) this.update(cam); }

  private geometry(ci: number, cj: number, step: number) {
    const key = `${ci},${cj},${step}`, hit = this.geos.get(key);
    if (hit) return hit;
    const w = this.w, G = w.json.grid, N = w.json.n, n = 200 / step + 1, m = n + 2, P = new Float32Array(m * m * 3), U = new Int8Array(m * m * 4), s = step / G, bi = ci * 100, bj = cj * 100, H = w.height;
    const at = (i: number, j: number) => { const v = H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]; return Number.isNaN(v) ? 100 : v; };
    let hole = false;
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) {
      const ia = Math.min(n - 1, Math.max(0, a - 1)), ib = Math.min(n - 1, Math.max(0, b - 1)), i = bi + ia * s, j = bj + ib * s, k = b * m + a, skirt = a === 0 || b === 0 || a === m - 1 || b === m - 1;
      const raw = H[j * N + i];
      if (Number.isNaN(raw)) hole = true;
      P[k * 3] = -800 + i * G; P[k * 3 + 1] = at(i, j) - (skirt ? 1.2 + step * 0.35 : 0); P[k * 3 + 2] = 800 - j * G;
      const r = Math.max(1, s / 2) | 0, nx = (at(i - r, j) - at(i + r, j)) / (2 * r * G), ny = (at(i, j - r) - at(i, j + r)) / (2 * r * G), l = 127 / Math.hypot(nx, ny, 1);
      U[k * 4] = nx * l; U[k * 4 + 1] = l; U[k * 4 + 2] = -ny * l;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setAttribute('normal', new BufferAttribute(U, 4, true));
    let idx = hole ? null : this.index.get(step);
    if (!idx) {
      const f: number[] = [];
      const bad = (k: number) => { const x = P[k * 3] + 800, y = 800 - P[k * 3 + 2]; return hole && Number.isNaN(H[(y / G) * N + x / G]); };
      for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) {
        const p = b * m + a, q = p + 1, r = p + m, t = r + 1;
        if (!(bad(p) || bad(q) || bad(r))) f.push(p, q, r);
        if (!(bad(q) || bad(t) || bad(r))) f.push(q, t, r);
      }
      idx = new BufferAttribute(new Uint16Array(f), 1);
      if (!hole) this.index.set(step, idx);
    }
    g.setIndex(idx);
    g.computeBoundingSphere();
    this.geos.set(key, g);
    return g;
  }

  private outer() {
    const line = (v: number) => {
      const s = new Set<number>();
      for (let a = -800; a <= 800; a += 50) s.add(a);
      for (let a = 850, d = 50; a < 6200; a += d, d *= 1.055) { s.add(Math.round(a)); s.add(-Math.round(a)); }
      for (let a = -120; a <= 120; a += 6) s.add(Math.round(v + a));
      return [...s].sort((a, b) => a - b);
    };
    const X = line(layout.vista.x), Y = line(layout.vista.y), nx = X.length, P = new Float32Array(nx * Y.length * 3), f: number[] = [];
    Y.forEach((y, j) => X.forEach((x, i) => { const k = (j * nx + i) * 3; P[k] = x; P[k + 1] = this.w.outer(x, y); P[k + 2] = -y; }));
    for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
      if (X[i] >= -800 && X[i + 1] <= 800 && Y[j] >= -800 && Y[j + 1] <= 800) continue;
      const p = j * nx + i;
      f.push(p, p + 1, p + nx, p + 1, p + nx + 1, p + nx);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setIndex(f);
    g.computeVertexNormals();
    return g;
  }
}

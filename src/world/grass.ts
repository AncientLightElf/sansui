import { BufferAttribute, ClampToEdgeWrapping, DataTexture, DoubleSide, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshStandardMaterial, NearestFilter, RedFormat, Sphere, Vector2, Vector3, Vector4 } from 'three';
import { mulberry } from '../core/math';
import type { Quality } from '../quality/quality';
import type { WorldData } from './data';
import { MEADOW, patch } from './shading';

const BLADES = 6, WIN = 96;

/** Jendela data 192 m di sekitar pemain: tinggi terrain per 2 m dan kerapatan rumput per 1 m. */
class Window {
  readonly h: DataTexture;
  readonly d: DataTexture;
  readonly org = new Vector2(1e9, 1e9);
  constructor(private w: WorldData) {
    this.h = new DataTexture(new Float32Array(WIN * WIN), WIN, WIN, RedFormat, FloatType);
    this.d = new DataTexture(new Uint8Array(4 * WIN * WIN), WIN * 2, WIN * 2, RedFormat);
    this.d.unpackAlignment = 1;
    for (const t of [this.h, this.d]) { t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = false; }
    this.h.minFilter = this.h.magFilter = NearestFilter;
    this.d.minFilter = this.d.magFilter = LinearFilter;
  }
  update(x: number, y: number) {
    const G = this.w.json.grid, ox = Math.round((x - WIN) / 16) * 16, oy = Math.round((y - WIN) / 16) * 16;
    if (ox === this.org.x && oy === this.org.y) return;
    this.org.set(ox, oy);
    const H = this.h.image.data as unknown as Float32Array, D = this.d.image.data as unknown as Uint8Array, { half, n } = this.w.json, L = this.w.lawn, M = this.w.lawnSize;
    for (let j = 0; j < WIN; j++) for (let i = 0; i < WIN; i++) {
      const a = (ox + i * G + half) / G, b = (oy + j * G + half) / G, v = a < 0 || b < 0 || a >= n || b >= n ? NaN : this.w.height[b * n + a];
      H[j * WIN + i] = Number.isNaN(v) ? -1e3 : v;
    }
    for (let j = 0; j < WIN * 2; j++) for (let i = 0; i < WIN * 2; i++) {
      const a = ox + i + half, b = oy + j + half;
      D[j * WIN * 2 + i] = a < 1 || b < 1 || a >= M - 1 || b >= M - 1 ? 0 : L[b * M + a];
    }
    this.h.needsUpdate = this.d.needsUpdate = true;
  }
}

type Geo = { p: number[]; n: number[]; k: number[]; f: number[] };
/** Pita melengkung meruncing. `k` = (t 0..1, jenis: 0 daun, 1 kelopak, 2 putik). */
function ribbon(g: Geo, a: number, x0: number, z0: number, h: number, w: number, lean: number, curl: number, seg: number, sharp = true) {
  const c = Math.cos(a), s = Math.sin(a), b = g.p.length / 3, quads = sharp ? seg - 1 : seg;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, th = lean + curl * t, r = h * (lean * t + curl * t * t * 0.5), y = h * t * Math.cos(th * 0.55), W = w * (1 - t ** 1.7) * (0.82 + 0.5 * t * (1 - t) * 2), ny = Math.sin(th), nr = -Math.cos(th);
    for (const sd of i === seg && sharp ? [0] : [-1, 1]) {
      g.p.push(x0 + c * r - (s * sd * W) / 2, y, z0 + s * r + (c * sd * W) / 2);
      g.n.push(c * nr * -1 - s * sd * 0.5, Math.max(0.1, ny), s * nr * -1 + c * sd * 0.5);
      g.k.push(t, 0);
    }
  }
  for (let i = 0; i < quads; i++) { const q = b + i * 2; g.f.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  if (sharp) { const q = b + (seg - 1) * 2; g.f.push(q, q + 1, q + 2); }
}
function tuft(seg: number, width: number, spread: number): Geo {
  const g: Geo = { p: [], n: [], k: [], f: [] }, r = mulberry(7);
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * 6.283 + (r() - 0.5) * 0.9, q = spread * (0.25 + 0.75 * r()), h = 0.62 + 0.38 * r();
    ribbon(g, a + (r() - 0.5) * 1.2, Math.cos(a) * q, Math.sin(a) * q, i === 0 ? 1 : h, width * (0.8 + r() * 0.45), 0.16 + r() * 0.34, 0.5 + r() * 1.05, seg);
  }
  return g;
}
function flower(petals: number, width: number): Geo {
  const g: Geo = { p: [], n: [], k: [], f: [] }, r = mulberry(19);
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); ribbon(g, a, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.45 + r() * 0.2, width, 0.35, 0.9, 2); }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + r(), x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09, h = 0.78 + r() * 0.3, lean = 0.12 + r() * 0.12;
    ribbon(g, a, x, z, h, width * 0.42, lean, 0.12, 2);
    const cx = x + Math.cos(a) * h * (lean + 0.06), cz = z + Math.sin(a) * h * (lean + 0.06), R = 0.085 + r() * 0.035, tx = Math.cos(a) * 0.45, tz = Math.sin(a) * 0.45, b0 = g.p.length / 3;
    g.p.push(cx, h * 0.985, cz); g.n.push(tx, 1, tz); g.k.push(1, 2);
    for (let q = 0; q < petals; q++) {
      const b = (q / petals) * 6.283, w = (Math.PI / petals) * 0.92, at = (ang: number, rad: number, up: number) => { const dx = Math.cos(ang) * rad, dz = Math.sin(ang) * rad; g.p.push(cx + dx, h * 0.99 + up - (dx * tx + dz * tz) * 0.8, cz + dz); g.n.push(tx + Math.cos(ang) * 0.3, 1, tz + Math.sin(ang) * 0.3); g.k.push(1, 1); }, k = g.p.length / 3;
      at(b - w * 0.55, R * 0.62, 0.012); at(b, R * 1.05, 0.026); at(b + w * 0.55, R * 0.62, 0.012);
      g.f.push(b0, k, k + 1, b0, k + 1, k + 2);
    }
    const m = g.p.length / 3; g.p.push(cx, h * 1.0 + 0.012, cz); g.n.push(tx, 1, tz); g.k.push(1, 2);
    for (let q = 0; q < 5; q++) { const b = q * 1.2566; g.p.push(cx + Math.cos(b) * R * 0.27, h * 0.99 + 0.008, cz + Math.sin(b) * R * 0.27); g.n.push(tx, 1, tz); g.k.push(1, 2); }
    for (let q = 0; q < 5; q++) g.f.push(m, m + 1 + q, m + 1 + ((q + 1) % 5));
  }
  return g;
}

/** Posisi tuft dihitung dari kisi dunia di vertex shader: kisi yang sama untuk semua cincin LOD, sehingga pergantian LOD tidak menggeser rumpun. */
const PARS = /* glsl */ `
attribute vec2 aCell; attribute vec2 aKind;
uniform highp sampler2D tH; uniform sampler2D tD; uniform sampler2D uNoise; uniform vec2 uOrg, uFwd; uniform vec4 uLat; uniform vec3 uRing;
varying vec3 vBlade; varying vec2 vKind;
${MEADOW}
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(vec2 c,uint k){ return vec3(pcg(uvec3(uint(int(c.x)+32768),uint(int(c.y)+32768),k)))*(1./4294967295.); }
float hTex(ivec2 i){ return texelFetch(tH,clamp(i,ivec2(0),ivec2(${WIN - 1})),0).r; }
vec3 ground(vec2 g){
  vec2 f=(g-uOrg)*.5; ivec2 i=ivec2(floor(f)); vec2 u=f-vec2(i); float a=hTex(i),b=hTex(i+ivec2(1,0)),c=hTex(i+ivec2(0,1)),d=hTex(i+ivec2(1,1));
  return u.x+u.y<=1. ? vec3(a+(b-a)*u.x+(c-a)*u.y,(b-a)*.5,(c-a)*.5) : vec3(d+(c-d)*(1.-u.x)+(b-d)*(1.-u.y),(d-c)*.5,(d-b)*.5);
}`;
const MAIN = /* glsl */ `
vec2 cam=vec2(cameraPosition.x,-cameraPosition.z); float S=uLat.x, N=uLat.y; vec2 cc=floor(cam/S);
vec2 cell=aCell+N*floor((cc-aCell)/N+.5); vec3 r1=rnd(cell,uint(uLat.z)), r2=rnd(cell,uint(uLat.z)+7u);
vec2 g=(cell+.5+(r1.xy-.5)*.96)*S; vec2 dv=g-cam; float dist=length(dv); vKind=aKind; vBlade=vec3(0.);
float edge=uRing.z*(.66+.22*r2.z), grow=1.-smoothstep(edge,edge+uRing.z*.12,dist);
bool off=dist<uRing.x||dist>=uRing.y||grow<=0.||(dist>3.&&dot(dv,uFwd)<-1.2);
float den=off?0.:texture2D(tD,(g-uOrg+.5)/${WIN * 2}.).r;
vec3 mw=meadow(g); float clump=mw.y;
if(off||den<.06||r1.z>den*1.25-.02||(uLat.w>.5&&r2.x>smoothstep(.34,.60,mw.z)*1.15)){ transformed=vec3(0.,-1e4,0.); vNormal=vec3(0.,1.,0.); }
else {
  vec3 gd=ground(g); float ht=mix(.22,.48,clamp(clump*.72+r2.y*.42-.08,0.,1.))*mix(.55,1.,smoothstep(.1,.75,den))*grow;
  if(uLat.w>.5) ht=mix(.26,.44,r2.y)*grow;
  float a=r2.x*6.28318, ca=cos(a), sa=sin(a); mat2 R=mat2(ca,sa,-sa,ca); float t=aKind.x;
  vec3 q=position; q.xz=R*q.xz; vec3 nb=normal; nb.xz=R*nb.xz;
  q.xz*=vec2(ht)*mix(1.,1.18,r1.z); q.y*=ht;
  float gust=texture2D(uNoise,g/47.-uWind*uTime*.052).r*1.5-.35+texture2D(uNoise,g/11.-uWind*uTime*.11).g*.5; float flut=sin(uTime*3.1+r1.x*6.28+g.x*.7)*.12+sin(uTime*5.3+r1.y*6.28)*.05;
  vec2 bend=normalize(uWind)*(gust*.85+flut*(.35+gust))*(.6+.4*r2.z);
  vec2 away=g-vec2(uPlayer.x,-uPlayer.z); float pd=length(away), pr=(1.-smoothstep(.22,1.05,pd))*step(abs(gd.x-uPlayer.y),1.6); bend=mix(bend,away/max(pd,.05)*1.35,pr);
  float k=t*t*ht; vec2 off2=bend*k; q.x+=off2.x; q.z-=off2.y; q.y-=(dot(bend,bend)*.42+pr*.25)*k;
  vec3 up=normalize(vec3(-gd.y,1.,gd.z)); transformed=vec3(g.x+q.x,gd.x+q.y-.025+dot(vec2(q.x,-q.z),gd.yz),-g.y+q.z);
  // normal condong ke atas agar terang rumput menyatu dengan tanah
  vec3 V=normalize(cameraPosition-transformed); nb=normalize(nb); if(dot(nb,V)<0.) nb=-nb; vec3 nn=normalize(mix(nb,up,uLat.w>.5&&aKind.y>.5?.5:.74)+vec3(bend.x,0.,-bend.y)*.10*t);
  vNormal=normalize(normalMatrix*nn); transformedNormal=vNormal;
  vec3 base,tip; meadowCol(mw,base,tip); float own=.84+.32*r2.y; tip*=own*mix(vec3(1.),vec3(1.10,1.0,.78),step(.86,r1.x)); 
  float ao=mix(.5,1.,smoothstep(.0,.55,t)); vBlade=mix(base,tip,smoothstep(.05,1.,t))*ao;
  if(aKind.y>.5){ float f=fract(r1.x*7.3+floor(mw.x*5.)*.21); vec3 pc=f<.46?vec3(.80,.78,.70):(f<.70?vec3(.78,.55,.07):(f<.88?vec3(.34,.24,.62):vec3(.72,.36,.42))); vBlade=aKind.y>1.5?(f<.46||f>.88?vec3(.72,.46,.05):vec3(.36,.20,.03)):pc*(.8+.3*r2.z); }
}`;

export class Grass {
  readonly group = new Group();
  private readonly win: Window;
  private readonly fwd = new Vector2();
  private readonly tmp = new Vector3();

  constructor(private w: WorldData, q: Quality) {
    this.win = new Window(w);
    const R = q.grassR, D = q.grassD, S = 1 / Math.sqrt(D), wide = 1.3 / Math.sqrt(D / 3), low = q.preset === 'low';
    const r0 = low ? 8 : 11, r1 = Math.min(R, low ? R : 27);
    const rings: [number, number, number][] = r1 < R ? [[0, r0, 4], [r0, r1, 2], [r1, R, 1]] : [[0, r0, low ? 3 : 4], [r0, R, 2]];
    for (const [a, b, seg] of rings) this.add(tuft(seg, 0.098 * wide * (seg === 1 ? 1.7 : seg === 2 ? 1.2 : 1), 0.62 * wide), a, b, R, S, 1, 0);
    const F = Math.min(R, 40), Sf = S * Math.sqrt(13 * 0.62);
    this.add(flower(6, 0.05), 0, F * 0.5, F, Sf, 101, 1);
    this.add(flower(4, 0.06), F * 0.5, F, F, Sf, 101, 1);
  }

  private add(g: Geo, from: number, to: number, R: number, S: number, seed: number, kind: number) {
    const n = Math.ceil((to * 2) / S) + 2, cells = new Float32Array(n * n * 2), geo = new InstancedBufferGeometry();
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { cells[k++] = i; cells[k++] = j; }
    geo.setAttribute('position', new BufferAttribute(Float32Array.from(g.p), 3));
    geo.setAttribute('normal', new BufferAttribute(Float32Array.from(g.n), 3));
    geo.setAttribute('aKind', new BufferAttribute(Float32Array.from(g.k), 2));
    geo.setAttribute('aCell', new InstancedBufferAttribute(cells, 2));
    geo.setIndex(g.f);
    geo.instanceCount = n * n;
    geo.boundingSphere = new Sphere(new Vector3(), 1e6);
    const m = new MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: DoubleSide });
    patch(m, {
      key: 'rumput', foliage: 1.5, vertexPars: PARS, vertexMain: MAIN, fragmentPars: 'varying vec3 vBlade; varying vec2 vKind;',
      map: 'diffuseColor.rgb=vBlade; float bladeT=vKind.x;',
      ambient: 'mix(.7,1.15,bladeT)',
      uniforms: { tH: { value: this.win.h }, tD: { value: this.win.d }, uOrg: { value: this.win.org }, uFwd: { value: this.fwd }, uLat: { value: new Vector4(S, n, seed, kind) }, uRing: { value: new Vector3(from, to, R) } },
    });
    const mesh = new Mesh(geo, m);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  update(cam: Vector3, dir: Vector3) {
    const x = cam.x, y = -cam.z, z = this.w.groundSafe(x, y);
    this.group.visible = cam.y - z < 40 && cam.y > z - 4 && Math.hypot(x, y) > 110;
    if (!this.group.visible) return;
    this.win.update(x, y);
    this.tmp.copy(dir).setY(0);
    // saat menunduk tajam, arah datar tidak bisa dipakai untuk membuang rumpun di belakang kamera
    if (Math.abs(dir.y) > 0.5) this.fwd.set(0, 0); else { this.tmp.normalize(); this.fwd.set(this.tmp.x, -this.tmp.z); }
  }
}

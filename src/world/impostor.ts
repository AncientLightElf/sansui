import { BufferAttribute, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, Scene, ShaderMaterial, Sphere, UnsignedByteType, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer } from 'three';
import type { Model } from '../assets/loader';
import { shared, SHADING_PARS } from './shading';
import type { Materials } from './materials';
import type { WorldData } from './data';
import type { Quality } from '../quality/quality';
import { layout, TREES } from './data';
import { fbm, mulberry } from '../core/math';

const AZ = 6, EL = [0.06, 0.62, 1.25], TYPES = TREES.filter((t) => !t.bush).length, COLS = AZ * EL.length;
const pickType = (re: RegExp) => TREES.flatMap((t, i) => (re.test(t.id) ? [i] : []));

/** Atlas 6 arah x 3 ketinggian per varian pohon (satu baris per varian), dirender sekali saat mulai. */
export class Impostors {
  readonly group = new Group();
  private readonly mat: ShaderMaterial;
  private readonly half: number[] = [];
  private readonly mid: number[] = [];
  tris = 0;

  constructor(private renderer: WebGLRenderer, models: Model[], lib: Materials, private q: Quality, sun: Color, sky: Color) {
    const cell = q.preset === 'low' ? 96 : q.preset === 'medium' ? 128 : 176;
    const [alb, nrm] = [0, 1].map((mode) => this.bake(models, lib, cell, mode));
    this.mat = new ShaderMaterial({
      uniforms: { ...shared, tA: { value: alb.texture }, tN: { value: nrm.texture }, uNear: { value: q.tree1 }, uSun: { value: sun }, uSky: { value: sky }, uHalf: { value: this.half }, uMid: { value: this.mid } },
      side: DoubleSide,
      vertexShader: /* glsl */ `
attribute vec4 iPos; attribute vec4 iVar; uniform float uHalf[${TYPES}], uMid[${TYPES}]; uniform float uNear;
varying vec2 vUv; varying vec3 vTerra; varying vec3 vTint; varying vec2 vRot; varying float vF;
void main(){
  int t=int(iVar.x+.5); float s=iPos.w, h=uHalf[t]*s; vec3 c=iPos.xyz+vec3(0.,uMid[t]*s,0.); vec3 v=cameraPosition-c; float d=length(v); v/=d;
  float near=distance(iPos.xyz,cameraPosition); vF=smoothstep(uNear-12.,uNear,near)*(1.+step(1e6,iVar.w));
  if(near<uNear-13.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float el=asin(clamp(v.y,-1.,1.)); float az=atan(-v.z,v.x)-iVar.y; float a=mod(floor(az/6.28318*6.+.5),6.); float e=el>.95?2.:(el>.33?1.:0.);
  vec3 r=normalize(cross(vec3(0.,1.,0.),v)), u=cross(v,r); vec2 q=position.xy;
  vec3 p=c+(r*q.x+u*q.y)*h; vTerra=p; vUv=(vec2(a+e*${AZ}.,float(t))+q*.496+.5)/vec2(${COLS}.,${TYPES}.);
  float tb=.84+fract(iVar.z*97.)*.3; vTint=tb*vec3(.86+iVar.z*.3,.97+iVar.z*.06,.94-iVar.z*.2); vRot=vec2(cos(iVar.y),sin(iVar.y));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `
varying vec3 vTerra; ${SHADING_PARS.replace('varying vec3 vTerra;', '')}
uniform sampler2D tA, tN; uniform vec3 uSun, uSky; varying vec2 vUv; varying vec3 vTint; varying vec2 vRot; varying float vF;
void main(){
  vec4 a=texture2D(tA,vUv); if(a.a<.42) discard;
  float dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(dn<=1.-vF) discard;
  vec3 n=texture2D(tN,vUv).xyz*2.-1.; n=vec3(n.x*vRot.x+n.z*vRot.y,n.y,-n.x*vRot.y+n.z*vRot.x); n=normalize(n);
  terraLight(); vec3 V=normalize(vTerra-cameraPosition); float ndl=max(dot(n,uSunDir)*.75+.25,0.); float tr=pow(max(dot(V,uSunDir)*.5+.5,0.),3.);
  vec3 alb=a.rgb/max(a.a,.01)*vTint; vec3 c=alb*(uSun*gSun*(ndl+tr*.35)*.318+uSky*(n.y*.35+.65)*terraAmbient());
  gl_FragColor=vec4(terraFog(c),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
  }

  private bake(models: Model[], lib: Materials, cell: number, mode: number) {
    const rt = new WebGLRenderTarget(cell * COLS, cell * TYPES, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, type: UnsignedByteType, depthBuffer: true });
    rt.texture.anisotropy = 2;
    const r = this.renderer, old = r.getRenderTarget(), cc = r.getClearColor(new Color()), ca = r.getClearAlpha(), auto = r.autoClear;
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.autoClear = false;
    models.forEach((m, t) => {
      const scene = new Scene(), box = new Vector3(), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9), mats: ShaderMaterial[] = [];
      for (const p of m.lods[0]) {
        const src = lib.get(p.mat), leaf = src.alphaTest > 0;
        const sm = new ShaderMaterial({
          side: DoubleSide,
          uniforms: { map: { value: src.map }, uCol: { value: src.color }, uMode: { value: mode }, uCut: { value: leaf ? 0.35 : -1 } },
          vertexShader: 'attribute vec4 color; varying vec2 vUv; varying vec3 vN, vC; void main(){ vUv=uv; vN=normal; vC=color.rgb; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: 'uniform sampler2D map; uniform vec3 uCol; uniform int uMode; uniform float uCut; varying vec2 vUv; varying vec3 vN, vC; void main(){ vec4 t=texture2D(map,vUv); if(t.a<uCut) discard; gl_FragColor=uMode==0?vec4(t.rgb*vC*uCol,1.):vec4(normalize(vN)*.5+.5,1.); }',
        });
        mats.push(sm);
        scene.add(new Mesh(p.geo, sm));
        p.geo.computeBoundingBox();
        lo.min(p.geo.boundingBox!.min);
        hi.max(p.geo.boundingBox!.max);
      }
      const c = box.addVectors(lo, hi).multiplyScalar(0.5).setX(0).setZ(0), h = Math.max(hi.y - c.y, Math.hypot(Math.max(-lo.x, hi.x), Math.max(-lo.z, hi.z))) * 1.02;
      this.half[t] = h;
      this.mid[t] = c.y;
      const cam = new OrthographicCamera(-h, h, h, -h, 1, h * 6);
      EL.forEach((el, e) => {
        for (let a = 0; a < AZ; a++) {
          const az = (a / AZ) * Math.PI * 2;
          cam.position.set(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el)).multiplyScalar(h * 3).add(c);
          cam.lookAt(c);
          rt.viewport = new Vector4((e * AZ + a) * cell, t * cell, cell, cell);
          rt.scissor.copy(rt.viewport);
          rt.scissorTest = true;
          r.setRenderTarget(rt);
          r.render(scene, cam);
        }
      });
      mats.forEach((x) => x.dispose());
    });
    rt.viewport.set(0, 0, rt.width, rt.height);
    rt.scissorTest = false;
    r.setRenderTarget(old);
    r.setClearColor(cc, ca);
    r.autoClear = auto;
    return rt;
  }

  private chunk(P: Float32Array, V: Float32Array, center: Vector3, radius: number) {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', new InstancedBufferAttribute(P, 4));
    g.setAttribute('iVar', new InstancedBufferAttribute(V, 4));
    g.instanceCount = P.length / 4;
    g.boundingSphere = new Sphere(center, radius);
    this.group.add(new Mesh(g, this.mat));
    this.tris += g.instanceCount * 2;
  }
  /** Pohon playable per chunk, ditambah hutan latar di luar batas. */
  build(w: WorldData) {
    const T = w.trees, n = Math.sqrt(T.chunks.length - 1);
    for (let k = 0; k < n * n; k++) {
      const a = T.chunks[k], b = T.chunks[k + 1];
      if (a === b) continue;
      const p: number[] = [], v: number[] = [];
      for (let i = a; i < b; i++) if (!TREES[T.t[i]].bush) { p.push(T.x[i], T.z[i], -T.y[i], T.s[i]); v.push(T.t[i], T.r[i], T.v[i] / 255, 0); }
      if (!p.length) continue;
      const P = Float32Array.from(p), V = Float32Array.from(v);
      const x = -700 + 200 * (k % n), y = -700 + 200 * Math.floor(k / n);
      this.chunk(P, V, new Vector3(x, 105, -y), 185);
    }
    const cone = pickType(/pine|fir/), giant = pickType(/giant/), leafy = pickType(/oak|ash/), maple = pickType(/maple/);
    const r = mulberry(91), total = this.q.preset === 'low' ? 14000 : 34000, buckets = new Map<string, number[]>(), vx = layout.vista.x, vy = layout.vista.y;
    for (let i = 0; i < total * 2 && i < 90000; i++) {
      const m = r();
      let x: number, y: number;
      if (m < 0.42) { const a = r() * 6.2832, d = 800 + 1500 * r() ** 1.4; x = Math.cos(a) * d * 1.25; y = Math.sin(a) * d * 1.25; }
      else if (m < 0.62) { const a = r() * 6.2832, d = 36 + 900 * r() ** 0.75; x = vx + Math.cos(a) * d; y = vy + Math.sin(a) * d; }
      else { const t = r(), s = (r() - 0.5) * (900 + 2600 * t); x = vx * (1 - t) + s; y = vy * (1 - t) - 300 * t; }
      if (Math.max(Math.abs(x), Math.abs(y)) < 806 || Math.hypot(x, y) > 5600) continue;
      if (fbm(x / 170, y / 170, 2) < -0.42) continue;
      const dx = x - vx, dy = y - vy, dv = Math.hypot(dx, dy);
      // koridor pandang dari titik vista dibiarkan terbuka
      if (dv < 60 || (dv < 420 && dy > 0 && Math.abs(dx - dy * 0.24) < 30 + dv * 0.42)) continue;
      const z = w.outer(x, y);
      if (z < 58 && y < -780) continue;
      const key = `${Math.floor(x / 700)},${Math.floor(y / 700)}`, l = buckets.get(key) ?? [];
      const far = Math.min(2.1, 1 + Math.max(0, dv - 500) / 2600), kind = r() < 0.34 + fbm(x / 420, y / 420, 2) * 0.5 ? cone   : r() < 0.06 ? giant : fbm(x / 210 + 9, y / 210, 2) > 0.34 ? maple : leafy, t = kind[Math.floor(r() * kind.length)];
      l.push(x, z - 0.6, -y, (0.8 + r() * 0.6) * far, t, r() * 6.28, r(), 0);
      buckets.set(key, l);
    }
    buckets.forEach((l, key) => {
      const c = l.length / 8, P = new Float32Array(c * 4), V = new Float32Array(c * 4), [i, j] = key.split(',').map(Number);
      let s = 0;
      for (let k = 0; k < c; k++) { P.set(l.slice(k * 8, k * 8 + 4), k * 4); V.set(l.slice(k * 8 + 4, k * 8 + 8), k * 4); s += l[k * 8 + 1]; }
      this.chunk(P, V, new Vector3((i + 0.5) * 700, s / c, -(j + 0.5) * 700), 620);
    });
  }
}

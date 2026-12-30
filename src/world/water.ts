import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, NormalBlending, ShaderMaterial, InstancedBufferGeometry, InstancedBufferAttribute, Sphere, Vector3 } from 'three';
import type { Assets } from '../assets/loader';
import type { Materials } from './materials';
import { layout, type WorldData } from './data';
import { patch, shared, SHADING_PARS } from './shading';
import { mulberry } from '../core/math';

/** Sungai, air terjun, uap kolam, dan lanjutan sungai di luar batas. */
export class Water {
  readonly group = new Group();

  async init(assets: Assets, lib: Materials, w: WorldData, light: Color) {
    const [nrm, fx, river, falls] = await Promise.all([lib.texture('water_n'), lib.texture('water_fx'), assets.get('sungai'), assets.get('air-terjun')]);
    const u = { tWN: { value: nrm }, tFx: { value: fx } };
    const mat = new MeshStandardMaterial({ roughness: 0.08, metalness: 0, transparent: true, envMapIntensity: 1.5 });
    patch(mat, {
      key: 'water', uniforms: u,
      vertexPars: 'attribute vec3 color; varying vec3 vW; varying vec2 vWUv;', vertexMain: 'vW=color; vWUv=uv;',
      fragmentPars: 'uniform sampler2D tWN, tFx; varying vec3 vW; varying vec2 vWUv;',
      map: `float sp=vW.y; float t0=fract(uTime*.11), t1=fract(uTime*.11+.5); float bl=abs(t0*2.-1.); vec2 fl=vec2(0.,-1.)*(1.2+sp*5.);
 vec2 q=vWUv*vec2(1.,2.); vec4 nA=texture2D(tWN,q+fl*t0*.5), nB=texture2D(tWN,q+vec2(.37,.21)+fl*t1*.5); vec3 wn=mix(nA,nB,bl).xyz*2.-1.;
 vec2 qs=vTerra.xz/2.3; wn.xy+=(texture2D(tWN,qs+uTime*vec2(.03,.05)).xy*2.-1.)*.5;
 float fa=mix(texture2D(tFx,q*1.7+fl*t0*.9).r,texture2D(tFx,q*1.7+.3+fl*t1*.9).r,bl); float edge=1.-vW.x;
 float foam=smoothstep(.55,.95,fa*(vW.z*1.25+edge*.55+.12)+vW.z*.30); float dep=smoothstep(0.,.75,vW.x);
 diffuseColor.rgb=mix(vec3(.075,.17,.13),vec3(.008,.055,.055),dep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.84),foam); diffuseColor.a=mix(mix(.30,.90,dep)*smoothstep(0.,.10,vW.x),1.,foam*.85*smoothstep(0.,.08,vW.x));`,
      rough: 'float roughnessFactor=mix(.07,.7,foam);',
      normal: 'vec3 wnn=normalize(vec3(wn.x*(.16+sp*.4),1.,wn.y*(.16+sp*.4))); normal=normalize((viewMatrix*vec4(wnn,0.)).xyz);',
    });
    for (const p of river.lods[0]) { const m = new Mesh(p.geo, mat); m.applyMatrix4(p.matrix); m.renderOrder = 2; m.receiveShadow = true; this.group.add(m); }
    const outer = new Mesh(this.outer(w), mat);
    outer.renderOrder = 2;
    this.group.add(outer);

    const fallMat = new ShaderMaterial({
      uniforms: { ...shared, ...u, uSun: { value: light } }, transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending,
      vertexShader: 'attribute vec3 color; varying vec2 vUv; varying vec3 vC, vTerra; void main(){ vUv=uv; vC=color; vec4 p=modelMatrix*vec4(position,1.); vTerra=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `${SHADING_PARS} uniform sampler2D tWN, tFx; uniform vec3 uSun; varying vec2 vUv; varying vec3 vC;
void main(){ float t=uTime; vec2 q=vUv*vec2(2.2,1.); q.y+=t*.55; float a=texture2D(tFx,q*vec2(1.,.55)).g, b=texture2D(tFx,q*vec2(2.3,.8)+vec2(.3,t*.32)).g, c=texture2D(tFx,q*vec2(.7,.4)+vec2(0.,t*.2)).r;
 float s=a*.55+b*.45, strand=texture2D(tFx,vec2(vUv.x*5.5,vUv.y*.16+t*.10)).g, gap=texture2D(tFx,vec2(vUv.x*1.3+.2,vUv.y*.07+t*.03)).r;
 float d=smoothstep(.30,.72,s*.75+strand*.35+vC.g*.10); float al=clamp(d*.95+c*.22-smoothstep(.55,.85,gap)*.45*(1.-vC.g*.4),0.,1.)*smoothstep(0.,.35,vC.r)*smoothstep(0.,.03,vC.g)*(1.-smoothstep(.93,1.,vC.g)*.7);
 vec3 col=mix(vec3(.07,.22,.24),vec3(.88,.95,.97),smoothstep(.38,.86,s*.7+strand*.4)); col*=mix(.72,1.05,strand);
 gl_FragColor=vec4(terraFog(col*uSun*.30),al*vC.b*1.35);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    });
    for (const p of falls.lods[0]) { const m = new Mesh(p.geo, fallMat); m.applyMatrix4(p.matrix); m.renderOrder = 3; this.group.add(m); }
    this.group.add(this.mist(u, light));
  }

  private outer(w: WorldData) {
    const N = w.outerRiverNodes, P: number[] = [], C: number[] = [], U: number[] = [], F: number[] = [];
    let s = 0;
    const seg: number[][] = [];
    for (let i = 0; i < N.length - 1; i++) for (let k = 0; k < 12; k++) seg.push(N[i].map((v, a) => v + (N[i + 1][a] - v) * (k / 12)));
    seg.forEach((p, i) => {
      const q = seg[Math.min(i + 1, seg.length - 1)], o = seg[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1;
      s += Math.hypot(p[0] - o[0], p[1] - o[1]);
      for (let k = 0; k < 5; k++) {
        const u = k / 2 - 1, x = p[0] - (dy / l) * u * p[3] * 1.15, y = p[1] + (dx / l) * u * p[3] * 1.15;
        P.push(x, p[2], -y); C.push(1 - Math.abs(u) ** 2.2, 0.12, 0.05); U.push((u * p[3]) / 8, s / 16);
        if (i && k) { const a = (i - 1) * 5 + k - 1, b = i * 5 + k - 1; F.push(a, a + 1, b, a + 1, b + 1, b); }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('color', new Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new Float32BufferAttribute(U, 2));
    // urutan segitiga dibuat menghadap ke atas
    for (let i = 0; i < F.length; i += 3) [F[i + 1], F[i + 2]] = [F[i + 2], F[i + 1]];
    g.setIndex(F);
    return g;
  }

  private mist(u: Record<string, { value: unknown }>, light: Color) {
    const r = mulberry(4), n = 74, A = new Float32Array(n * 4), [lx, ly] = layout.river.lip;
    for (let i = 0; i < n; i++) { const a = (r() - 0.5) * 30, d = 3 + r() * 15; A.set([lx - 0.535 * d + 0.845 * a, 100 + r() * 3, -(ly - 0.845 * d - 0.535 * a), r()], i * 4); }
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('i', new InstancedBufferAttribute(A, 4));
    g.instanceCount = n;
    g.boundingSphere = new Sphere(new Vector3(lx, 110, -ly), 45);
    const m = new Mesh(g, new ShaderMaterial({
      uniforms: { ...shared, ...u, uSun: { value: light } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: 'attribute vec4 i; uniform float uTime; varying vec2 vUv; varying float vA; varying vec3 vTerra; void main(){ float t=fract(uTime*.13+i.w); vec3 c=i.xyz+vec3(sin(i.w*40.)*3.*t,t*13.,cos(i.w*31.)*3.*t); float s=3.+t*8.; vec4 p=viewMatrix*vec4(c,1.); p.xy+=position.xy*s; vUv=position.xy*.5+.5; vA=sin(t*3.14159); vTerra=c; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D tFx; uniform vec3 uSun; varying vec2 vUv; varying float vA; void main(){ float r=length(vUv-.5)*2.; float n=texture2D(tFx,vUv*.4+vA*.1).b; gl_FragColor=vec4(uSun*.045*vec3(.85,.95,1.),smoothstep(1.,.1,r)*vA*n*.8);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    m.renderOrder = 4;
    return m;
  }
}

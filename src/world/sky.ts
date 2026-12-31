import { BackSide, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Sphere, Texture, Vector3, type WebGLRenderer } from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import type { Materials } from './materials';
import type { Quality } from '../quality/quality';
import { shared } from './shading';
import { mulberry } from '../core/math';

export const SUN_AZ = (222 * Math.PI) / 180, SUN_EL = (31 * Math.PI) / 180;
/** Elevasi matahari pada foto langit; tekstur diregangkan supaya cakramnya jatuh di SUN_EL. */
const SKY_EL = 47;
export const sunDir = new Vector3(Math.cos(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.sin(SUN_AZ) * Math.cos(SUN_EL));

export class Sky {
  readonly group = new Group();
  readonly sun = new SunLight(new Color(1.0, 0.81, 0.57), 6.8);
  readonly sunColor = new Color();
  readonly ambientColor = new Color(0.58, 0.76, 1.0);
  private dome!: Mesh;
  private clouds: Mesh | null = null;
  private frame = 0;

  constructor(private q: Quality) {
    this.sunColor.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    shared.uSunDir.value.copy(sunDir);
    this.sun.position.copy(sunDir);
    this.sun.castShadow = true;
    // dua cascade bawaan three; shadowRadius = jarak pandang bayangan terjauh
    const s = this.sun.shadow;
    s.mapSize.set(q.shadowSize, q.shadowSize);
    s.camera.near = 1;
    s.camera.far = q.shadowRadius;
    s.bias = -0.0006;
    s.normalBias = 0.09;
    s.radius = 1.6;
    s.autoUpdate = q.shadowEvery < 2;
    this.group.add(this.sun);
  }

  async init(lib: Materials, renderer: WebGLRenderer, scene: Scene) {
    const tex = await lib.texture('sky', true, 2048);
    const mat = new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: true,
      uniforms: { t: { value: tex }, uSun: { value: sunDir }, uAz: { value: SUN_AZ }, uFogCol: shared.uFogCol, uFogSun: shared.uFogSun, uGround: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D t; uniform vec3 uSun, uFogCol, uFogSun; uniform float uAz, uGround; varying vec3 vD;
void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,-1.,1.))*57.29578; float az=atan(-d.z,d.x); float s0=asin(uSun.y)*57.29578; el=el<s0?(el>0.?el*${SKY_EL}./s0:el):${SKY_EL}.+(el-s0)*(90.-${SKY_EL}.)/(90.-s0); vec2 uv=vec2(fract(.5-(az-uAz)/6.2831853),clamp((el+8.4)/98.4,.004,.996));
 vec3 c=textureGrad(t,uv,vec2(.0006),vec2(.0006)).rgb; c=pow(c,vec3(.86))*1.35*vec3(1.02,1.,.96); c+=vec3(.035,.115,.20)*(1.-smoothstep(.1,.75,dot(c,vec3(.3,.6,.1)))); float m=max(dot(d,uSun),0.); vec3 hz=mix(uFogCol,uFogSun,pow(m,6.)*.62); c=mix(c,hz,smoothstep(26.,-1.,el)*.94);
 c+=vec3(1.,.76,.45)*(pow(m,900.)*9.+pow(m,40.)*.34+pow(m,6.)*.16); if(uGround>.5) c=mix(c,vec3(.055,.080,.034),smoothstep(.02,-.12,d.y));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    });
    this.dome = new Mesh(new SphereGeometry(100, 48, 24), mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    const env = new Scene(), pm = new PMREMGenerator(renderer);
    mat.uniforms.uGround.value = 1;
    env.add(this.dome);
    scene.environment = pm.fromScene(env, 0.02, 1, 400).texture;
    scene.environmentIntensity = 1.35;
    mat.uniforms.uGround.value = 0;
    pm.dispose();
    this.group.add(this.dome);
    this.clouds = this.makeClouds(await lib.texture('cloud', true, 1024));
    this.group.add(this.clouds);
  }

  private makeClouds(t: Texture) {
    const r = mulberry(12), n = this.q.clouds * 2, A = new Float32Array(n * 4), B = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = i < n * 0.55 ? 330 + r() * 700 : 1200 + r() * 2600; A.set([Math.cos(a) * d, 560 + r() * 560 + d * 0.06, Math.sin(a) * d, 90 + r() * 150 + d * 0.09], i * 4); B.set([r() < 0.5 ? 0 : 0.5, r()], i * 2); }
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('i', new InstancedBufferAttribute(A, 4));
    g.setAttribute('k', new InstancedBufferAttribute(B, 2));
    g.instanceCount = n;
    g.boundingSphere = new Sphere(new Vector3(0, 800, 0), 5200);
    const m = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...shared, t: { value: t } },
      vertexShader: 'attribute vec4 i; attribute vec2 k; uniform float uTime; varying vec2 vUv; varying float vA; varying vec3 vP; void main(){ float a=uTime*.0016*(.5+k.y); mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 c=i.xyz; c.xz=R*c.xz; vec4 p=viewMatrix*vec4(c,1.); vA=smoothstep(i.w*.7,i.w*1.8,-p.z)*.72; p.xy+=position.xy*vec2(1.,.5)*i.w; vUv=vec2((position.x*.5+.5)*.5+k.x,position.y*.5+.5); vP=c; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D t; uniform vec3 uSunDir, uFogCol, uFogSun; uniform float uCamIn, uCamUnder; varying vec2 vUv; varying float vA; varying vec3 vP; void main(){ vec4 c=texture2D(t,vUv); vec3 d=normalize(vP-cameraPosition); float m=pow(max(dot(d,uSunDir),0.),6.); vec3 col=mix(vec3(.82,.88,.93),uFogSun*1.2,m*.7)*(.62+.5*c.rgb); float D=distance(vP,cameraPosition); col=mix(col,mix(uFogCol,uFogSun,m*.62),1.-exp(-D*.00028)); gl_FragColor=vec4(col,c.a*vA*(1.-uCamIn)*(1.-uCamUnder));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    m.renderOrder = 6;
    return m;
  }

  update(cam: Vector3, far: number) {
    this.dome.position.copy(cam);
    this.dome.scale.setScalar(far * 0.0095);
    if (++this.frame % this.q.shadowEvery === 0) this.sun.shadow.needsUpdate = true;
  }
}

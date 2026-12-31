import { AdditiveBlending, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Sphere, Vector3, type Color } from 'three';
import { mulberry } from '../core/math';
import { hollowRadius, layout, type WorldData } from './data';
import { shared } from './shading';
import { sunDir, SUN_AZ } from './sky';

/** Berkas cahaya: bidang aditif sejajar matahari di sepanjang jalur dan pada pintu dahan yang menghadap matahari. */
export function makeShafts(w: WorldData, count: number, sun: Color): Mesh {
  const r = mulberry(17), A: number[] = [], B: number[] = [], paths = w.json.paths;
  for (let i = 0; i < count; i++) {
    const p = paths[Math.floor(r() * r() * paths.length)], q = p.pts[Math.floor(r() * p.pts.length)], x = q[0] + (r() - 0.5) * 44, y = q[1] + (r() - 0.5) * 44;
    if (Math.hypot(x, y) < 145) continue;
    A.push(x, w.groundSafe(x, y) - 1, -y, 1.1 + r() * 3.2);
    B.push(24 + r() * 16, 0.5 + r() * 0.5);
  }
  for (const l of w.json.levels) for (const d of l.doors) {
    const c = Math.cos(d - SUN_AZ);
    if (c < 0.35) continue;
    const L = Math.min(26, hollowRadius(l.z) * 0.5), R = l.rout - L * Math.cos(Math.asin(sunDir.y));
    for (let k = -1; k <= 1; k++) { A.push(Math.cos(d) * R - Math.sin(d) * k * 1.6, l.z, -(Math.sin(d) * R + Math.cos(d) * k * 1.6), 1.6); B.push(L + 8, 1.6 * c); }
  }
  for (const e of layout.trunk.entrances) { const a = (e.angle * Math.PI) / 180, c = Math.cos(a - SUN_AZ); if (c > 0.3) for (let k = -2; k <= 2; k++) { A.push(Math.cos(a) * 92 - Math.sin(a) * k * 3, 100, -(Math.sin(a) * 92 + Math.cos(a) * k * 3), 2.6); B.push(40, 1.3); } }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('a', new InstancedBufferAttribute(Float32Array.from(A), 4));
  g.setAttribute('b', new InstancedBufferAttribute(Float32Array.from(B), 2));
  g.instanceCount = A.length / 4;
  g.boundingSphere = new Sphere(new Vector3(), 3000);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...shared, uSun: { value: sun } },
    vertexShader: `attribute vec4 a; attribute vec2 b; uniform vec3 uSunDir; varying vec2 vUv; varying float vA, vS;
void main(){ vec3 c=a.xyz; vec3 v=cameraPosition-c; float d=length(v); vec3 s=normalize(cross(uSunDir,v)); vec3 p=c+uSunDir*position.y*b.x+s*position.x*a.w; vUv=vec2(position.x,position.y); vS=a.x;
 vA=b.y*smoothstep(5.,16.,d)*(1.-smoothstep(70.,150.,d)); if(vA<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uSun; uniform float uTime, uCamUnder; uniform sampler2D uNoise; varying vec2 vUv; varying float vA, vS;
void main(){ float e=1.-abs(vUv.x); e*=e; float n=texture2D(uNoise,vec2(vUv.x*.11+vS*.37,uTime*.006+vS)).r; float n2=texture2D(uNoise,vec2(vUv.x*.03+vS,vUv.y*.35-uTime*.012)).g; float l=smoothstep(0.,.18,vUv.y)*smoothstep(1.,.45,vUv.y);
 gl_FragColor=vec4(uSun*vec3(1.,.93,.74),e*l*vA*(.4+n)*(.5+n2)*.013*(1.-uCamUnder));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  }));
  m.renderOrder = 7;
  return m;
}

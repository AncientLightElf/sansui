import { Color, Material, ShaderChunk, Texture, Vector2, Vector3, type IUniform } from 'three';
import { layout } from './data';

const P = layout.trunk, D = layout.darkElf;
/** Uniform bersama semua material dunia; diperbarui sekali per frame. */
export const shared = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(-0.6, 0.72, 0.35).normalize() },
  uFogCol: { value: new Color(0.44, 0.57, 0.71) },
  uFogSun: { value: new Color(0.92, 0.73, 0.48) },
  uFog: { value: new Vector3(0.00008, 0.0011, 44) }, // densitas atmosfer, densitas kabut lembah, tinggi skala
  uCamIn: { value: 0 },
  uCamUnder: { value: 0 },
  uNoise: { value: null as Texture | null },
  uWind: { value: new Vector2(1, 0.35) },
  uPlayer: { value: new Vector3() },
};

const rin = P.profile.filter((p) => p[0] >= 100 && p[0] <= 1200).map(([z, r]) => {
  const w = P.wall; let t = w[w.length - 1][1];
  for (let i = 1; i < w.length; i++) if (z <= w[i][0]) { t = w[i - 1][1] + ((w[i][1] - w[i - 1][1]) * Math.max(0, z - w[i - 1][0])) / (w[i][0] - w[i - 1][0]); break; }
  return [z, r - t];
});
const f = (n: number) => n.toFixed(3);
const rinGlsl = rin.slice(1).reduce((s, [z, r], i) => `${s} if(y<${f(z)}) return mix(${f(rin[i][1])},${f(r)},clamp((y-${f(rin[i][0])})/${f(z - rin[i][0])},0.,1.));`, '');

/** Ruang dalam batang dan ruang bawah akar dihitung analitik, sehingga matahari tidak menembus dinding tanpa shadow map raksasa. */
export const SHADING_PARS = /* glsl */ `
uniform float uTime; uniform vec3 uSunDir, uFogCol, uFogSun, uFog; uniform float uCamIn, uCamUnder; uniform sampler2D uNoise; uniform vec2 uWind;
varying vec3 vTerra;
float hollowR(float y){${rinGlsl} return 30.;}
float insideTrunk(vec3 p){ return (p.y>99.&&p.y<${f(P.hollowTop + 20)}) ? 1.-smoothstep(hollowR(p.y)-2.,hollowR(p.y)+11.,length(p.xz)) : 0.; }
float underRoot(vec3 p){
  vec2 m=vec2(p.x,-p.z), s=vec2(${f(D.shaft[0])},${f(D.shaft[1])}), h=vec2(${f(D.hall[0])},${f(D.hall[1])}), d=h-s;
  float ds=length(m-s); float a=(1.-smoothstep(9.4,11.4,ds))*(1.-smoothstep(97.,109.,p.y)*.45*step(p.y,111.)-step(111.,p.y));
  float t=clamp(dot(m-s,d)/dot(d,d),0.,1.); return max(a, (1.-step(52.,length(m-s-d*t)))*step(p.y,57.));
}
float canopyLight(vec3 p){
  float under=(1.-smoothstep(560.,760.,length(p.xz)))*(1.-smoothstep(820.,1080.,p.y));
  vec2 q=p.xz-uSunDir.xz/uSunDir.y*(p.y-100.)+uWind*uTime*.35;
  float n=texture2D(uNoise,q/310.).r*.62+texture2D(uNoise,q/71.).g*.38;
  return mix(1.,mix(.42,1.,smoothstep(.38,.54,n)),under);
}
float gSun, gIn, gUnder;
void terraLight(){ gIn=insideTrunk(vTerra); gUnder=underRoot(vTerra); gSun=(1.-gIn)*(1.-gUnder)*canopyLight(vTerra); }
vec3 terraAmbient(){ float up=smoothstep(100.,150.,vTerra.y);
  return mix(mix(vec3(1.10,1.10,1.13),vec3(1.9,1.5,1.05)*(1.-.25*smoothstep(0.,1.,length(vTerra.xz)/110.)),gIn),vec3(1.25,1.0,1.75),gUnder); }
vec3 terraFog(vec3 c){
  vec3 v=vTerra-cameraPosition; float d=length(v); vec3 r=v/max(d,1e-3);
  float k=1./uFog.z, dy=v.y*k, a=exp(-(max(cameraPosition.y,20.)-60.)*k);
  float od=uFog.x*d+uFog.y*a*(abs(dy)>.002?(1.-exp(-dy))/dy:1.)*d;
  od*=mix(1.,.16,max(uCamIn,gIn*.6)); float fa=1.-exp(-od); 
  float s=pow(max(dot(r,uSunDir),0.),6.);
  vec3 fc=mix(uFogCol,uFogSun,s*.5); fc=mix(fc,vec3(.34,.24,.14),uCamIn*.86);
  if(uCamUnder>.01){ fa=mix(fa,1.-exp(-d*.0075),uCamUnder); fc=mix(fc,vec3(.050,.036,.085),uCamUnder); }
  return mix(c,fc,fa);
}`;

/** Variasi padang bersama tanah dan rumput: x kering, y tinggi rumpun, z gerombol bunga. */
export const MEADOW = /* glsl */ `
vec3 meadow(vec2 g){ float a=texture2D(uNoise,g/211.).r, b=texture2D(uNoise,g/67.+.37).g, c=texture2D(uNoise,g/14.).b, d=texture2D(uNoise,g/37.+.71).g;
  return vec3(smoothstep(.43,.62,a*.6+b*.4),smoothstep(.36,.64,c*.55+b*.2+d*.25),d); }
void meadowCol(vec3 m,out vec3 base,out vec3 tip){
  tip=mix(vec3(.138,.196,.036),vec3(.275,.275,.088),m.x*.85); tip*=mix(.94,.78,m.y); base=mix(vec3(.046,.074,.017),vec3(.100,.094,.032),m.x*.8); }
`;

export interface PatchOpts {
  moss?: number; foliage?: number; wind?: 'tree' | 'leaf' | 'plant' | 'hang'; fade?: boolean; cover?: boolean; macro?: number;
  vertexPars?: string; vertexMain?: string; fragmentPars?: string; map?: string; normal?: string; rough?: string; ambient?: string; emissive?: string; end?: string;
  uniforms?: Record<string, IUniform>; key?: string;
}

const WIND: Record<string, string> = {
  // batang nyaris diam, cabang mengayun menurut jaraknya dari batang, ujung daun paling lincah
  tree: `vec3 org=vec3(0.);
#ifdef USE_INSTANCING
 org=instanceMatrix[3].xyz;
#endif
 float ph=dot(org.xz,vec2(.13,.17)), rd=length(position.xz), gust=.35+1.3*smoothstep(.36,.66,texture2D(uNoise,org.xz/160.-uWind*uTime*.021).r);
 transformed.xz+=uWind*position.y*position.y*.00042*gust*(1.+.5*sin(uTime*.8+ph));
 transformed.y+=sin(uTime*1.25+ph+position.x*.35+position.z*.27)*rd*.010*gust;
#ifdef TERRA_LEAF
 float lt=fract(uv.y*2.); lt*=lt; vec3 fq=position*vec3(1.9,1.3,1.7)+ph;
 transformed+=(vec3(sin(uTime*2.3+fq.x+fq.y),sin(uTime*2.9+fq.z+fq.x)*.7,sin(uTime*2.6+fq.y+fq.z))*.085+vec3(uWind.x,-.25,uWind.y)*.11*(.5+.5*sin(uTime*1.7+fq.x)))*lt*gust;
#endif`,
  leaf: `vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp; vec3 org=instanceMatrix[3].xyz;
#else
 vec3 org=vec3(0.);
#endif
 float ph=dot(org.xz,vec2(.13,.17)); float w=smoothstep(1.5,16.,position.y); float g=.6+.4*sin(uTime*.37+ph*.3);
 transformed.xz+=uWind*w*g*(.16*sin(uTime*.9+ph)+.05*sin(uTime*2.3+position.y*.4+ph)); 
#ifdef TERRA_LEAF
 transformed+=vec3(sin(uTime*2.7+position.x*3.1+ph),sin(uTime*3.3+position.z*2.7),sin(uTime*2.9+position.y*3.7))*.035*g;
#endif`,
  plant: `vec3 org=vec3(0.);
#ifdef USE_INSTANCING
 org=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;
#endif
 float ph=dot(org.xz,vec2(.31,.27)); float w=max(position.y,0.); w*=w;
 transformed.xz+=uWind*w*(.10*sin(uTime*1.5+ph)+.05*sin(uTime*3.7+ph*2.3));
 vec2 away=org.xz-uPlayer.xz; float dp=length(away); if(abs(org.y-uPlayer.y)<2.&&dp<1.1) transformed.xz+=away/max(dp,.05)*(1.1-dp)*w*.9;`,
  hang: `float ph=0.;
#ifdef USE_INSTANCING
 ph=dot(instanceMatrix[3].xz,vec2(.2,.3));
#endif
 float w=-min(position.y,0.); transformed.x+=w*.035*sin(uTime*1.1+ph+position.z);`,
};

export function patch<T extends Material>(m: T, o: PatchOpts = {}): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, o.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTerra; uniform float uTime; uniform vec2 uWind; uniform vec3 uPlayer;\n${o.fade ? 'uniform vec4 uRange; varying float vFade;' : ''}${o.cover ? 'uniform float uCoverR;' : ''}${o.wind === 'tree' ? ' uniform sampler2D uNoise;' : ''}\n${o.vertexPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.wind ? WIND[o.wind] : ''}\n${o.vertexMain ?? ''}${o.cover ? `
#ifdef USE_INSTANCING
 float cd=distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz,cameraPosition.xz); transformed*=1.-smoothstep(uCoverR*.72,uCoverR,cd);
#endif` : ''}`)
      .replace('#include <fog_vertex>', `vTerra=transpose(mat3(viewMatrix))*mvPosition.xyz+cameraPosition;${o.fade ? `
#ifdef USE_INSTANCING
 float fd=distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz,cameraPosition); vFade=min(smoothstep(uRange.x,uRange.y,fd),1.-smoothstep(uRange.z,uRange.w,fd));
#else
 vFade=1.;
#endif` : ''}`);
    let fr = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHADING_PARS}\n${o.fade ? 'varying float vFade;' : ''}\n${o.moss ? 'uniform sampler2D tMoss, tMossN;' : ''}\n${o.fragmentPars ?? ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n terraLight();${o.fade ? ' if(vFade<.999){ float dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(uRange_up()?dn>vFade:dn<=1.-vFade) discard; }' : ''}`)
      .replace('#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color*=gSun;'))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n { vec3 ta=terraAmbient()${o.ambient ? `*(${o.ambient})` : ''}; reflectedLight.indirectDiffuse*=ta; reflectedLight.indirectSpecular*=ta*ta; }${o.foliage ? `
 reflectedLight.indirectSpecular*=.22; reflectedLight.directSpecular*=.45;
 #if NUM_SUN_LIGHTS > 0
 { vec3 sl=normalize(sunLights[0].direction); float tr=pow(clamp(dot(normalize(vViewPosition),-sl)*.5+.5,0.,1.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.45)*sunLights[0].color*gSun*(tr*.42+.05)*${f(o.foliage)}*RECIPROCAL_PI; }
 #endif` : ''}`)
      .replace('#include <fog_fragment>', `${o.end ?? ''}\n gl_FragColor.rgb=terraFog(gl_FragColor.rgb);`);
    if (o.fade) fr = fr.replace('varying float vFade;', 'varying float vFade; uniform vec4 uRange; bool uRange_up(){return uRange.x>0.;}');
    if (o.foliage) fr = fr.replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'));
    // daun yang menempel di kamera orang ketiga memudar
    if (o.foliage && o.wind === 'tree') fr = fr.replace('#include <alphatest_fragment>', ` { float nd=smoothstep(.7,2.6,length(vViewPosition)); if(nd<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>nd) discard; }
#include <alphatest_fragment>`);
    // alpha dinaikkan menurut mip agar tajuk jauh tidak menipis
    if (o.foliage) fr = fr.replace('#include <alphatest_fragment>', `#ifdef USE_MAP
 { vec2 ts=vec2(textureSize(map,0)), dx=dFdx(vMapUv)*ts, dy=dFdy(vMapUv)*ts; diffuseColor.a*=1.+.24*max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); }
#endif
#include <alphatest_fragment>`);
    if (o.map) fr = fr.replace('#include <map_fragment>', o.map);
    if (o.macro) fr = fr.replace('#include <map_fragment>', `#include <map_fragment>\n { float mn=texture2D(uNoise,vTerra.xz/${f(o.macro)}+vTerra.y/${f(o.macro * 1.7)}).r+texture2D(uNoise,vTerra.zy/${f(o.macro * 0.31)}).g; diffuseColor.rgb*=.62+.38*mn; }`);
    if (o.moss) {
      fr = fr.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 float mossN=texture2D(uNoise,vTerra.xz/23.+vTerra.y/41.).r*.6+texture2D(uNoise,(vTerra.xz+vTerra.y)/3.7).b*.55; vec3 wN=normalize(transpose(mat3(viewMatrix))*normal);
 float mossW=smoothstep(.36,.80,wN.y*.72+mossN*.62-.12)*${f(o.moss)}*(1.-gIn*.85)*(1.-gUnder*.9)*(1.-smoothstep(420.,900.,vTerra.y)*.6);
 vec3 mossC=texture2D(tMoss,vTerra.xz/2.1+vTerra.y*.21).rgb*(.72+.55*texture2D(tMoss,vTerra.xz/13.).g*2.2);
 diffuseColor.rgb=mix(diffuseColor.rgb,mossC*(.55+.45*vMossAO),mossW); normal=normalize(mix(normal,normalize(transpose(mat3(viewMatrix))[0]*0.+(viewMatrix*vec4(normalize(wN+vec3((texture2D(tMossN,vTerra.xz/2.1+vTerra.y*.21).rg*2.-1.)*.55,0.).xzy),0.)).xyz),mossW*.85)); roughnessFactor=mix(roughnessFactor,.96,mossW);`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n float vMossAO=1.;\n#ifdef USE_COLOR\n vMossAO=clamp(vColor.g,0.,1.);\n#endif');
    }
    if (o.normal) fr = fr.replace('#include <normal_fragment_maps>', o.normal);
    if (o.rough) fr = fr.replace('#include <roughnessmap_fragment>', o.rough);
    if (o.emissive) fr = fr.replace('#include <emissivemap_fragment>', o.emissive);
    s.fragmentShader = fr;
  };
  const key = JSON.stringify({ ...o, uniforms: Object.keys(o.uniforms ?? {}) });
  m.customProgramCacheKey = () => key;
  return m;
}

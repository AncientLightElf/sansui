import { ACESFilmicToneMapping, Color, HalfFloatType, NoToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, WebGLRenderer, type Scene } from 'three';
import { BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Quality } from '../quality/quality';

export class View {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(58, 1, 0.12, 9000);
  private composer: EffectComposer | null = null;
  scale = 1;
  drawCalls = 0;
  triangles = 0;

  constructor(canvas: HTMLCanvasElement, private q: Quality) {
    this.renderer = new WebGLRenderer({ canvas, antialias: q.preset === 'low', powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.resize();
  }
  attach(scene: Scene) {
    const { q, renderer: r, camera } = this, post = q.ao || q.bloom || q.smaa;
    r.toneMappingExposure = 1.12;
    if (!post) { r.toneMapping = ACESFilmicToneMapping; this.scene = scene; return; }
    r.toneMapping = NoToneMapping;
    const c = new EffectComposer(r, { frameBufferType: HalfFloatType, multisampling: Math.min(q.msaa, r.capabilities.maxSamples) });
    c.addPass(new RenderPass(scene, camera));
    if (q.ao) {
      const ao = new N8AOPostPass(scene, camera, 1, 1);
      Object.assign(ao.configuration, { aoRadius: 1.8, distanceFalloff: 0.6, intensity: 2.2, halfRes: true, colorMultiply: true, color: new Color(0.3, 0.34, 0.42), gammaCorrection: false, transparencyAware: false });
      ao.setQualityMode('Medium');
      c.addPass(ao);
    }
    const fx = [];
    if (q.bloom) fx.push(new BloomEffect({ intensity: 0.75, luminanceThreshold: 1.05, luminanceSmoothing: 0.5, mipmapBlur: true, radius: 0.72 }));
    fx.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new HueSaturationEffect({ saturation: 0.06 }), new BrightnessContrastEffect({ contrast: 0.05, brightness: 0.0 }), new VignetteEffect({ offset: 0.28, darkness: 0.42 }));
    c.addPass(new EffectPass(camera, ...fx));
    if (q.smaa) c.addPass(new EffectPass(camera, new SMAAEffect()));
    this.composer = c;
    this.resize();
  }
  private scene!: Scene;

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.lens();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.q.pixelRatio) * this.scale);
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
  }
  /** FOV permainan; layar judul memakai lensanya sendiri. */
  lens() {
    // Layar potret mempersempit pandangan mendatar, jadi FOV vertikal dibuka.
    this.camera.fov = innerWidth < innerHeight ? 72 : 56;
    this.camera.updateProjectionMatrix();
  }
  setScale(s: number) { if (Math.abs(s - this.scale) > 0.01) { this.scale = s; this.resize(); } }

  render(dt: number) {
    this.renderer.info.reset();
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.drawCalls = this.renderer.info.render.calls;
    this.triangles = this.renderer.info.render.triangles;
  }
}

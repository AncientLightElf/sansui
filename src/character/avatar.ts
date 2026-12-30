import { AnimationMixer, Box3, CanvasTexture, CapsuleGeometry, ConeGeometry, Group, LoopOnce, LoopRepeat, Mesh, MeshStandardMaterial, Object3D, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type AnimationAction, type AnimationClip } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import table from '../data/character.json';
import { assetUrl, fetchRetry } from '../config/target';
import { fileStore, saveSettings, settings } from '../core/store';
import { patch } from '../world/shading';

export type Motion = 'idle' | 'walk' | 'run' | 'jump';
const MOTIONS: Motion[] = ['idle', 'walk', 'run', 'jump'];
const GUESS: Record<Motion, RegExp> = { idle: /idle|diam|stand|breath/i, walk: /walk|jalan/i, run: /run|lari|sprint|jog/i, jump: /jump|lompat|fall/i };
interface Config { height: number; yawOffsetDeg: number; footOffset: number; pivot: number[] | null; clips: Record<Motion, string | null>; walkClipSpeed: number; runClipSpeed: number }
export interface RosterEntry extends Partial<Config> { id: string; name: string; file: string; credit: string }
export const ROSTER: RosterEntry[] = table.roster;
export const CAPSULE_ID = 'kapsul', OWN_ID = 'milikku';
export interface AvatarInfo { id: string; placeholder: boolean; name: string; clips: string[]; mapped: Partial<Record<Motion, string>>; height: number; triangles: number; error?: string }

/** Tampilan karakter: pilihan dari roster, GLB milik pengguna, atau kapsul uji berlabel. */
export class Avatar {
  readonly root = new Group();
  info: AvatarInfo = { id: CAPSULE_ID, placeholder: true, name: 'Kapsul uji', clips: [], mapped: {}, height: 1.7, triangles: 0 };
  private body = new Group();
  private cfg: Config = table.defaults;
  private mixer: AnimationMixer | null = null;
  private actions: Partial<Record<Motion, AnimationAction>> = {};
  private now: Motion | null = null;
  private label: Sprite | null = null;

  constructor() { this.root.add(this.body); this.capsule(); }

  async init() {
    await document.fonts.load('500 44px "Alegreya Sans"').catch(() => []);
    this.capsule();
    await this.choose(settings.character).catch((e: unknown) => { this.info.error = e instanceof Error ? e.message : String(e); });
  }
  /** Memuat pilihan lalu menyimpannya; bila gagal, tampilan sebelumnya dipertahankan. */
  async choose(id: string) {
    if (id === CAPSULE_ID) this.capsule();
    else if (id === OWN_ID) {
      const own = await fileStore('get');
      if (!own) throw new Error('Berkas GLB milikmu tidak ada di perangkat ini');
      await this.apply(own.data, own.name, OWN_ID, table.defaults);
    } else {
      const e = ROSTER.find((r) => r.id === id) ?? ROSTER[0];
      await this.apply(await (await fetchRetry(assetUrl(`assets/character/${e.file}`))).arrayBuffer(), e.name, e.id, { ...table.defaults, ...e });
    }
    settings.character = this.info.id;
    saveSettings();
  }
  async loadFile(f: File) {
    const data = await f.arrayBuffer();
    await this.apply(data, f.name, OWN_ID, table.defaults);
    await fileStore('put', { name: f.name, data }).then(() => { settings.character = OWN_ID; saveSettings(); }).catch(() => {});
  }

  private clear() {
    this.body.clear();
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.actions = {};
    this.now = null;
    this.label = null;
  }

  private async apply(data: ArrayBuffer, name: string, id: string, cfg: Config) {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.slice(0), '');
    let tris = 0;
    const model = g.scene;
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if ((mat as MeshStandardMaterial).isMeshStandardMaterial) patch(mat as MeshStandardMaterial, { key: 'tokoh' });
    });
    if (!tris) throw new Error('GLB tidak berisi mesh');
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model, true), size = box.getSize(new Vector3()), k = cfg.height / size.y, wrap = new Object3D();
    if (!Number.isFinite(k)) throw new Error('Ukuran model tidak terbaca');
    const [px, pz] = cfg.pivot ?? [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
    model.position.sub(new Vector3(px, box.min.y, pz));
    wrap.scale.setScalar(k);
    wrap.position.y = cfg.footOffset;
    // glTF menghadap +Z; pengendali menganggap depan adalah +X.
    wrap.rotation.y = Math.PI / 2 + (cfg.yawOffsetDeg * Math.PI) / 180;
    wrap.add(model);
    this.clear();
    this.cfg = cfg;
    this.body.add(wrap);
    const mapped: AvatarInfo['mapped'] = {};
    if (g.animations.length) {
      this.mixer = new AnimationMixer(model);
      for (const m of MOTIONS) {
        const want = cfg.clips[m], clip = g.animations.find((c: AnimationClip) => (want ? c.name === want : GUESS[m].test(c.name)));
        if (!clip) continue;
        mapped[m] = clip.name;
        const a = (this.actions[m] = this.mixer.clipAction(clip));
        if (m === 'jump') { a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(LoopRepeat, Infinity);
      }
    }
    this.info = { id, placeholder: false, name, clips: g.animations.map((c) => c.name), mapped, height: cfg.height, triangles: Math.round(tris) };
  }

  private capsule() {
    this.clear();
    const mat = patch(new MeshStandardMaterial({ color: 0xc9b27a, roughness: 0.55 }), { key: 'tokoh' }), dark = patch(new MeshStandardMaterial({ color: 0x1b4436, roughness: 0.6 }), { key: 'tokoh' });
    const c = new Mesh(new CapsuleGeometry(0.28, 1.14, 8, 20), mat), nose = new Mesh(new ConeGeometry(0.12, 0.3, 12), dark), band = new Mesh(new CapsuleGeometry(0.287, 0.18, 6, 20), dark);
    c.position.y = 0.85;
    band.position.y = 1.18;
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(0.36, 1.18, 0);
    for (const m of [c, nose, band]) { m.castShadow = true; m.receiveShadow = true; this.body.add(m); }
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 96;
    const g = cv.getContext('2d')!;
    g.font = '500 44px "Alegreya Sans", sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(10,26,20,.85)';
    g.fillStyle = '#efe6cd';
    g.strokeText('Kapsul uji karakter', 256, 60);
    g.fillText('Kapsul uji karakter', 256, 60);
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    this.label = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    this.label.scale.set(1.15, 0.215, 1);
    this.label.position.y = 2.02;
    this.body.add(this.label);
    this.info = { id: CAPSULE_ID, placeholder: true, name: 'Kapsul uji', clips: [], mapped: {}, height: 1.7, triangles: 0 };
  }

  update(dt: number, motion: Motion, speed: number, camDist: number) {
    this.body.visible = camDist > 0.9;
    if (this.label) this.label.visible = camDist > 2;
    if (!this.mixer) return;
    let m: Motion | null = motion;
    if (!this.actions[m]) m = m === 'jump' ? 'idle' : m === 'run' ? 'walk' : m === 'walk' ? 'run' : 'idle';
    if (!this.actions[m]) m = null;
    if (m !== this.now) {
      if (this.now) this.actions[this.now]!.fadeOut(0.18);
      if (m) this.actions[m]!.reset().fadeIn(0.18).play();
      this.now = m;
    }
    if (m === 'walk') this.actions.walk!.timeScale = Math.max(0.6, speed / this.cfg.walkClipSpeed);
    if (m === 'run') this.actions.run!.timeScale = Math.max(0.6, speed / this.cfg.runClipSpeed);
    this.mixer.update(dt);
  }
}

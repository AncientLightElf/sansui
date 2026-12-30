import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Matrix4, MeshBasicMaterial, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { assetUrl, fetchRetry } from '../config/target';

export interface Part { geo: BufferGeometry; mat: string; matrix: Matrix4 }
export interface Model { lods: Part[][]; col: BufferGeometry | null }
interface Entry { file: string; v: string; bytes: number; tris: Record<string, number>; min: number[]; max: number[] }

/** Memuat GLB tanpa teksturnya: material diganti pustaka bersama menurut nama. */
export class Assets {
  manifest!: Record<string, Entry>;
  loaded = 0;
  private readonly gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly cache = new Map<string, Promise<Model>>();

  constructor() {
    this.gltf.register((parser) => ({
      name: 'TERRA_shared_materials',
      loadMaterial: (i: number) => Promise.resolve(new MeshBasicMaterial({ name: parser.json.materials[i].name })),
    }));
  }
  async init() {
    this.manifest = (await (await fetchRetry(assetUrl('assets/manifest.json'))).json()).models;
  }
  get(id: string, baked = false): Promise<Model> {
    let p = this.cache.get(id);
    if (!p) {
      p = this.load(id, baked);
      this.cache.set(id, p);
      p.catch(() => this.cache.delete(id));
    }
    return p;
  }
  release(id: string) { this.cache.delete(id); }

  private async load(id: string, baked: boolean): Promise<Model> {
    const e = this.manifest[id];
    if (!e) throw new Error(`Model tidak terdaftar: ${id}`);
    const buf = await (await fetchRetry(assetUrl(`assets/${e.file}`, e.v))).arrayBuffer();
    const { scene } = await this.gltf.parseAsync(buf, '');
    this.loaded += e.bytes;
    scene.updateMatrixWorld(true);
    const out: Model = { lods: [[], []], col: null };
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const name = `${m.name} ${m.parent?.name ?? ''}`;
      if (name.includes('_COL')) {
        out.col = bake(m.geometry, m.matrixWorld, true);
        return;
      }
      // glTF menyimpan v dari atas; dikembalikan ke konvensi GL agar atlas dan normal map searah.
      const uv = m.geometry.getAttribute('uv');
      if (uv) m.geometry.setAttribute('uv', new Float32BufferAttribute(Float32Array.from({ length: uv.count * 2 }, (_, i) => (i & 1 ? 1 - uv.getY(i >> 1) : uv.getX(i >> 1))), 2));
      const part: Part = { geo: m.geometry, mat: (m.material as MeshBasicMaterial).name, matrix: m.matrixWorld.clone() };
      if (baked) { part.geo = bake(m.geometry, m.matrixWorld); part.matrix = new Matrix4(); }
      if (!part.geo.getAttribute('color')) part.geo.setAttribute('color', new Float32BufferAttribute(new Float32Array(part.geo.getAttribute('position').count * 3).fill(1), 3));
      out.lods[name.includes('_LOD1') ? 1 : 0].push(part);
    });
    if (!out.lods[1].length) out.lods[1] = out.lods[0];
    return out;
  }
}

/** Dekuantisasi posisi ke meter agar shader angin dan BVH memakai satuan nyata. */
function bake(src: BufferGeometry, m: Matrix4, positionOnly = false): BufferGeometry {
  const g = new BufferGeometry(), p = src.getAttribute('position'), a = new Float32Array(p.count * 3), e = m.elements;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    a[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
    a[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    a[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  g.setAttribute('position', new BufferAttribute(a, 3));
  g.setIndex(src.index);
  if (!positionOnly) for (const k of ['normal', 'uv', 'color']) if (src.getAttribute(k)) g.setAttribute(k, src.getAttribute(k));
  return g;
}

// art/raw/*.glb -> public/assets/models/*.glb (weld, quantize, meshopt) + public/assets/manifest.json
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NodeIO, Logger, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, meshopt, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const RAW = 'art/raw', OUT = 'public/assets/models';
const mats = JSON.parse(readFileSync('src/data/materials.json', 'utf8'));
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync(OUT, { recursive: true });
const fresh = new Set(readdirSync(RAW)); for (const f of readdirSync(OUT)) if (!fresh.has(f)) rmSync(`${OUT}/${f}`);

// GLB merujuk tekstur bersama lewat URI relatif, jadi tetap bertekstur di penampil glTF mana pun.
function linkTextures(glb) {
  const dv = new DataView(glb.buffer, glb.byteOffset); const jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jl))); const rest = glb.subarray(20 + jl);
  json.images = []; json.textures = []; json.samplers = [{ wrapS: 10497, wrapT: 10497, magFilter: 9729, minFilter: 9987 }]; const seen = {};
  const tex = (n) => { if (!(n in seen)) { json.images.push({ uri: `../textures/${n}.webp`, mimeType: 'image/webp' }); json.textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: json.images.length - 1 } } }); seen[n] = json.textures.length - 1; } return { index: seen[n] }; };
  for (const m of json.materials ?? []) {
    const d = mats[m.name]; if (!d) continue; const p = (m.pbrMetallicRoughness = { metallicFactor: d.metal ?? 0, roughnessFactor: d.rough ?? 1 });
    if (d.map) p.baseColorTexture = tex(d.map); if (d.color) p.baseColorFactor = [...d.color, 1];
    if (d.set) { m.normalTexture = tex(`${d.set}_n`); p.metallicRoughnessTexture = tex(`${d.set}_orm`); m.occlusionTexture = tex(`${d.set}_orm`); if (!d.metal) p.metallicFactor = 0; }
    if (d.normal) m.normalTexture = tex(d.normal);
    if (d.alpha) { m.alphaMode = 'MASK'; m.alphaCutoff = d.alpha; } if (d.side === 'double') m.doubleSided = true;
    if (d.emissive) { m.emissiveFactor = d.emissive; if (d.emissiveMap) m.emissiveTexture = tex(d.emissiveMap); }
  }
  if (json.images.length) { json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), 'EXT_texture_webp'])]; json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), 'EXT_texture_webp'])]; } else { delete json.images; delete json.textures; delete json.samplers; }
  let s = JSON.stringify(json); while (Buffer.byteLength(s) % 4) s += ' '; const jb = Buffer.from(s); const head = Buffer.alloc(20); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + jb.length + rest.length, 8); head.writeUInt32LE(jb.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, jb, rest]);
}
const manifest = { version: 1, unit: 'meter', axes: 'GLB: Y ke atas; dunia (x timur, y utara, z elevasi) -> (x, z, -y)', models: {} }; let total = 0;
for (const f of readdirSync(RAW).filter((f) => f.endsWith('.glb')).sort()) {
  const id = f.slice(0, -4); const doc = await io.read(`${RAW}/${f}`); doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(dedup(), prune({ keepAttributes: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: id.match(/^(batang|akar|tajuk|dahan|tingkat|sungai|dark|air|tebing|jembatan|paviliun)/) ? 16 : 14, quantizeNormal: 8, quantizeTexcoord: 14, quantizeColor: 8 }));
  const lods = {}; for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const k = n.getName().match(/_(LOD\d|COL)$/)?.[1] ?? 'LOD0'; lods[k] = (lods[k] ?? 0) + m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0); }
  const b = getBounds(doc.getRoot().listScenes()[0]); const buf = linkTextures(await io.writeBinary(doc)); writeFileSync(`${OUT}/${f}`, buf); total += buf.length;
  manifest.models[id] = { file: `models/${f}`, v: createHash('md5').update(buf).digest('hex').slice(0, 8), bytes: buf.length, tris: lods, min: b.min.map((v) => +v.toFixed(2)), max: b.max.map((v) => +v.toFixed(2)) };
}
manifest.textures = Object.fromEntries(readdirSync('public/assets/textures').sort().map((f) => [f.replace('.webp', ''), statSync(`public/assets/textures/${f}`).size]));
writeFileSync('public/assets/manifest.json', JSON.stringify(manifest, null, 1)); console.log(Object.keys(manifest.models).length, 'model', (total / 1e6).toFixed(1), 'MB');

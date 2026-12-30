// node slim_character.mjs <sumber.glb> <keluar.glb> [target segitiga] : gabung, weld, dan sederhanakan tanpa mengubah desain
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, goal = '60000'] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src);
const tris = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), n0 = tris();
await MeshoptSimplifier.ready;
await doc.transform(dedup(), flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Number(goal) / n0, error: 0.004 }), textureCompress({ encoder: sharp, targetFormat: 'png', resize: [2048, 2048] }), prune());
await io.write(out, doc); console.log(`${n0} -> ${tris()} segitiga`);

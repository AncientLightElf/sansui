// node pack_character.mjs <rig.glb> <keluar.glb> : tekstur WebP + kompresi meshopt
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, credit] = process.argv.slice(2); await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(src);
await doc.transform(dedup(), resample(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, slots: /baseColor/, resize: [2048, 2048] }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 90, slots: /^(?!baseColor)/, resize: [1024, 1024] }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
if (credit) doc.getRoot().getAsset().copyright = credit;
await io.write(out, doc);

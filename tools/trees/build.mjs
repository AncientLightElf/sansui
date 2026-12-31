// Pohon ez-tree (MIT) -> art/raw/tree_*.glb + src/data/trees.json. Jalankan: node tools/trees/build.mjs [id ...]
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { Document, NodeIO } from '@gltf-transform/core';

const LIB = resolve('node_modules/@dgreenheck/ez-tree/src/lib');
const bundle = await rolldown({ input: join(LIB, 'tree.js'), platform: 'node', plugins: [{ name: 'tanpa-tekstur', load: (id) => (id.endsWith('/textures.js') ? 'export const getBarkTexture=()=>null; export const getLeafTexture=()=>null;' : null) }] });
const out = join(mkdtempSync(join(tmpdir(), 'pohon-')), 'tree.mjs');
await bundle.write({ file: out });
const { Tree } = await import(pathToFileURL(out).href);
const preset = (n) => JSON.parse(readFileSync(join(LIB, 'presets', `${n}.json`), 'utf8'));

/** Cabang dan daun dicatat, bukan dibentuk, agar dua LOD berasal dari pohon yang sama. */
class Recorder extends Tree {
  rings = []; sprigs = [];
  generateBranchIndices(o, b) { this.rings.push({ o, sec: b.sectionCount, seg: b.segmentCount, level: b.level }); }
  generateLeaf(p, e) { const s = this.options.leaves; this.sprigs.push({ p: p.clone(), e: e.clone(), s: s.size * (1 + this.rng.random(s.sizeVariance, -s.sizeVariance)), r: this.rng.random(1, 0) }); }
  createBranchesGeometry() {} createLeavesGeometry() {} createTrellis() {}
}

const deep = (a, b) => { for (const k in b) a[k] = typeof b[k] === 'object' && a[k] ? deep(a[k], b[k]) : b[k]; return a; };
// Sel atlas dedaunan (kolom, baris dari bawah) dan sifat tiap jenis. h = tinggi akhir dalam meter.
const CELL = { oak: [0, 1], ash: [1, 1], maple: [0, 0], needle: [1, 0] };
const conifer = (n, seed, h, o) => ({ base: n, seed, h, cell: 'needle', bark: 'M_BarkPine', minLevel: 1, leafScale: 1, keep: [1, 2.6], flare: 0.45, ...o });
const broad = (n, seed, h, cell, o) => ({ base: n, seed, h, cell, bark: 'M_Bark', minLevel: 2, leafScale: 1, keep: [1, 3], flare: 0.7, ...o });
const PINE = { branch: { angle: { 1: 78 }, children: { 0: 44 }, start: { 1: 0.46 }, length: { 0: 60, 1: 25 }, radius: { 0: 1.15, 1: 0.3 }, gnarliness: { 0: 0.035, 1: 0.13 }, sections: { 0: 10, 1: 5 }, segments: { 0: 8, 1: 4 }, force: { strength: 0.02 } }, leaves: { count: 17, size: 5.2, angle: 42, start: 0.34 } };
const FIR = { branch: { angle: { 1: 104 }, children: { 0: 74 }, start: { 1: 0.09 }, length: { 0: 60, 1: 18.5 }, radius: { 0: 1.05, 1: 0.26 }, gnarliness: { 0: 0.012, 1: 0.05 }, sections: { 0: 10, 1: 4 }, segments: { 0: 8, 1: 3 }, force: { strength: 0.006 } }, leaves: { count: 13, size: 5, angle: 30, start: 0.1 } };
const OAK = { branch: { children: { 0: 7, 1: 4, 2: 3 }, sections: { 0: 8, 1: 5, 2: 3, 3: 1 }, segments: { 0: 9, 1: 5, 2: 3, 3: 3 }, start: { 1: 0.36 } }, leaves: { count: 6, size: 5.4, sizeVariance: 0.4 } };
const ASH = { branch: { children: { 0: 7, 1: 4, 2: 3 }, sections: { 0: 9, 1: 5, 2: 3, 3: 1 }, segments: { 0: 9, 1: 5, 2: 3, 3: 3 }, start: { 1: 0.34 } }, leaves: { count: 5, size: 5.6, sizeVariance: 0.4, angle: 48 } };
const MAPLE = { branch: { angle: { 1: 46, 2: 48, 3: 40 }, children: { 0: 8, 1: 4, 2: 3 }, length: { 0: 26, 1: 17, 2: 9.5, 3: 5.2 }, radius: { 0: 1.25 }, start: { 1: 0.3, 2: 0.2 }, sections: { 0: 7, 1: 5, 2: 3, 3: 1 }, segments: { 0: 9, 1: 5, 2: 3, 3: 3 }, force: { strength: 0.012 } }, leaves: { count: 5, size: 5, sizeVariance: 0.4 } };
const GIANT = { branch: { children: { 0: 10, 1: 5, 2: 3 }, length: { 0: 44, 1: 32 }, radius: { 0: 3.5 }, start: { 1: 0.4 }, sections: { 0: 12, 1: 7, 2: 4, 3: 1 }, segments: { 0: 20, 1: 6, 2: 3, 3: 3 } }, leaves: { count: 6, size: 6.2, sizeVariance: 0.4 } };
const BUSH = { branch: { children: { 0: 7, 1: 3, 2: 2 }, sections: { 0: 2, 1: 3, 2: 2, 3: 1 }, segments: { 0: 3, 1: 3, 2: 3, 3: 3 } }, leaves: { count: 4, size: 5, sizeVariance: 0.4 } };
const T = {
  tree_pine_0: conifer('pine_medium', 4211, 19, { o: PINE, tint: [0.92, 0.98, 0.78] }),
  tree_pine_1: conifer('pine_medium', 911, 22, { o: deep(structuredClone(PINE), { branch: { start: { 1: 0.56 }, children: { 0: 38 }, gnarliness: { 0: 0.055 } } }), tint: [0.98, 1, 0.8] }),
  tree_pine_2: conifer('pine_medium', 60123, 16, { o: deep(structuredClone(PINE), { branch: { start: { 1: 0.36 }, length: { 1: 29 }, gnarliness: { 0: 0.07 } } }), tint: [0.88, 0.95, 0.76] }),
  tree_fir_0: conifer('pine_medium', 1377, 19, { spire: true, o: FIR, tint: [0.62, 0.76, 0.66] }),
  tree_fir_1: conifer('pine_medium', 5150, 23, { spire: true, o: deep(structuredClone(FIR), { branch: { length: { 1: 15.5 }, children: { 0: 82 } } }), tint: [0.58, 0.74, 0.68] }),
  tree_fir_2: conifer('pine_medium', 777, 14, { spire: true, o: deep(structuredClone(FIR), { branch: { length: { 1: 22 }, children: { 0: 64 }, start: { 1: 0.06 } } }), tint: [0.66, 0.8, 0.66] }),
  tree_oak_0: broad('oak_medium', 35729, 14, 'oak', { o: OAK, tint: [0.86, 0.94, 0.78] }),
  tree_oak_1: broad('oak_medium', 8231, 16, 'oak', { o: deep(structuredClone(OAK), { branch: { angle: { 1: 48 }, start: { 1: 0.44 }, children: { 0: 8 } } }), tint: [0.92, 0.95, 0.74] }),
  tree_oak_2: broad('oak_medium', 4417, 12, 'oak', { o: deep(structuredClone(OAK), { branch: { angle: { 1: 62 }, start: { 1: 0.3 }, length: { 1: 14 } } }), tint: [0.8, 0.92, 0.76] }),
  tree_ash_0: broad('ash_medium', 29919, 17, 'ash', { o: ASH, bark: 'M_BarkAsh', tint: [0.88, 1, 0.86] }),
  tree_ash_1: broad('ash_medium', 1203, 15, 'ash', { o: deep(structuredClone(ASH), { branch: { angle: { 1: 40 }, start: { 1: 0.42 } } }), bark: 'M_BarkAsh', tint: [0.96, 1, 0.8] }),
  tree_maple_0: broad('oak_medium', 6121, 12, 'maple', { o: MAPLE, bark: 'M_BarkAsh', tint: [1, 0.95, 0.72] }),
  tree_maple_1: broad('oak_medium', 90210, 13.5, 'maple', { o: deep(structuredClone(MAPLE), { branch: { angle: { 1: 40 }, children: { 0: 9 } } }), bark: 'M_BarkAsh', tint: [1.12, 0.84, 0.56] }),
  tree_maple_2: broad('oak_medium', 3344, 10.5, 'maple', { o: deep(structuredClone(MAPLE), { branch: { angle: { 1: 54 }, start: { 1: 0.22 } } }), bark: 'M_BarkAsh', tint: [0.94, 0.98, 0.72] }),
  tree_giant_0: broad('oak_large', 2027, 27, 'oak', { o: GIANT, lobes: 6, flare: 1.15, tint: [0.84, 0.94, 0.74] }),
  tree_giant_1: broad('oak_large', 512, 24, 'oak', { o: deep(structuredClone(GIANT), { branch: { angle: { 1: 60 }, start: { 1: 0.32 } } }), lobes: 7, flare: 1.3, tint: [0.88, 0.92, 0.72] }),
  tree_bush_0: broad('bush_1', 40, 2.3, 'ash', { o: BUSH, bark: 'M_BarkAsh', flare: 0, tint: [0.8, 0.95, 0.76], keep: [1, 2.6] }),
  tree_bush_1: broad('bush_2', 71, 1.9, 'oak', { o: deep(structuredClone(BUSH), { branch: { children: { 0: 6 } } }), bark: 'M_BarkAsh', flare: 0, tint: [0.86, 0.92, 0.7], keep: [1, 2.6] }),
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), hash = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const V = (x, y, z) => ({ x, y, z }), len = (v) => Math.hypot(v.x, v.y, v.z) || 1;

/** Kerapatan daun pada kisi, lalu tembus cahaya ke segala arah atas = AO tajuk. */
function occlusion(sprigs, k) {
  const N = 26, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const l of sprigs) [l.c.x, l.c.y, l.c.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
  const step = Math.max(...hi.map((h, i) => h - lo[i])) / (N - 4), g = new Float32Array(N ** 3), at = (v, i) => Math.floor((v - lo[i]) / step) + 2;
  for (const l of sprigs) g[(at(l.c.y, 1) * N + at(l.c.z, 2)) * N + at(l.c.x, 0)] += (l.s * l.s) / (step * step);
  const dirs = Array.from({ length: 22 }, (_, i) => { const y = 1 - (i / 21) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r, 0.35 + 0.65 * Math.max(0, y + 0.35)]; });
  return (p) => {
    let s = 0, w = 0;
    for (const [dx, dy, dz, wt] of dirs) {
      let od = 0;
      for (let t = 0.7; t < N; t++) { const x = at(p.x + dx * t * step, 0), y = at(p.y + dy * t * step, 1), z = at(p.z + dz * t * step, 2); if (x < 0 || y < 0 || z < 0 || x >= N || y >= N || z >= N) break; od += g[(y * N + z) * N + x]; }
      s += wt * Math.exp(-od * k); w += wt;
    }
    return s / w;
  };
}

function build(id) {
  const c = T[id], t = new Recorder();
  t.options.copy(deep(preset(c.base), c.o)); t.options.seed = c.seed; t.generate();
  const V3 = t.sprigs[0].p.constructor, E3 = t.sprigs[0].e.constructor;
  if (c.cell === 'needle') {
    // tunas pucuk: jarum mengecil ke atas dan menutup ujung batang supaya siluetnya runcing
    const b = t.rings[0], ty = Math.max(...t.branches.verts.filter((_, i) => i % 3 === 1 && i < (b.o + (b.sec + 1) * (b.seg + 1)) * 3)), at = (y) => { let m = null; for (let i = 0; i <= b.sec; i++) { const q = (b.o + i * (b.seg + 1)) * 3; if (!m || Math.abs(t.branches.verts[q + 1] - y) < Math.abs(m.y - y)) m = new V3(t.branches.verts[q], t.branches.verts[q + 1], t.branches.verts[q + 2]); } return m; };
    for (const l of t.sprigs) l.s *= 0.5 + 0.62 * Math.min(1, ((ty - l.p.y) / ty) * 2.4);
    const n = c.spire ? 16 : 10, tip = at(ty);
    for (let i = 0; i < n; i++) { const f = i / (n - 1), a = i * 2.4, s = c.o.leaves.size * (c.spire ? 0.42 + 0.34 * f : 0.62 + 0.3 * f); t.sprigs.push({ p: new V3(tip.x, ty - f * ty * (c.spire ? 0.1 : 0.07) - (i ? 0 : s * 0.35), tip.z), e: new E3((i ? 0.35 + f * 0.75 : 0) * Math.cos(a), a, (i ? 0.35 + f * 0.75 : 0) * Math.sin(a)), s, r: 0.5 }); }
  }
  const P = t.branches.verts, top = Math.max(...t.sprigs.map((l) => l.p.y + l.s * 0.5)), k = c.h / top;
  for (let i = 0; i < P.length; i++) P[i] *= k;
  const v3 = t.sprigs[0].p.constructor;
  for (const l of t.sprigs) {
    l.p.multiplyScalar(k); l.s *= k * c.leafScale;
    l.up = new v3(0, 1, 0).applyEuler(l.e); l.x = new v3(1, 0, 0).applyEuler(l.e); l.z = new v3(0, 0, 1).applyEuler(l.e); l.c = l.p.clone().addScaledVector(l.up, l.s * 0.5);
  }
  const cen = V(0, 0, 0); for (const l of t.sprigs) { cen.x += l.c.x; cen.y += l.c.y; cen.z += l.c.z; } for (const a in cen) cen[a] /= t.sprigs.length;
  const cone = c.cell === 'needle', ao = occlusion(t.sprigs, cone ? 0.17 : 0.2);
  const ring = (b, i, j) => { const q = (b.o + i * (b.seg + 1) + j) * 3; return V(P[q], P[q + 1], P[q + 2]); };
  const trunk = t.rings[0], mid = (b, i) => { const m = V(0, 0, 0); for (let j = 0; j < b.seg; j++) { const v = ring(b, i, j); m.x += v.x / b.seg; m.y += v.y / b.seg; m.z += v.z / b.seg; } return m; };
  const R0 = (() => { const m = mid(trunk, 0), v = ring(trunk, 0, 0); return len(V(v.x - m.x, v.y - m.y, v.z - m.z)); })();

  const lod = (L) => {
    const B = { p: [], n: [], u: [], c: [], i: [] }, F = { p: [], n: [], u: [], c: [], i: [] };
    const push = (g, p, n, u, col) => { g.p.push(p.x, p.y, p.z); const l = len(n); g.n.push(n.x / l, n.y / l, n.z / l); g.u.push(u[0], u[1]); g.c.push(...col.map((v) => clamp(v)), 1); return g.p.length / 3 - 1; };
    for (const b of t.rings) {
      if (b.level > (L ? c.minLevel - 1 : c.minLevel) || (L && b.level && hash(b.o) > (cone ? 0.45 : 0.9))) continue;
      const st = L && b.sec > 3 ? 2 : 1, sj = L ? (b.level ? (b.seg > 3 ? 2 : 1) : b.seg > 12 ? 2 : b.seg > 7 ? 2 : 1) : 1, nj = Math.floor(b.seg / sj) < 3 ? 3 : Math.floor(b.seg / sj), rows = [];
      let ln = 0, prev = null;
      const idx = []; for (let i = 0; i < b.sec; i += st) idx.push(i); idx.push(b.sec);
      // batang utama mendapat dua cincin tambahan di kaki untuk pangkal melebar dan bagian yang tertanam di tanah
      const list = idx.map((i) => ({ i, m: mid(b, i) }));
      if (b === trunk) { const a = list[0], n = list[1], lerp = (f) => ({ i: 0, m: V(a.m.x + (n.m.x - a.m.x) * f, a.m.y + (n.m.y - a.m.y) * f, a.m.z + (n.m.z - a.m.z) * f) }), H = n.m.y - a.m.y; list.splice(1, 0, ...(c.lobes ? [0.6, 1.5] : [0.7]).filter((y) => y < H * 0.8).map((y) => lerp(y / H))); list.unshift({ i: 0, m: V(a.m.x, -0.7, a.m.z) }); }
      const rTip = b.level === 0 && cone ? 0.02 : 0;
      list.forEach(({ i, m }, r) => {
        if (prev) ln += len(V(m.x - prev.m.x, m.y - prev.m.y, m.z - prev.m.z)); prev = { m };
        const src = mid(b, i), row = [];
        for (let j = 0; j <= nj; j++) {
          const v = ring(b, i, Math.round((j % nj) * (b.seg / nj))), d = V(v.x - src.x, v.y - src.y, v.z - src.z), rad = Math.max(len(d), rTip); let f = 1;
          if (b === trunk && c.flare) { const y = Math.max(0, m.y), a = Math.atan2(d.z, d.x), lobe = c.lobes ? 0.35 + 0.9 * Math.max(0, Math.sin(a * c.lobes + Math.sin(a * 2 + 1) * 0.9)) : 1; f += c.flare * lobe * Math.exp(-y / (c.lobes ? 1.5 : 0.75)); }
          const p = V(m.x + d.x * f, m.y + d.y * f, m.z + d.z * f), turns = Math.max(1, Math.round((6.283 * (b === trunk ? R0 : rad)) / 1.5)), shade = clamp(0.35 + 0.75 * ao(p)) * (b === trunk ? clamp(0.62 + p.y * 0.4, 0.5, 1) : 1);
          row.push(push(B, p, d, [(j / nj) * turns, ln / 1.5], (c.bark === 'M_BarkAsh' ? [0.60, 0.68, 0.74] : c.bark === 'M_BarkPine' ? [0.95, 0.84, 0.74] : [0.86, 0.82, 0.76]).map((q) => q * shade)));
        }
        rows.push(row);
      });
      for (let r = 0; r + 1 < rows.length; r++) for (let j = 0; j < nj; j++) { const [a, d, e, h] = [rows[r][j], rows[r][j + 1], rows[r + 1][j], rows[r + 1][j + 1]]; B.i.push(a, e, d, d, e, h); }
    }
    const kp = c.keep[L], grow = L ? Math.sqrt(kp) * 0.92 : 1, [cx, cy] = CELL[c.cell];
    t.sprigs.forEach((l, i) => {
      if (L && hash(i * 3 + 1) > 1 / kp && !(cone && i > t.sprigs.length - 5)) return;
      const s = l.s * grow, hue = hash(i * 7 + 5), top = clamp((l.c.y / c.h - 0.3) * 1.2);
      for (const [ax, nz] of L && cone ? [[l.x, l.z]] : [[l.x, l.z], [l.z, l.x]]) {
        const id4 = [];
        for (const [a, b] of [[-0.5, 1], [-0.5, 0], [0.5, 0], [0.5, 1]]) {
          const p = V(l.p.x + ax.x * a * s + l.up.x * b * s, l.p.y + ax.y * a * s + l.up.y * b * s, l.p.z + ax.z * a * s + l.up.z * b * s);
          // normal kartu dicampur normal tajuk supaya mahkota terbaca sebagai volume, bukan kertas
          const o = cone ? V(p.x, 0.55 * Math.hypot(p.x, p.z) + 0.3, p.z) : V(p.x - cen.x, (p.y - cen.y) * 1.15 + c.h * 0.08, p.z - cen.z), ol = len(o), sg = nz.x * o.x + nz.y * o.y + nz.z * o.z < 0 ? -1 : 1;
          const n = V((o.x / ol) * 0.72 + nz.x * sg * 0.38, (o.y / ol) * 0.72 + nz.y * sg * 0.38, (o.z / ol) * 0.72 + nz.z * sg * 0.38);
          const A = clamp(0.16 + 1.12 * ao(p) ** 0.9 + (b ? 0.05 : -0.04), 0.14, 1), w = 0.86 + hue * 0.2;
          id4.push(push(F, p, n, [(cx + 0.5 + a * 0.985) / 2, (cy + 0.008 + b * 0.984) / 2], c.tint.map((q, z) => q * A * w * (z === 0 ? 0.92 + hue * 0.14 + top * 0.06 : 1) * 0.88)));
        }
        F.i.push(id4[0], id4[1], id4[2], id4[0], id4[2], id4[3]);
      }
    });
    return [[B, c.bark], [F, 'M_Foliage']];
  };
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), mats = {}, info = [];
  for (const L of [0, 1]) {
    const mesh = doc.createMesh(`${id}_LOD${L}`); let tri = 0;
    for (const [g, m] of lod(L)) {
      // faktor warna berbeda mencegah dedup() menyatukan material yang hanya beda nama
      mats[m] ??= doc.createMaterial(m).setRoughnessFactor(m === 'M_Foliage' ? 0.7 : 0.95).setDoubleSided(m === 'M_Foliage');
      const acc = (a, ty) => doc.createAccessor().setArray(a).setType(ty).setBuffer(buf);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(mats[m]).setIndices(acc(Uint32Array.from(g.i), 'SCALAR')).setAttribute('POSITION', acc(Float32Array.from(g.p), 'VEC3')).setAttribute('NORMAL', acc(Float32Array.from(g.n), 'VEC3')).setAttribute('TEXCOORD_0', acc(Float32Array.from(g.u.map((v, i) => (i & 1 ? 1 - v : v))), 'VEC2')).setAttribute('COLOR_0', acc(Float32Array.from(g.c), 'VEC4')));
      tri += g.i.length / 3;
    }
    scene.addChild(doc.createNode(`${id}_LOD${L}`).setMesh(mesh)); info.push(tri);
  }
  const w = Math.max(...t.sprigs.map((l) => Math.hypot(l.c.x, l.c.z)));
  return { doc, info, meta: { id, r: +(R0 * (c.lobes ? 1.45 : 1.1)).toFixed(2), h: c.h, w: +w.toFixed(1) } };
}

// skala hutan elf: lebih tinggi dari pohon taman biasa, sesuai gambar acuan
for (const [id, t] of Object.entries(T)) if (!id.includes('bush')) t.h = +(t.h * 1.24).toFixed(1);
const pick = process.argv.slice(2), meta = [], io = new NodeIO();
for (const id of Object.keys(T)) {
  const r = build(id); meta.push(r.meta);
  if (!pick.length || pick.includes(id)) { await io.write(`art/raw/${id}.glb`, r.doc); console.log(id.padEnd(14), 'segitiga', r.info.join(' / ').padEnd(14), 'tinggi', r.meta.h, 'jari-jari tajuk', r.meta.w, 'batang', r.meta.r); }
}
writeFileSync('src/data/trees.json', JSON.stringify(meta).replace(/\},/g, '},\n') + '\n');

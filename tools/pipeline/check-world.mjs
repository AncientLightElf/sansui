// Pemeriksaan data dunia v5: node tools/pipeline/check-world.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(f, 'utf8')), L = J('src/data/layout.json'), W = J('public/world/world.json'), P = J('public/world/placements.json'), M = J('public/assets/manifest.json');
let bad = 0; const ok = (c, name, note = '') => { if (!c) bad++; console.log(c ? 'LULUS' : 'GAGAL', name, note && `| ${note}`); };
const hyp = Math.hypot, seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return hyp(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
const line = (p, pts) => pts.slice(1).reduce((m, b, i) => Math.min(m, seg(p, pts[i], b)), 1e9);
ok(W.half === 800 && L.half === 800, 'luas wilayah 1.600 x 1.600 m');
const want = { gerbang: [0, -700], arena: [-470, -250], pasar: [-190, -130], batang: [0, 0], portal: [200, -130], 'dark-elf': [-160, 120], paviliun: [380, 100], 'air-terjun': [540, 440] };
for (const [id, [x, y]] of Object.entries(want)) { const a = L.areas.find((q) => q.id === id); ok(a && a.x === x && a.y === y, `koordinat ${id}`, `(${x}, ${y})`); }
const all = [...W.river.pts, ...(W.river.lower ?? [])]; ok(all.every((q, i) => !i || q[2] <= all[i - 1][2] + 1e-6), 'sungai selalu turun', `${all[0][2]} m ke ${all.at(-1)[2]} m`);
for (const p of W.paths) { let s = 0; p.pts.forEach((q, i) => { if (i) { const a = p.pts[i - 1], d = hyp(q[0] - a[0], q[1] - a[1]); if (d > 0.5) s = Math.max(s, Math.abs(q[2] - a[2]) / d); } }); ok(s < 0.45, `lereng jalur ${p.id}`, s.toFixed(2)); }
const ends = W.paths.map((p) => [p.pts[0], p.pts.at(-1)]), seen = new Set([0]); for (let g = true; g; ) { g = false; W.paths.forEach((p, i) => { if (seen.has(i)) return; for (const j of seen) if (ends[i].some((e) => line(e, W.paths[j].pts) < 5) || ends[j].some((e) => line(e, p.pts) < 5) || (hyp(...ends[i][0]) < 125 || hyp(...ends[i][1]) < 125) && ends[j].some((e) => hyp(e[0], e[1]) < 125)) { seen.add(i); g = true; break; } }); }
ok(seen.size === W.paths.length, 'semua jalur saling tersambung', `${seen.size}/${W.paths.length}`);
const br = W.levels.flatMap((l) => l.branches), vil = W.levels.filter((l) => l.kind === 'village'); ok(W.houses.length >= 100, 'rumah dahan', `${W.houses.length} rumah di ${br.length} dahan`);
ok(W.houses.every((h) => br.some((b) => b.p.some((q) => hyp(q[0] - h[0], q[1] - h[1]) < 22 && Math.abs(q[2] - h[2]) < 6))), 'setiap rumah menempel pada dahan');
ok(JSON.stringify(vil.map((l) => l.z)) === '[280,530,800,1040]' && W.levels.some((l) => l.z === 410 && l.kind === 'hall'), 'elevasi tingkat 280/410/530/800/1040');
for (const [i, h] of W.helix.entries()) { const s = Math.max(...h.pts.slice(1).map((q, k) => { const a = h.pts[k], d = hyp(q[0] - a[0], q[1] - a[1]); return d > 0.2 ? Math.abs(q[2] - a[2]) / d : 0; })); ok(s < 0.3 && h.pts[0][2] === 100 && h.pts.at(-1)[2] === 1040, `spiral ${i}`, `lereng maks ${s.toFixed(2)}`); }
for (const o of W.outposts.filter((q) => q.id.startsWith('pos'))) { const d = Math.min(...W.paths.map((p) => line([o.x, o.y], p.pts))); ok(d > 17, `${o.name} tidak menutup jalur`, `${d.toFixed(1)} m`); }
const solid = { stall_a: 2.3, stall_b: 2.3, stall_c: 2.3, bench: 0.6, planter_a: 2, planter_b: 2 }; let hit = 0; for (const z in P) for (const m in P[z]) if (solid[m]) for (const a of P[z][m]) if (a[2] < 130 && hyp(a[0], a[1]) > 118) for (const p of W.paths) if (line(a, p.pts) < solid[m] + 0.9) { hit++; console.log('  ', z, m, a.slice(0, 2)); } ok(!hit, 'perabot tidak menutup jalur');
const miss = new Set(); for (const z in P) for (const m in P[z]) if (!M.models[m] && !P[z][m].every((a) => a.length)) miss.add(m); ok(!miss.size, 'modul penempatan ada di manifest', [...miss].join(', '));
const gone = Object.entries(M.models).filter(([, e]) => !existsSync(`public/assets/${e.file}`) || statSync(`public/assets/${e.file}`).size !== e.bytes); ok(!gone.length, 'berkas manifest lengkap', `${Object.keys(M.models).length} model`);
for (const c of J('src/data/character.json').roster) ok(existsSync(`public/assets/character/${c.file}`) && c.credit, `karakter ${c.name}`, c.file);
process.exit(bad ? 1 : 0);

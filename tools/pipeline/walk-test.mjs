// Uji jalan otomatis di peramban: node walk-test.mjs [grup,...]  (BASE=http://localhost:5199/  CHROME=/path)
import { chromium } from 'playwright-core';
const base = process.env.BASE ?? 'http://localhost:5199/', groups = (process.argv[2] ?? 'jalur,spiral,dahan,gelap,lift,khusus,gerbang').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
async function run(group) {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
  await p.addInitScript(() => localStorage.setItem('terra.pengaturan', JSON.stringify({ preset: 'low', adaptive: false, character: 'kapsul' })));
  await p.goto(`${base}?uji`); await p.waitForFunction(() => window.terra?.state === 'judul', null, { timeout: 90000 });
  const out = await p.evaluate(async (group) => {
    const g = window.terra, W = g.world.data.json, log = [], nap = (ms) => new Promise((r) => setTimeout(r, ms)), P = g.player, held = g.input.held;
    g.view.renderer.setAnimationLoop(null); g.view.render = () => {}; await g.play();
    let t = g.last + 1; const DT = 1000 / 30; let n = 0, lost = 0; const on = P.onLost; P.onLost = () => { if (g.state === 'main') lost++; on(); };
    const tick = async () => { t += DT; g.frame(t); if (++n % 240 === 0) await nap(0); let k = 0; while (!g.world.zones.ready(P.pos, 8) && k++ < 400) { await nap(20); g.world.update(0.001, g.time, g.view.camera.position, P.pos); } while (g.state === 'pindah') await nap(30); };
    const put = async (x, y, z, yaw = 0) => { await g.moveTo(x, y, z, yaw); held.clear(); g.input.enabled = true; g.state = 'main'; };
    const go = async (q, { r = 1.6, run = true, dz = 4 } = {}) => {              // [x, y, z]
      let best = 1e9, stale = 0; held.add('up'); run ? held.add('run') : held.delete('run');
      for (;;) { const dx = q[0] - P.pos.x, dy = q[1] + P.pos.z, d = Math.hypot(dx, dy); if (d < r) return q[2] === undefined || Math.abs(P.pos.y - q[2]) < dz ? null : `tinggi ${P.pos.y.toFixed(1)} seharusnya ${q[2].toFixed(1)}`; if (d < best - 0.05) { best = d; stale = 0; } else if (++stale > 75) return `tersangkut di (${P.pos.x.toFixed(1)}, ${(-P.pos.z).toFixed(1)}, ${P.pos.y.toFixed(1)}) sisa ${d.toFixed(1)} m`; g.camera.yaw = Math.atan2(dy, dx); await tick(); } };
    const walk = async (name, pts, o) => { const l0 = lost, s = pts[0]; await put(s[0], s[1], s[2] + 0.3); let e = null, i = 1; for (; i < pts.length && !e; i++) { e = await go(pts[i], o); if (!e && lost > l0) e = 'jatuh lalu diselamatkan'; } held.clear(); log.push([!e, name, e ? `${e} pada titik ${i - 1}/${pts.length - 1}` : `${pts.length} titik`]); return !e; };
    const wait = async (s, until) => { for (let i = 0; i < s * 30; i++) { if (until?.()) return true; await tick(); } return !until; };
    const thin = (a, k) => a.filter((_, i) => i % k === 0 || i === a.length - 1);
    if (group.startsWith('jalur')) { const part = group.slice(5); for (const [i, q] of W.paths.entries()) if (!part || i % 2 === Number(part)) { const solid = [[200, -130, 11], [-160, 120, 12]], clear = q.pts.filter((a) => solid.every(([x, y, r]) => Math.hypot(a[0] - x, a[1] - y) > r)); await walk(`jalur ${q.id}`, thin(clear, 3), { r: 2 }); }
      if (part !== '1') for (const [name, x, y, r] of [['portal', 200, -130, 12], ['pintu Dark Elf', -160, 120, 13]]) await walk(`mengitari ${name}`, Array.from({ length: 13 }, (_, i) => { const a = (i * Math.PI) / 6 + 0.3, X = x + r * Math.cos(a), Y = y + r * Math.sin(a); return [X, Y, g.world.data.groundSafe(X, Y)]; }), { r: 2 }); }
    if (group.startsWith('spiral')) { const part = group.slice(6); for (const [i, h] of W.helix.entries()) if (!part || i === Number(part)) { await walk(`spiral ${i} naik`, thin(h.pts, 3), { r: 1.4 }); await walk(`spiral ${i} turun (sepertiga atas)`, thin(h.pts, 3).reverse().slice(0, 260), { r: 1.4 }); } }
    if (group === 'dahan') for (const l of W.levels) { for (const [i, d] of l.doors.entries()) { const c = Math.cos(d), s = Math.sin(d), a = [l.rf - 8, l.rout + 2].map((r) => [c * r, s * r, l.z]); const br = l.branches[i]; await walk(`${l.name} pintu ${i}${br ? ' ke ujung dahan' : ''}`, br ? [...a, ...thin(br.p, 2).slice(1, -1).filter((q) => Math.hypot(q[0], q[1]) > l.rout + 4).map((q) => [q[0], q[1], undefined])] : a, { r: 2.2 }); } }
    if (group === 'gelap') { const s = thin(W.darkStair, 3), { hall, floorZ } = { hall: [-262, 196], floorZ: 30 }; const down = [[-148, 110.5, 100], [-152.5, 114.1, 100], ...s, [-168, 126, 30], [-215, 161, floorZ], [hall[0] + 8, hall[1] - 5, floorZ]]; if (await walk('tangga Dark Elf turun sampai aula', down, { r: 1.5, run: false })) await walk('tangga Dark Elf naik', down.slice().reverse(), { r: 0.8, run: false }); }
    if (group === 'lift') for (const c of g.world.lifts.cars) { const side = Math.sign(c.x); await put(side * 16, 0, 100.3); let e = await go([c.x, -c.zPos || 0, undefined], { r: 0.7, run: false }); held.clear(); await wait(0.5); if (!e && !g.world.lifts.riding(P.pos)) e = 'tidak naik ke lift'; for (const k of [1, 2, 3, 4, 5, 3, 0]) { if (e) break; c.goal = k; const ok = await wait(260, () => !c.moving && c.stop === k); const z = [100, 280, 410, 530, 800, 1040][k]; if (!ok || Math.abs(P.pos.y - z) > 1.2) e = `lantai ${k}: ${ok ? 'pemain' : 'lift'} di ${P.pos.y.toFixed(1)}`; if (k === 4 && !e) { e = await go([side * 18, 0, z], { r: 1, run: false }); held.clear(); if (!e) e = await go([c.x, 0, z], { r: 0.7, run: false }); held.clear(); await wait(0.4); } } log.push([!e, `lift ${side > 0 ? 'timur' : 'barat'} semua lantai`, e ?? '6 lantai']); }
    if (group === 'khusus') {
      for (const q of g.places) { await g.travel(q); await wait(1.5); const a = q.arrive, d = Math.hypot(P.pos.x - a.x, P.pos.z + a.y), dz = Math.abs(P.pos.y - a.z); log.push([P.grounded && d < 1 && dz < 2.5, `pindah cepat ${q.name}`, `geser ${d.toFixed(2)} m, beda tinggi ${dz.toFixed(2)} m`]); }
      const b0 = W.levels[2].branches[0].p, m = b0[Math.floor(b0.length * 0.6)], q = b0[Math.floor(b0.length * 0.6) + 1], a = Math.atan2(q[1] - m[1], q[0] - m[0]); await put(m[0], m[1], m[2] + 1, a); await wait(1.2); const safe = P.safe.clone(), l0 = lost; P.pos.x -= Math.sin(a) * 26; P.pos.z -= Math.cos(a) * 26; P.pos.y += 2; const ok = await wait(12, () => lost > l0 && g.state === 'main'); log.push([ok && P.pos.distanceTo(safe) < 3, 'jatuh dari dahan kembali ke pijakan', `jarak ${P.pos.distanceTo(safe).toFixed(2)} m`]);
      await put(470, -560 + 14, 74); let e = await go([462, -430, undefined], { r: 3 }); log.push([!e || P.swimming, 'berenang di sungai', `renang=${P.swimming} ${e ?? ''}`]);
      await put(690, -300, g.world.data.groundSafe(690, -300) + 1); for (let i = 0; i < 700; i++) { g.camera.yaw = 0; held.add('up'); held.add('run'); await tick(); } log.push([Math.abs(P.pos.x) <= 793.01, 'batas wilayah', `x ${P.pos.x.toFixed(1)}`]); held.clear();
      await put(0, -690, 70); await wait(1); const y0 = P.pos.y; let top = y0; g.input.press('jump'); for (let i = 0; i < 40; i++) { await tick(); top = Math.max(top, P.pos.y); } log.push([top - y0 > 0.8 && P.grounded, 'lompat', `tinggi ${(top - y0).toFixed(2)} m`]);
    }
    if (group === 'gerbang') {
      const z = W.areaZ.gerbang, G = (u, v) => { const a = (150 * Math.PI) / 180; return [13.6 + u * Math.cos(a) - v * Math.sin(a), -712.6 + u * Math.sin(a) + v * Math.cos(a), z]; };
      const press = async (label) => { held.clear(); await wait(0.6); const got = g.offer?.label ?? 'tidak ada'; if (got === label) g.act('interact'); await nap(30); const r = { got, state: g.state, title: document.querySelector('.panel h2')?.textContent, map: !g.map.root.hidden }; if (g.state === 'peta') g.act('map'); else if (g.state === 'jeda') g.act('pause'); await nap(30); r.back = g.state; return r; };
      await walk('spawn lewat lorong gerbang', [[0, -735, z], [0, -712, z], [-1.8, -692, z], [-2.4, -680, z], [-6, -668, z]]);
      await walk('dari utara kembali ke plaza', [[-6, -668, z], [-2.4, -680, z], [-1.8, -692, z], [0, -706, z]]);
      await walk('plaza ke portal', [[0, -706, z], [-9, -710, z], [-14.2, -708.1, z]], { r: 1 });
      let r = await press('Masuki portal'); log.push([r.map && r.state === 'peta' && r.back === 'main', 'portal membuka peta', JSON.stringify(r)]);
      await walk('plaza ke papan luar', [[0, -706, z], G(6, 5.2), G(4.6, 5.2)], { r: 0.8, run: false });
      r = await press('Baca papan petualang'); log.push([r.title === 'Papan petualang' && r.back === 'main', 'papan luar terbaca', JSON.stringify(r)]);
      await walk('masuk guild ke meja', [[0, -706, z], G(5, 0), G(0, 0), G(-6.6, 0)], { r: 0.7, run: false });
      r = await press('Dekati meja guild'); log.push([r.title === 'Meja pendaftaran' && r.back === 'main', 'meja guild', JSON.stringify(r)]);
      await walk('meja ke papan dalam', [G(-6.6, 0), G(-5.6, -4.6)], { r: 0.7, run: false });
      r = await press('Baca papan petualang'); log.push([r.title === 'Papan petualang' && r.back === 'main', 'papan dalam terbaca', JSON.stringify(r)]);
      await walk('keluar guild', [G(-5.6, -4.6), G(-3.5, 0), G(0, 0), G(5, 0), [0, -706, z]], { r: 0.8, run: false });
    }
    return { log, sim: n / 30 };
  }, group);
  for (const [ok, name, note] of out.log) { if (!ok) bad++; console.log(ok ? 'LULUS' : 'GAGAL', name, '|', note); }
  if (errs.length) { bad++; console.log('GAGAL konsol', group, [...new Set(errs)].slice(0, 3)); }
  console.log(`-- ${group}: ${out.sim.toFixed(0)} detik permainan`); await p.close();
}
const r = await Promise.allSettled(groups.map(run)); for (const [i, q] of r.entries()) if (q.status === 'rejected') { bad++; console.log('GAGAL', groups[i], q.reason.message.slice(0, 500)); }
await b.close(); process.exit(bad ? 1 : 0);

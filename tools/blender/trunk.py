"""Batang Yggdrasil: kulit luar/dalam per pita, spiral, tingkat, dahan, akar, tajuk. Argumen: bagian (outer inner levels branches roots crown)."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
T, S, LF, LV = L['trunk'], L['spiral'], L['lift'], W['levels']; TAU = 2 * math.pi
pr = lambda tab, z: np.interp(z, *np.array(tab, float).T)
rout = lambda z: pr(T['profile'], z); rin = lambda z: rout(z) - pr(T['wall'], z)
RA = np.radians(L['rootAngles']); wrap = lambda a: (np.asarray(a) + math.pi) % TAU - math.pi
def Rout(th, z):
    th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float)); b = rout(z); h = z - 100; o = b.copy(); tw = th + h * .0011
    fl = sum(np.exp(-(wrap(th - a) / .15) ** 2) for a in RA); o = o + fl * 30 * np.exp(-np.clip(h, 0, None) / 26) + 10 * np.exp(-np.clip(h, 0, None) / 40)
    k = b / 135; o = o + k * (6.5 * (np.abs(np.sin(tw * 7 + .4 * np.sin(h / 60))) ** .8 - .6) + 3.4 * (np.abs(np.sin(tw * 17 + 1.3 + .6 * np.sin(h / 37))) - .6))
    p = np.stack([np.cos(tw) * 16, np.sin(tw) * 16, h / 95], -1); o = o + k * 2.4 * (1 - 2 * np.abs(noise3(p))) + k * 1.1 * (1 - 2 * np.abs(noise3(p * [3.1, 3.1, 2.3] + 9)))
    for a in T['entrances']: d = np.abs(wrap(th - math.radians(a['angle']))); o = o - (o - 141) * np.clip(1 - d / .16, 0, 1) ** .6 * np.clip(1 - h / 60, 0, 1) * (h > -50)
    return o
def Rin(th, z):
    th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float)); b = rin(z); p = np.stack([np.cos(th) * 9, np.sin(th) * 9, z / 60], -1); return b + .1 + np.clip(1.4 * np.abs(np.sin(th * 24 + z * .012)) + 1.6 * np.abs(noise3(p)) , 0, 3)
edges = [100] + [l['z'] for l in LV] + [T['hollowTop']]
def openings(k):
    if k == 0: return [(math.radians(e['angle']), T['entranceWidth'] / 2, T['entranceHeight']) for e in T['entrances']]
    l = LV[k - 1]; h = {280: 9, 410: 9, 530: 8.5, 800: 7.4, 1040: 6.2}[l['z']]; return [(d, 3.1, h) for d in l['doors']]
def shell(m, fn, z0, z1, ops, nth, rows, mat, rep, r_ref, flip=False, tint=(1, 1, 1), skirt=.6, col=False):
    """Pita silinder; kolom di dalam bukaan mulai dari lengkung atas pintu."""
    ths = [np.linspace(-math.pi, math.pi, nth + 1)]
    for c, hw, h in ops: a = hw / r_ref; ths += [c + a * np.sin(np.linspace(-1, 1, 5 if col else 17) * math.pi / 2), [c - a - 1e-6, c + a + 1e-6]]
    th = np.unique(np.concatenate([wrap(x) if i else x for i, x in enumerate(ths)])); lo = np.full(len(th), z0 - skirt); kind = np.zeros(len(th), int)
    for i, (c, hw, h) in enumerate(ops): a = hw / r_ref; d = wrap(th - c); q = np.abs(d) <= a + 1e-9; lo[q] = z0 + gothic_top(d[q] / a, 2, h); kind[q] = i + 1
    rr = np.asarray(rows); Z = lo[:, None] + (z1 - lo[:, None]) * rr[None]; R = fn(th[:, None], Z); P = np.stack([np.cos(th)[:, None] * R, np.sin(th)[:, None] * R, Z], -1)
    zz = np.linspace(40, 1460, 1421); vv = np.r_[0, np.cumsum(rep / (TAU * np.maximum((rout(zz) + rout(zz)) / 2, 3)))[:-1]]; UV = np.stack([np.broadcast_to((th / TAU * rep)[:, None], R.shape), np.interp(Z, zz, vv)], -1)
    e = .15; zm = Z; dz = np.stack([np.cos(th)[:, None] * (fn(th[:, None], zm + e * 4) - fn(th[:, None], zm - e * 4)), np.sin(th)[:, None] * (fn(th[:, None], zm + e * 4) - fn(th[:, None], zm - e * 4)), np.full(R.shape, 8 * e)], -1)
    da = e / r_ref; f1, f0 = fn(th[:, None] + da, zm), fn(th[:, None] - da, zm); dt = np.stack([np.cos(th + da)[:, None] * f1 - np.cos(th - da)[:, None] * f0, np.sin(th + da)[:, None] * f1 - np.sin(th - da)[:, None] * f0, 0 * f1], -1); N = unit(np.cross(dt, dz)) * (-1 if flip else 1)
    cav = np.clip(.78 + (R - (fn(th[:, None] + 1.8 / r_ref, zm) + fn(th[:, None] - 1.8 / r_ref, zm)) / 2) * (-.14 if flip else .16), .42, 1.12); ti = cav[..., None] * np.array(tint)
    i, j = np.meshgrid(np.arange(len(th) - 1), np.arange(len(rr) - 1), indexing='ij'); ok = (th[1:] - th[:-1] > 3e-6)[:, None] & np.ones((1, len(rr) - 1), bool); m.grid(P, UV, mat, ti.reshape(-1, 3), flip=flip, N=N, mask=ok)
def jamb(m, c, hw, h, z0, r_ref, fo, fi, col=False):
    """Lorong pintu menembus dinding batang."""
    n = 5 if col else 17; q = gothic(2, h, n); a = hw / r_ref; th = c + q[:, 0] * a; z = z0 + q[:, 1]; ro, ri_ = fo(th, z), fi(th, z); k = 2 if col else 9; t = np.linspace(0, 1, k); R = ri_[:, None] * (1 - t) + ro[:, None] * t; P = np.stack([np.cos(th)[:, None] * R, np.sin(th)[:, None] * R, np.repeat(z[:, None], k, 1)], -1)
    s_ = np.r_[0, np.cumsum(np.hypot(np.diff(q[:, 0] * hw), np.diff(q[:, 1])))]
    if not col: P = P + (np.sin(t * 9 + th[:, None] * 50) * .15 * np.sin(t * math.pi))[..., None] * np.stack([0 * R, 0 * R, 0 * R + 1], -1)
    m.grid(P, np.stack([np.repeat(s_[:, None], k, 1) / 3, R / 3], -1), 'M_InnerBark', (.8, .74, .66), flip=False); return th, z, ro, ri_
def frame(m, th, z, r, rad, lod=0, strands=3, seed=0):
    P = np.stack([np.cos(th) * r, np.sin(th) * r, z], -1); s_ = np.linspace(0, 1, len(P)); 
    for k in range(strands): ph = k * TAU / strands + seed; off = np.stack([np.cos(th) * np.cos(s_ * 14 + ph), np.sin(th) * np.cos(s_ * 14 + ph), np.sin(s_ * 14 + ph)], -1) * rad * .55; m.tube(P + off, rad * (.8 + .35 * np.cos(s_ * TAU)), 'M_Bark', 9 if not lod else 5, bump=.14, uvs=max(1.4, rad * 2.2))
def limb(m, P, r, sides, mat='M_Bark', uvs=5., bump=.12, lobes=0, caps=True, tint=(1, 1, 1)): m.tube(P, r, mat, sides, bump=bump, uvs=uvs, lobes=lobes, caps=caps, tint=tint)

def outer():
    objs = []
    for k in range(len(edges)):
        z0, z1 = edges[k], (edges[k + 1] if k + 1 < len(edges) else 1440); ops = openings(k) if k < len(edges) - 1 else []; r_ref = float(rout(z0)) if k else 141.
        m = Mesh(); f = Mesh(); 
        if k == 0: rows = np.r_[np.linspace(0, 66, 40, endpoint=False), np.linspace(66, 180.6, 26)] / 180.6; shell(m, Rout, z0, z1, ops, 640, rows, 'M_Bark', 120, r_ref, skirt=.6); shell(f, Rout, z0, z1, ops, 150, np.r_[np.linspace(0, 60, 9, endpoint=False), np.linspace(60, 180.6, 8)] / 180.6, 'M_Bark', 120, r_ref)
        else: n = int((z1 - z0) / 5) + 1; shell(m, Rout, z0, z1, ops, 300, np.linspace(0, 1, n + 1), 'M_Bark', 120, r_ref); shell(f, Rout, z0, z1, ops, 96, np.linspace(0, 1, max(int((z1 - z0) / 16), 2) + 1), 'M_Bark', 120, r_ref)
        c = Mesh(); shell(c, Rout, z0, z1, ops, 72, np.linspace(0, 1, 5), 'x', 1, r_ref, col=True)
        for i, (a, hw, h) in enumerate(ops):
            th, z, ro, ri_ = jamb(m, a, hw, h, z0, r_ref, Rout, Rin); jamb(c, a, hw, h, z0, r_ref, Rout, Rin, col=True); big = 1.5 if k == 0 else .5; frame(m, th, z, ro + big * .2, big, seed=i, strands=4 if k == 0 else 3); frame(m, th, z, ri_ - big * .1, big * .75, seed=i + 2)
            if k == 0:
                for sg in (-1, 1): aa = a + sg * (hw + 1.6) / 141; r0 = 143.6; [m.at(), m.add(*banner(math.cos(aa) * (r0 + .6), math.sin(aa) * (r0 + .6), 116.5, a, 2.3, 7.2, 1 if i == 2 else 0))]
        objs = [to_object(f'batang_luar_{k}_LOD0', m), to_object(f'batang_luar_{k}_LOD1', f), to_object(f'batang_luar_{k}_COL', c, col=True)]; export(f'batang_luar_{k}', objs)
def banner(x, y, z, yaw, w, h, purple=0):
    n = 7; c, s = math.cos(yaw), math.sin(yaw); V, N, UV, F = [], [], [], []
    for i in range(n):
        for j in (0, 1): t = i / (n - 1); u = (j - .5) * w; b = .12 * math.sin(t * 4); V.append([x + c * b - s * u, y + s * b + c * u, z - h * t]); N.append([c, s, .1]); UV.append([(j * .98 + .01 + purple) / 2, 1 - t])
    for i in range(n - 1): a = 2 * i; F += [[a, a + 2, a + 1], [a + 1, a + 2, a + 3]]
    return V, N, UV, F, 'M_Banner'
PIL = [math.radians(S['phase']) + math.radians(22.5 + 45 * i) for i in range(8)]
def inner():
    for k in range(len(edges) - 1):
        z0, z1 = edges[k], edges[k + 1]; ops = openings(k); r_ref = float(rout(z0)) if k else 141.; m, f, c = Mesh(), Mesh(), Mesh(); n = int((z1 - z0) / 4)
        shell(m, Rin, z0, z1, ops, 216, np.linspace(0, 1, n + 1), 'M_InnerBark', 110, r_ref, flip=True, tint=(.92, .86, .78)); shell(f, Rin, z0, z1, ops, 72, np.linspace(0, 1, max(n // 5, 2) + 1), 'M_InnerBark', 110, r_ref, flip=True, tint=(.8, .75, .68)); shell(c, Rin, z0, z1, ops, 72, np.linspace(0, 1, max(int((z1 - z0) / 30), 2) + 1), 'x', 1, r_ref, flip=True, col=True)
        for h in W['helix']:
            p = np.array(h['pts']); i0 = int(np.argmax(p[:, 2] >= z0 - 1e-6)) if k else 0; i1 = int(np.argmax(p[:, 2] >= z1 - 1e-6)) if p[-1, 2] >= z1 else len(p) - 1
            if k and p[-1, 2] <= z0 + .1: i0 = int(np.argmax(p[:, 2] >= z0 - 1e-6)); i1 = len(p) - 1
            q = p[i0:i1 + 1]
            if len(q) < 3: continue
            nn = np.c_[-np.cos(q[:, 3]), -np.sin(q[:, 3]), 0 * q[:, 0]]
            for me, st, th in ((m, 2, .3), (f, 6, .3), (c, 3, .3)): ix = np.unique(np.r_[np.arange(0, len(q), st), len(q) - 1]); me.deck(q[ix, :3], S['width'], 'M_Planks', th, nrm=nn[ix])
            ix = np.unique(np.r_[np.arange(0, len(q), 3), len(q) - 1]); 
            for o, r_ in ((1.75, .42), (-1.95, .2)): C = q[ix, :3] - nn[ix] * o * 1.0 - A(0, 0, .3 + r_ * .7); m.tube(C, r_, 'M_Bark', 7, bump=.12, uvs=1.7, caps=False)
            for j in range(6, len(q) - 4, 12): a = q[j]; d = -nn[j]; m.tube(spline([a[:3] + d * 2.6 - A(0, 0, 3.6), a[:3] + d * 1.2 - A(0, 0, 1.6), a[:3] - d * 1.7 - A(0, 0, .5)], 5), np.linspace(.32, .14, 5), 'M_Bark', 6, bump=.12, uvs=1.3, caps=False)
        rp = lambda z: .60 * (rin(z) - 5.2); top = min(z1, 1040)
        if z0 < 1040:
            for i, a in enumerate(PIL):
                zs = np.linspace(z0 - .5, top - .2, 12 if k else 26); tw = a + .10 * np.sin((zs - 100) / 46 + i) * np.sin(math.pi * (zs - z0) / (z1 - z0)); R = rp(zs); b = 3.0 * (rin(zs) / 113) ** .8 * (1 + .85 * np.exp(-(zs - z0) / 7) + .7 * np.exp(-(top - zs) / 6)); b = b * (.8 if k == 1 or k == 2 else 1); P = np.stack([np.cos(tw) * R, np.sin(tw) * R, zs], -1)
                limb(m, P, b, 14, 'M_Bark', 3.6, .13, lobes=6, caps=False); limb(c, P[::3] if k else P[::5], b[::3] if k else b[::5], 7, 'x', 1, 0, caps=False); limb(f, P[::3], b[::3], 6, 'M_Bark', 3.6, 0, caps=False)
                for q in range(2): ph = i + q * 2.1; m.tube(P + np.stack([np.cos(zs / 7 + ph) * b * 1.02, np.sin(zs / 7 + ph) * b * 1.02, 0 * zs], -1), .30 + .1 * q, 'M_Bark', 6, bump=.12, uvs=1.4, caps=False)
        for sx in (-1, 1):
            for d in range(4): a = d * math.pi / 2 + .78; x, y = sx * LF['offset'] + math.cos(a) * 2.3, math.sin(a) * 2.3; zs = np.linspace(z0, z1, 24); P = np.stack([x + .1 * np.sin(zs / 3 + d), y + .1 * np.cos(zs / 3 + d), zs], -1); m.tube(P, .11, 'M_Bark', 5, tint=(.7, .9, .5), uvs=.8, caps=False)
        if k == len(edges) - 2:
            for me, sg in ((m, 24), (c, 10), (f, 12)): me.lathe([(rin(z1) + 3, z1 - 1), (rin(z1) * .8, z1 + 10), (rin(z1) * .4, z1 + 17), (0, z1 + 19)], 'M_InnerBark' if me is not c else 'x', sg, flip=True, tint=(.8, .74, .66))
            for q in range(12): a = q * TAU / 12; m.tube([[math.cos(a) * rin(z1) * t, math.sin(a) * rin(z1) * t, z1 + 18 * (1 - t ** 2)] for t in np.linspace(1, .1, 8)], np.linspace(1.1, .4, 8), 'M_Bark', 7, bump=.12, uvs=2)
        if k == 0:
            m.disc(LF['offset'] + LF['radius'] + .3, 17, 100.05, 'M_Inlay', 64, uvmode='unit', tint=(1, 1, 1)); m.disc(0, LF['offset'] + LF['radius'] + .3, 100.05, 'M_Stone', 32); m.lathe([(17, 100.05), (17.3, 100.0), (17.35, 99.8)], 'M_Gold', 64)
            r = np.random.default_rng(3)
            for i in range(26):                      # akar dalam merambat dari dinding ke lantai
                a = TAU * i / 26 + r.uniform(-.06, .06)
                if min(abs(wrap(a - math.radians(e['angle']))) for e in T['entrances']) < .2 or min(abs(wrap(a - math.radians(S['phase'] + 180 * q))) for q in (0, 1)) < .22: continue
                x = np.linspace(0, 1, 9); R = 113 - 34 * x ** .8 * r.uniform(.6, 1.1); zz = 100 + 2.2 * (1 - x) ** 3 + .5 - 1.6 * x; b = a + .12 * np.sin(x * 4 + i); limb(m, np.stack([np.cos(b) * R, np.sin(b) * R, zz], -1), np.linspace(2.0, .35, 9) * r.uniform(.6, 1.1), 8, 'M_Bark', 2.6, .2)
        export(f'batang_dalam_{k}', [to_object(f'batang_dalam_{k}_LOD0', m), to_object(f'batang_dalam_{k}_LOD1', f), to_object(f'batang_dalam_{k}_COL', c, col=True)])

def levels():
    for li, l in enumerate(LV):
        z, rf, ri_, ro = l['z'], l['rf'], l['rin'], l['rout']; O = LF['opening']; hall = l['kind'] == 'hall'; m, f, c = Mesh(), Mesh(), Mesh()
        for me, sg in ((m, 96), (f, 32), (c, 36)):
            if hall and me is not c: me.disc(O, 40, z, 'M_Inlay', sg, uvmode='unit', rings=1); me.disc(40, rf, z, 'M_Stone', sg)
            else: me.disc(O, rf, z, 'M_Planks', sg, tint=(.95, .9, .85))
            me.disc(O, rf, z - .7, 'M_DarkWood', sg, down=True, tint=(1.5, 1.35, 1.2)); me.lathe([(rf, z - .7), (rf + .02, z)], 'M_Wood', sg); me.lathe([(O, z - .7), (O, z)], 'M_Wood', sg, flip=True)
        for r_, t_ in ((O, .3), (rf - .1, .34), ((O + rf) / 2, .4)): m.tube([[r_ * math.cos(a), r_ * math.sin(a), z - .62 - t_ * .5] for a in np.linspace(0, TAU, 65)], t_, 'M_Bark', 7, bump=.08, uvs=1.7, caps=False)
        for i in range(24): a = TAU * i / 24; m.tube([[r_ * math.cos(a), r_ * math.sin(a), z - .95 - .7 * math.sin((r_ - O) / (rf - O) * math.pi)] for r_ in np.linspace(O, rf, 6)], .34, 'M_Bark', 6, bump=.1, uvs=1.5, caps=False)
        for me in (m, f, c):
            for sx in (-1, 1): me.deck([[sx * O, 0, z], [sx * (LF['offset'] + LF['radius']), 0, z]], 3.4, 'M_Planks', .3)
        for d in l['doors']:
            cs, sn = math.cos(d), math.sin(d)
            for me in (m, f, c): me.deck([[cs * (rf - .15), sn * (rf - .15), z + .004], [cs * (ri_ + 1.6), sn * (ri_ + 1.6), z + .004]], 5.4, 'M_Planks', .4)
            for sg in (-1, 1): m.tube(spline([[cs * (ri_ + .6) - sn * sg * 1.6, sn * (ri_ + .6) + cs * sg * 1.6, z - 5], [cs * (ri_ - 2) - sn * sg * 1.8, sn * (ri_ - 2) + cs * sg * 1.8, z - 2], [cs * rf - sn * sg * 2.2, sn * rf + cs * sg * 2.2, z - .6]], 7), np.linspace(.6, .25, 7), 'M_Bark', 7, bump=.12, uvs=1.6)
            if hall:                                 # balkon setengah lingkaran
                cx, cy = cs * (ro + 4), sn * (ro + 4); R = 11.2
                for me, sg in ((m, 40), (f, 14), (c, 16)):
                    me.deck([[cs * (ri_ + 1.4), sn * (ri_ + 1.4), z], [cs * (ro + 1), sn * (ro + 1), z]], 6.6, 'M_Stone', .5); me.disc(0, R, z, 'M_Stone', sg, c=(cx, cy)); me.disc(0, R, z - .6, 'M_DarkWood', sg, c=(cx, cy), down=True); k = len(me.parts); me.lathe([(R, z - .6), (R + .15, z - .3), (R, z)], 'M_Gold' if me is not c else 'x', sg); me.parts[k][0][:, :2] += [cx, cy]
                for i in range(7): a = d + (i - 3) * .42; m.tube(spline([[cs * (ro - 3), sn * (ro - 3), z - 15], [cs * (ro + 2) + math.cos(a) * 2, sn * (ro + 2) + math.sin(a) * 2, z - 8], [cx + math.cos(a) * 9.6, cy + math.sin(a) * 9.6, z - .6]], 9), np.linspace(1.5, .4, 9), 'M_Bark', 8, bump=.14, uvs=2)
        if hall: hall_parts(m, c, l)
        export(f"tingkat-{l['id']}", [to_object(f"tingkat_{li}_LOD0", m), to_object(f"tingkat_{li}_LOD1", f), to_object(f"tingkat_{li}_COL", c, col=True)])
def hall_parts(m, c, l):
    z, rf, ri_ = l['z'], l['rf'], l['rin']; ax = l['landings'][0] + math.pi / 2; u, v = A(math.cos(ax), math.sin(ax), 0), A(-math.sin(ax), math.cos(ax), 0); o = A(0, 0, z); n = 14; H = 2.8
    for i in range(n):                               # tangga besar menuju buaian kelahiran
        r0 = 44 + i * .55; w = 26 - i * .5; h = H * (i + 1) / n; p = o + u * r0; m.beam(p + u * .4 - v * w / 2 + A(0, 0, h - .1), p + u * .4 + v * w / 2 + A(0, 0, h - .1), .82, .2, 'M_Stone', ch=.1)
        if i % 4 == 0: m.beam(p - v * w / 2 + A(0, 0, h + .01), p + v * w / 2 + A(0, 0, h + .01), .05, .03, 'M_Gold')
    rt, rb = 44 + n * .55, rf - .6; m.at(); q = [o + u * rt - v * 19 + A(0, 0, H), o + u * rt + v * 19 + A(0, 0, H), o + u * rb + v * 17 + A(0, 0, H), o + u * rb - v * 17 + A(0, 0, H)]
    for me, mt in ((m, 'M_Stone'), (c, 'x')):
        me.quad(q, mt, [[0, 0], [12, 0], [12, 5], [0, 5]], n=A(0, 0, 1)); me.quad([o + u * 43.8 - v * 13, o + u * 43.8 + v * 13, o + u * rt + v * 13 + A(0, 0, H), o + u * rt - v * 13 + A(0, 0, H)], mt if me is c else 'M_DarkWood', n=A(0, 0, 1)) if me is c else None
        for sg in (-1, 1): e = [o + u * rt + v * sg * 9.7, o + u * rt + v * sg * 19, o + u * rt + v * sg * 19 + A(0, 0, H), o + u * rt + v * sg * 9.7 + A(0, 0, H)]; me.quad(e if sg < 0 else e[::-1], mt, [[0, 0], [3, 0], [3, 1], [0, 1]], n=-u); e = [o + u * rt + v * sg * 19, o + u * rb + v * sg * 17, o + u * rb + v * sg * 17 + A(0, 0, H), o + u * rt + v * sg * 19 + A(0, 0, H)]; me.quad(e, mt, [[0, 0], [5, 0], [5, 1], [0, 1]], n=v * sg)
    for sg in (-1, 1):
        a_, b_ = o + u * 43.6 + v * sg * 13.4 + A(0, 0, .3), o + u * (rt + .3) + v * sg * 9.9 + A(0, 0, H + .3); m.beam(a_, b_, .7, .8, 'M_Stone'); m.beam(a_ + A(0, 0, .42), b_ + A(0, 0, .42), .5, .06, 'M_Gold'); c.beam(a_, b_, .7, 1.4, 'x')
        m.lathe([(0, 1.5), (.5, 1.35), (.95, 1.0), (.8, .9), (.55, .5), (.7, 0)][::-1], 'M_Stone', 16); m.parts[-1][0].__iadd__(o + u * 42.6 + v * sg * 14.4)
    pc = o + u * 61 + A(0, 0, H); r = np.random.default_rng(7)
    for i in range(11):                              # kipas akar di belakang buaian
        s_ = (i - 5) / 5; hh = 27 - 9 * abs(s_) ** 1.5; P = spline([pc + v * s_ * 6 - u * 1.2 - A(0, 0, .3), pc + v * s_ * 5 + u * .5 + A(0, 0, 4), pc + v * (s_ * 8.5 + .8 * math.sin(i)) + u * 4 + A(0, 0, hh * .5), pc + v * s_ * 6.2 + u * 6 + A(0, 0, hh * .78), pc + v * s_ * 12 + u * 7.5 + A(0, 0, hh)], 22); limb(m, P, np.linspace(1.15, .3, 22), 10, 'M_InnerBark', 2.6, .13, lobes=4, tint=(1.1, 1, .9)); m.tube(P + v * .4 * np.sin(np.linspace(0, 12, 22))[:, None] + A(0, 0, .2), .13, 'M_Gold', 5, caps=False) if i % 5 == 0 else None
    k = len(m.parts); m.lathe([(0, .8), (.9, .95), (1.5, 1.8), (1.45, 2.7), (.95, 3.6), (.35, 4.4), (0, 4.9)], 'M_Pod', 20)
    for i in range(9):
        a = TAU * i / 9; P = []; 
        for t in np.linspace(0, 1, 9): b = a + 1.3 * t; rr = 1.62 * math.sin(math.pi * (.12 + .80 * t)) ** .8 + .06; P.append([rr * math.cos(b), rr * math.sin(b), .3 + 4.7 * t])
        m.tube(P, np.linspace(.24, .07, 9), 'M_InnerBark', 7, bump=.12, uvs=1.2, tint=(1.1, 1, .85))
    for i in range(14): a = TAU * i / 14; m.tube(spline([[1.4 * math.cos(a), 1.4 * math.sin(a), 1.0], [2.3 * math.cos(a + .2), 2.3 * math.sin(a + .2), .35], [r.uniform(3.2, 4.4) * math.cos(a + .1), 3.6 * math.sin(a + .1), -.1]], 7), np.linspace(.3, .1, 7), 'M_InnerBark', 7, bump=.15, uvs=1.2)
    for p in m.parts[k:]: p[0].__iadd__(pc - u * 2)
    c.tube([pc - u * 2 - A(0, 0, .5), pc - u * 2 + A(0, 0, 4.5)], 1.8, 'x', 8)
    rw = ri_ - .25; w, h0, h1 = 13, 4.5, 22; g = gothic(2, h1 - h0, 12); pt = lambda y, zz, dr=0: [math.cos(ax + y * w / 2 / ri_) * (rw - dr), math.sin(ax + y * w / 2 / ri_) * (rw - dr), z + h0 + zz]
    V = np.array([pt(y, q_) for y, q_ in g]); uv = np.c_[g[:, 0] * .5 + .5, g[:, 1] / (h1 - h0)]; m.add(V, np.tile(-u, (len(V), 1)), uv, [[0, i + 1, i] for i in range(1, len(V) - 1)], 'M_Glass'); m.tube([pt(y * 1.03, q_, .1) for y, q_ in g] , .42, 'M_InnerBark', 8, bump=.1, uvs=1.6, tint=(1.1, 1, .85)); m.tube([pt(y * .94, q_ * .97 + .15, .3) for y, q_ in g], .09, 'M_Gold', 6)
    for i, a in enumerate(PIL):                      # panji dan lentera gantung pada pilar
        R = .60 * (rin(z) - 5.2); x, y = math.cos(a) * (R - 3.2), math.sin(a) * (R - 3.2); m.add(*banner(x, y, z + 15, a + math.pi, 2.2, 7.4)); m.beam([x - math.sin(a) * 1.3, y + math.cos(a) * 1.3, z + 15.05], [x + math.sin(a) * 1.3, y - math.cos(a) * 1.3, z + 15.05], .12, mat='M_Gold')
        b = a + math.pi / 8; R2 = 30; x, y = math.cos(b) * R2, math.sin(b) * R2; hz = z + 9.5; m.tube([[x, y, hz + 1.6], [x, y, z + 40]], .035, 'M_Gold', 4, caps=False); q = len(m.parts); s_ = 3.2
        m.lathe([(.02, -.5), (.26, -.4), (.36, .0), (.3, .32), (.1, .5)], 'M_Lantern', 8); m.lathe([(.44, .34), (.2, .55), (.07, .95), (0, 1.3)], 'M_Gold', 8); m.lathe([(0, -.9), (.08, -.7), (.3, -.45), (.3, -.38)], 'M_Gold', 8); [m.tube([[.33 * math.cos(e), .33 * math.sin(e), -.42], [.41 * math.cos(e), .41 * math.sin(e), .02], [.4 * math.cos(e), .4 * math.sin(e), .36]], .022, 'M_Gold', 4, caps=False) for e in np.arange(8) * TAU / 8]
        for p in m.parts[q:]: p[0].__imul__(1.35); p[0].__iadd__(A(x, y, hz))
    for i in range(16):                              # rusuk kubah pada tinggi +455
        a = TAU * (i + .5) / 16; R = .60 * (rin(z) - 5.2); P = [[math.cos(a) * (R + 14 - (R + 14 - 15) * t), math.sin(a) * (R + 14 - (R + 14 - 15) * t), z + 26 + 18 * math.sin(t * math.pi / 2)] for t in np.linspace(0, 1, 12)]; m.tube(P, np.linspace(.9, .35, 12), 'M_InnerBark', 8, bump=.12, uvs=2, tint=(1.05, .95, .85))
    for R, zz in ((15, z + 44), (26, z + 41.5)): m.tube([[R * math.cos(a), R * math.sin(a), zz + .5 * math.sin(a * 8)] for a in np.linspace(0, TAU, 65)], .5, 'M_InnerBark', 7, bump=.1, uvs=1.6, caps=False)

def branches():
    far = Mesh(); fr = []
    for l in LV:
        for bi, b in enumerate(l['branches']):
            p = np.array(b['p']); C, rad = p[:, :3], p[:, 3]; m, f, c = Mesh(), Mesh(), Mesh(); ax = C - A(0, 0, 1) * (rad * .96 + .35)[:, None]; n = len(C); ext = ax[-1] + (ax[-1] - ax[-6]) / 10 * np.array([[8], [18], [30]]) + A(0, 0, 1) * np.array([[1.5], [5], [11]]); AX = np.vstack([ax, ext]); RD = np.r_[rad, rad[-1] * .75, rad[-1] * .4, .25]
            ix = np.unique(np.r_[np.arange(0, n, 2), np.arange(n, n + 3)]); limb(m, AX[ix], RD[ix], 18, 'M_Bark', 4.2, .13, lobes=7); m.deck(C, 3.6, 'M_Planks', .22); f.deck(C[::3], 3.6, 'M_Planks', .22); c.deck(C[::2], 3.6, 'M_Planks', .22); c.disc
            i2 = np.unique(np.r_[np.arange(0, n, 6), np.arange(n - 1, n + 3)]); limb(f, AX[i2], RD[i2], 9, 'M_Bark', 4.2, 0); limb(far, AX[i2[::2]], RD[i2[::2]], 7, 'M_Bark', 4.2, 0); limb(c, AX[i2], RD[i2], 8, 'x', 1, 0)
            r = np.random.default_rng(bi + l['z']); t = unit(np.gradient(C, axis=0) * [1, 1, 0]); nn = np.c_[-t[:, 1], t[:, 0], 0 * t[:, 0]]
            for j in range(8, n - 3, 3):                # balok penyangga dek
                h = rad[j] * .5 + .5; [m.tube([C[j] + nn[j] * sg * 1.6 - A(0, 0, .2), C[j] + nn[j] * sg * min(1.3, rad[j] * .5) - A(0, 0, h)], .13, 'M_Bark', 5, uvs=.8, caps=False) for sg in (-1, 1)]
            for j in range(12, n - 2, 7):               # ranting samping
                sg = 1 if (j // 7) % 2 else -1; d = nn[j] * sg + t[j] * .5; ln = r.uniform(16, 30); s0 = ax[j] + nn[j] * sg * rad[j] * .6; Q = spline([s0, s0 + d * ln * .4 - A(0, 0, 2 + rad[j] * .4), s0 + d * ln * .75 - A(0, 0, r.uniform(1, 4)), s0 + d * ln + A(0, 0, r.uniform(-2, 5))], 8); limb(m, Q, np.linspace(rad[j] * .32, .2, 8), 8, 'M_Bark', 2.6, .14); limb(f, Q[::3], np.linspace(rad[j] * .32, .2, 3), 5, 'M_Bark', 2.6, 0)
            export(f"{b['zone']}", [to_object(f"dahan_{l['z']}_{bi}_LOD0", m), to_object(f"dahan_{l['z']}_{bi}_LOD1", f), to_object(f"dahan_{l['z']}_{bi}_COL", c, col=True)])
        if l['bridges']:
            m, c = Mesh(), Mesh()
            for a, b in l['bridges']:
                a, b = np.array(a), np.array(b); t = np.linspace(0, 1, 61); D = np.linalg.norm(b - a); P = a + (b - a) * t[:, None]; P[:, 2] -= D * .045 * 4 * t * (1 - t); v = unit((b - a) * [1, 1, 0]); nn = A(-v[1], v[0], 0); m.deck(P, 2.5, 'M_Planks', .1); c.deck(P[::3], 2.5, 'x' if 0 else 'M_Planks', .1); [m.tube(P + nn * sg * 1.2 - A(0, 0, .14), .07, 'M_Cloth', 5, tint=(.62, .5, .34), caps=False) for sg in (-1, 1)]
            export(f"jembatan-gantung-{l['z']}", [to_object(f"jembatan_{l['z']}_LOD0", m), to_object(f"jembatan_{l['z']}_COL", c, col=True)])
    export('dahan_jauh', [to_object('dahan_jauh_LOD0', far)])

def roots():
    cells = {}
    for i, q in enumerate(W['roots']):
        p = np.array(q)
        if p[:, 3].max() > 6: k0 = np.hypot(p[:, 0], p[:, 1]); p = p[np.argmax(k0 > 121):]      # pangkal berhenti di tebal dinding, tidak menembus ruang dalam
        P, r = p[:, :3], p[:, 3]; n = len(P); big = r.max() > 6; rng = np.random.default_rng(i); step = 15
        for s in range(0, n - 1, step):
            e = min(s + step, n - 1); sl = slice(s, e + 1); c = P[(s + e) // 2]; key = (int((c[0] + 800) // 400), int((c[1] + 800) // 400)); key = tuple(np.clip(key, 0, 3)); m, f, k = cells.setdefault(key, (Mesh(), Mesh(), Mesh()))
            # frame kontinu antar potongan: pakai kisi pada sumbu dengan rujukan z
            for me, sd, bump, st in ((m, 18 if big else 9, .15, 1), (f, 8 if big else 5, 0, 3), (k, 8 if big else 6, 0, 2)): root_piece(me, P, r, s, e, sd, bump, st, 'x' if me is k else 'M_Bark', big)
        if big:
            for q2 in range(3):                         # untai akar kecil membelit
                ph = q2 * 2.1; t = np.arange(n); g = unit(np.gradient(P, axis=0)); sd = unit(np.cross(g, A(0, 0, 1))); up = np.cross(sd, g); O = P + (sd * np.cos(t * .16 + ph)[:, None] + up * np.sin(t * .16 + ph)[:, None]) * (r * 1.02)[:, None]
                for s in range(0, n - 1, step): e = min(s + step, n - 1); c = P[(s + e) // 2]; key = tuple(np.clip((int((c[0] + 800) // 400), int((c[1] + 800) // 400)), 0, 3)); cells[key][0].tube(O[s:e + 1], np.clip(r[s:e + 1] * .13, .12, 1.3), 'M_Bark', 6, uvs=1.6, caps=False)
    for (x, y), (m, f, c) in cells.items(): export(f'akar_{x}_{y}', [to_object(f'akar_{x}_{y}_LOD0', m), to_object(f'akar_{x}_{y}_LOD1', f), to_object(f'akar_{x}_{y}_COL', c, col=True)])
def root_piece(m, P, r, s, e, sides, bump, st, mat, big):
    g = unit(np.gradient(P, axis=0)); sd = unit(np.cross(g, A(0, 0, 1))); up = np.cross(sd, g); ix = np.unique(np.r_[np.arange(s, e + 1, st), e]); a = np.linspace(0, TAU, sides + 1); L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; D = np.cos(a)[:, None, None] * sd[ix][None] + np.sin(a)[:, None, None] * up[ix][None]; R = np.broadcast_to(r[ix], (sides + 1, len(ix))).copy()
    if big: R = R * (.9 + .2 * np.abs(np.sin(a[:, None] * 3.5 + L_[ix][None] * .03)))
    if bump: q = P[ix][None] + D * R[..., None]; b = fbm3(q / (r[ix] * 1.1 + .4)[None, :, None], 3); b[-1] = b[0]; R = R * (1 + bump * b)
    ts = 4.4 if big else 1.8; rep = max(2, round(TAU * r.max() * .6 / ts)); UV = np.stack([np.broadcast_to((a / TAU * rep)[:, None], R.shape), np.broadcast_to(L_[ix][None] / ts, R.shape)], -1); ao = np.clip(.8 + .35 * np.sin(a), .5, 1.08)[:, None, None] * np.ones((sides + 1, len(ix), 3)); m.grid(P[ix][None] + D * R[..., None], UV, mat, ao.reshape(-1, 3), closed_u=True, flip=False)

def crown():
    r = np.random.default_rng(77); m = Mesh(); tips = []
    for k in range(20):
        a = TAU * k / 20 + r.uniform(-.1, .1); z0 = [690, 860, 990, 1100][k % 4] + r.uniform(-20, 20); R = [690, 600, 480, 330][k % 4] * r.uniform(.92, 1.06); z1 = [1010, 1130, 1230, 1340][k % 4]; c, s = math.cos(a), math.sin(a); b = a + r.uniform(-.16, .16); c2, s2 = math.cos(b), math.sin(b); r0 = float(rout(z0)); P = spline([[c * r0 * .5, s * r0 * .5, z0 - 34], [c * r0 * 1.2, s * r0 * 1.2, z0 + 12], [c2 * R * .42, s2 * R * .42, z0 + (z1 - z0) * .52], [c2 * R * .75, s2 * R * .75, z1 - 25], [c * R, s * R, z1]], 15); rad = np.linspace([27, 21, 16, 11][k % 4], 2, 15) ** 1.0; limb(m, P, rad, 12, 'M_Bark', 13, .12, lobes=6); tips.append(P[-1])
        for q in (6, 8, 10, 12):
            for sg in (-1, 1): p = P[q]; t = unit(P[q + 1] - P[q - 1]); n = A(-t[1], t[0], 0) * sg; ln = r.uniform(90, 190) * (1 - (q - 6) * .08); Q = spline([p, p + (t * .5 + n * .4) * ln * .45 + A(0, 0, ln * .14), p + (t * .55 + n * .8) * ln + A(0, 0, ln * .34)], 7); limb(m, Q, np.linspace(rad[q] * .55, 1., 7), 7, 'M_Bark', 9, .1); tips += [Q[-1], Q[4]]
    limb(m, [[0, 0, 1300], [6, 4, 1380], [0, 0, 1432]], [22, 12, 3], 10, 'M_Bark', 9, .1); export('tajuk', [to_object('tajuk_LOD0', m)])
    top = lambda q: 1450 - 330 * np.clip(q / 730, 0, 1) ** 2.3; pf = []
    for i in range(3000):
        q = 730 * math.sqrt(r.uniform(.004, 1)); a = r.uniform(0, TAU); s_ = r.uniform(52, 98) * (1 - .30 * q / 730); z = top(q) - s_ * .55 + r.uniform(-14, 8); x, y = q * math.cos(a), q * math.sin(a)
        if all((x - o[0]) ** 2 + (y - o[1]) ** 2 + ((z - o[2]) * 1.4) ** 2 > (.56 * (s_ + o[3])) ** 2 for o in pf): pf.append((x, y, z, s_))
    n1 = len(pf)
    for i in range(1500):                              # lapis bawah menempel pada ujung dahan besar
        t = tips[int(r.integers(len(tips)))]; s_ = r.uniform(38, 66); x, y, z = t + r.normal(size=3) * A(42, 42, 12); q = math.hypot(x, y)
        if z > top(q) - s_ * .4 or q > 745 or q < 90: continue
        if q < 235 and 1015 < z + s_ and z - s_ * .4 < 1085: continue
        if all((x - o[0]) ** 2 + (y - o[1]) ** 2 + ((z - o[2]) * 1.4) ** 2 > (.60 * (s_ + o[3])) ** 2 for o in pf[n1:]): pf.append((x, y, z, s_))
    json.dump([[round(float(v), 1) for v in p] + [round(r.uniform(0, 6.28), 2), round(r.uniform(.82, 1.14), 2)] for p in pf], open(os.path.join(ROOT, 'public/world/crown.json'), 'w'), separators=(',', ':')); print('GLB puff', n1, len(pf) - n1)
if __name__ == '__main__':
    for p in sys.argv[1:]: reset(); globals()[p](); save_blend('yggdrasil_' + p)

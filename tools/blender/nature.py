"""Pohon (5 jenis x 2 LOD), semak, pakis, bunga, sulur, gumpal kanopi, batu pindaian. Argumen: folder sumber pindaian batu."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
def cell(cx, cy, n=2, pad=.004): return cx / n + pad, 1 - (cy + 1) / n + pad, (cx + 1) / n - pad, 1 - cy / n - pad
def card(m, c, nrm, upv, sx, sy, uv, mat, tint, shn, base=False):
    x = unit(np.cross(upv, nrm)); y = unit(np.cross(nrm, x)); u0, v0, u1, v1 = uv; o = 0 if base else -.5
    P = [c + x * sx * a + y * sy * b for a, b in ((-.5, o), (.5, o), (.5, o + 1), (-.5, o + 1))]; m.add(P, shn if np.ndim(shn) == 2 else np.tile(shn, (4, 1)), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [[0, 1, 2], [0, 2, 3]], mat, tint)
PU = lambda cx, cy, w=1, h=1: (cx / 4 + .003, 1 - (cy + h) / 4 + .003, (cx + w) / 4 - .003, 1 - cy / 4 - .003)
def blade(m, a, ln, w, uv, rise, droop, tint, seg=4, tw=0., base=0.):
    d = A(math.cos(a), math.sin(a), 0); sd = A(-d[1], d[0], 0); t = np.linspace(0, 1, seg + 1); x = ln * (np.sin(t * droop) / max(droop, .01)) * math.cos(rise) + base; z = ln * (t * math.sin(rise) - droop * .42 * t ** 2.2); C = d * x[:, None]; C[:, 2] = z
    tg = unit(np.gradient(C, axis=0)); nr = unit(np.cross(tg, sd) * 1.) ; nr = np.where(nr[:, 2:] < 0, -nr, nr); s2 = sd + nr * tw; u0, v0, u1, v1 = uv; sh = np.clip(.45 + .75 * t, 0, 1.1)
    P = np.stack([C - s2 * w / 2, C + s2 * w / 2]); UV = np.stack([np.c_[np.full(seg + 1, u0), v0 + (v1 - v0) * t], np.c_[np.full(seg + 1, u1), v0 + (v1 - v0) * t]]); N = np.stack([unit(nr + A(0, 0, .6))] * 2); m.grid(P, UV, 'M_Plants', np.stack([sh[:, None] * np.array(tint)] * 2).reshape(-1, 3), N=N, flip=True)
def fern(m, l):
    r = np.random.default_rng(2); n = 9 if not l else 5
    for k in range(n): blade(m, 2 * math.pi * k / n + r.uniform(-.2, .2), r.uniform(.8, 1.15), .40, PU(k % 2, 0, 1, 2), r.uniform(.75, 1.05), r.uniform(1.1, 1.6), (1, 1, 1), 5 if not l else 2, r.uniform(-.2, .2))
def broad(m, l):
    r = np.random.default_rng(4); n = 8 if not l else 5
    for k in range(n): blade(m, 2.4 * k, r.uniform(.42, .68), .26, PU(2, 0, 1, 2), r.uniform(.7, 1.25), r.uniform(.8, 1.3), np.ones(3) * r.uniform(.85, 1.1), 4 if not l else 2, r.uniform(-.25, .25))
def grass(m, l):
    for k in range(3 if not l else 2):
        a = math.pi * k / 3 + .3; n = A(-math.sin(a), math.cos(a), 0); u = PU(k % 3, 2); c = A(math.cos(a + 1.5) * .05, math.sin(a + 1.5) * .05, -.02); x = A(math.cos(a), math.sin(a), 0); P = [c - x * .34, c + x * .34, c + x * .38 + A(0, 0, .5) + n * .06, c - x * .38 + A(0, 0, .5) + n * .06]; m.add(P, np.tile([0, 0, 1.], (4, 1)) + np.array([n * .1] * 4), [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]], [[0, 1, 2], [0, 2, 3]], 'M_Plants', [[.42] * 3, [.42] * 3, [1.05] * 3, [1.05] * 3])
def bush(m, l):
    r = np.random.default_rng(6)
    for k in range(26 if not l else 9):
        d = unit(r.normal(size=3) * A(1, 1, .7) + A(0, 0, .45)); p = d * A(.75, .75, .62) * r.uniform(.45, 1) + A(0, 0, .25); s_ = r.uniform(.8, 1.15) * (1 if not l else 1.6); ao = .5 + .55 * np.clip(p[2], 0, 1); card(m, p, unit(d + r.normal(size=3) * .5), unit(d + A(0, 0, .8)), s_, s_, PU(3, 3) if k % 3 else PU(3, 1), 'M_Plants', (ao, ao, ao), unit(d + A(0, 0, .4)))
def flowers(m, l, cellx=0, tint=(1, 1, 1)):
    r = np.random.default_rng(8 + cellx)
    for k in range(5): blade(m, 1.3 * k, r.uniform(.2, .34), .12, PU(2, 0, 1, 2), 1.0, 1., (1.0, 1.0, 1.0), 2)
    for k in range(7 if not l else 4):
        a, q = r.uniform(0, 6.28), r.uniform(.05, .3); p = A(q * math.cos(a), q * math.sin(a), r.uniform(.2, .42)); n = unit(A(math.cos(a) * .5, math.sin(a) * .5, 1)); s_ = r.uniform(.1, .15); card(m, p, n, A(1, 0, 0), s_, s_, PU(cellx, 3), 'M_Plants', tint, n); u = PU(0, 2); card(m, p - A(0, 0, p[2]), A(math.sin(a), math.cos(a), 0), A(0, 0, 1), .012, p[2], (.31, .55, .312, .6), 'M_Plants', (.6, .7, .4), A(0, 0, 1), base=True)
def wisteria(m, l):
    bush(m, l); r = np.random.default_rng(3)
    for k in range(18 if not l else 7): d = unit(r.normal(size=3) * A(1, 1, .5) + A(0, 0, .5)); p = d * A(.95, .95, .85) + A(0, 0, .35); card(m, p, unit(d * A(1, 1, .2)), A(0, 0, 1), .34, .5, PU(2, 3), 'M_Plants', (1.1, 1.1, 1.15), unit(d + A(0, 0, .5)))
def spray(m, l):
    r = np.random.default_rng(12)
    for k in range(44 if not l else 14): d = unit(r.normal(size=3)); q = r.uniform(.35, 1); p = d * q * A(4.2, 4.2, 2.6); s_ = r.uniform(2.6, 3.8) * (1 if not l else 1.7); ao = np.clip(.42 + .5 * q + .2 * d[2], .3, 1.1); card(m, p, unit(d + r.normal(size=3) * .6), unit(r.normal(size=3)), s_, s_, cell(*[(0, 0), (1, 0)][k % 2]), 'M_Leaves', (ao, ao, ao), unit(d + A(0, 0, .4)))
def ivy(m, l):
    n = 7 if not l else 3; m_ = 6 if not l else 3
    for q in range(2 if not l else 1):
        x = np.linspace(-1.5, 1.5, m_); z = np.linspace(0, -6, n); P = np.stack([np.stack([.35 * np.sin(x * 1.7 + q * 2) + q * .28 + 0 * z[j] for j in range(n)], 1) * np.linspace(1, .5, n), np.repeat(x[:, None], n, 1) * np.linspace(1, .72, n), np.repeat(z[None], m_, 0) * (1 - .25 * np.abs(np.sin(x * 2.3 + q))[:, None])], -1); UV = np.stack([np.repeat((x / 3 + .5)[:, None], n, 1), np.repeat((-z[::-1] / 6)[None], m_, 0)], -1); s_ = np.linspace(.75, 1.05, n)[None, :, None] * np.ones((m_, n, 3)); m.grid(P, UV, 'M_Ivy', s_.reshape(-1, 3), N=np.broadcast_to(A(.9, 0, .45), P.shape))
def puff(m, l):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4 if not l else 3, radius=1.); V = np.array([v.co for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
    d = V.copy(); wn = np.abs(noise3(d * 2.1 + 5)); wn2 = np.abs(noise3(d * 4.7 + 2)); h = 1 + .42 * (wn - .3) + .20 * (wn2 - .3) + (.09 * noise3(d * 10) if not l else 0); P = d * h[:, None] * A(1, 1, .62); P[:, 2] = np.where(P[:, 2] < -.18, -.18 + (P[:, 2] + .18) * .35, P[:, 2])
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P); [np.add.at(N, F[:, k], fn) for k in range(3)]; N = unit(N); cav = np.clip(.62 + 1.25 * (wn - .22) + .5 * (wn2 - .25), .32, 1.15); ao = cav * np.clip(.6 + .5 * d[:, 2], .3, 1.08); q = np.clip(d[:, 2], -.45, 1); uv = d[:, :2] / (1 + q)[:, None] * 3.2; m.add(P * .95, N, uv, F, 'M_Canopy', np.c_[ao, ao, ao] * .82)
    r = np.random.default_rng(5)
    for k in range(470 if not l else 60):         # helai daun keluar dari gumpal agar siluet tidak licin
        i = int(r.integers(len(P)))
        if d[i, 2] < -.9: continue
        s_ = r.uniform(.15, .27) if not l else r.uniform(.34, .52); a_ = ao[i] * r.uniform(.85, 1.2); card(m, P[i] * r.uniform(.98, 1.07), unit(N[i] * .45 + r.normal(size=3) * .75), unit(N[i] + r.normal(size=3) * .7), s_, s_, cell(k % 2, 0), 'M_Leaves', np.ones(3) * a_, unit(N[i] + A(0, 0, .25)))
def planter(m, l, kind):
    # bak kayu hidup berisi lumut; jenis 0 pohon kecil, jenis 1 semak bunga
    r = np.random.default_rng(40 + kind); sg = 20 if not l else 9; m.lathe([(1.62, -.05), (1.9, .12), (1.78, .4), (1.92, .62), (1.84, .74), (1.66, .72), (1.6, .58)], 'M_DarkWood', sg, wob=.02 if not l else 0, tint=(1.5, 1.35, 1.15)); m.lathe([(1.62, .60), (1.1, .74), (0, .82)], 'M_Moss', 12 if not l else 7, tint=(.9, 1, .8))
    if not l: m.tube([[1.93 * math.cos(b), 1.93 * math.sin(b), .62 + .03 * math.sin(b * 5)] for b in np.linspace(0, TAU_, 33)], .06, 'M_Bark', 6, bump=.1, uvs=.8, caps=False)
    if kind == 0:
        T = spline([[0, 0, .6], [.12, .05, 1.7], [-.1, .1, 2.8], [.05, 0, 3.7]], 9 if not l else 4); m.tube(T, np.linspace(.2, .09, len(T)), 'M_Bark', 8 if not l else 5, bump=.15, uvs=.9, tint=(1.1, 1.05, .95))
        for k in range(5 if not l else 0): a = k * 2.4; d = A(math.cos(a), math.sin(a), 0); m.tube(spline([T[4] , T[5] + d * .5 + A(0, 0, .35), T[6] + d * 1.15 + A(0, 0, .8)], 6), np.linspace(.09, .03, 6), 'M_Bark', 5, uvs=.6)
        for k in range(70 if not l else 20): d = unit(r.normal(size=3)); q = r.uniform(.45, 1); p = A(0, 0, 4.3) + d * q * A(1.75, 1.75, 1.15); s_ = r.uniform(.95, 1.35) * (1 if not l else 1.75); ao = float(np.clip(.5 + .4 * q + .22 * d[2], .35, 1.1)); card(m, p, unit(d + r.normal(size=3) * .5), unit(r.normal(size=3)), s_, s_, cell(k % 2, 0), 'M_Leaves', (ao, ao, ao), unit(d + A(0, 0, .4)))
    n = (16, 5)[l] if kind == 0 else (30, 9)[l]
    for k in range(n):
        a = k * 2.4; q = 1.5 * math.sqrt((k + .5) / n); c = A(q * math.cos(a), q * math.sin(a), .72); s_ = r.uniform(.6, .95) * (1.25 if kind else 1) * (1 if not l else 1.6); u = PU(k % 3, 2) if k % 3 else PU(3, 3)
        for e in (0, 1.57): x = A(math.cos(a + e), math.sin(a + e), 0); card(m, c, A(-x[1], x[0], 0), A(0, 0, 1), s_, s_, u, 'M_Plants', (.9, .95, .85), A(.2 * math.cos(a), .2 * math.sin(a), 1.), base=True)
    for k in range((14, 5)[l] if kind == 0 else (46, 14)[l]): a = r.uniform(0, TAU_); q = 1.65 * math.sqrt(r.uniform(.05, 1)); p = A(q * math.cos(a), q * math.sin(a), .72 + r.uniform(.28, .62)); s_ = r.uniform(.13, .22) * (1 if not l else 1.6); card(m, p, unit(A(math.cos(a) * .7, math.sin(a) * .7, 1)), A(1, 0, .1), s_, s_, PU(k % 2, 3), 'M_Plants', (1, 1, 1), A(0, 0, 1))
TAU_ = 2 * math.pi
ALL = {'fern': fern, 'broad': broad, 'grass': grass, 'bush': bush, 'flower_white': lambda m, l: flowers(m, l, 0), 'flower_violet': lambda m, l: flowers(m, l, 1), 'wisteria': wisteria, 'spray': spray, 'ivy': ivy, 'puff': puff, 'planter_a': lambda m, l: planter(m, l, 0), 'planter_b': lambda m, l: planter(m, l, 1)}
if __name__ == '__main__':
    reset()
    for n, f in ALL.items():
        o = []
        for l in (0, 1): m = Mesh(); f(m, l); o.append(to_object(f'{n}_LOD{l}', m))
        if n.startswith('planter'): m = Mesh(); m.tube([[0, 0, -.1], [0, 0, .74]], 1.95, 'x', 10); o.append(to_object(f'{n}_COL', m, col=True))
        export(n, o)
    if len(sys.argv) > 1:
        for i, n in enumerate(['Rock-Formation-Mossy', 'Rock-Mossy-01', 'Rock-Mossy-02']):
            q = rock_import(f'{sys.argv[1]}/{n}.fbx'); v0 = q['LOD0'][0]; c = (v0.max(0) + v0.min(0)) / 2; c[2] = v0[:, 2].min(); k = 2 / np.ptp(v0, axis=0)[:2].max(); o = []
            for l, key in ((0, 'LOD0'), (1, 'LOD2')): v, nn, uv, f = q[key]; m = Mesh(); v = (v - c) * k * A(1, 1, 1.25); m.add(v - A(0, 0, .12), nn, uv, f, f'M_RockScan{i}'); o.append(to_object(f'rock_{i}_LOD{l}', m, .8 if not l else 0, .5))
            m = Mesh(); v, nn, uv, f = q['Collision']; m.add((v - c) * k * A(1, 1, 1.25) - A(0, 0, .12), v * 0 + 1, np.zeros((len(v), 2)), f, 'x'); o.append(to_object(f'rock_{i}_COL', m, col=True)); export(f'rock_{i}', o)
    save_blend('nature')

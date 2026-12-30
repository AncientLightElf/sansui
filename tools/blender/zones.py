"""Zona unik pada koordinat dunia: gerbang, portal, paviliun, jembatan, tebing, Dark Elf, sungai."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from props import lantern, LIV, G2, rail, crate, basket
from trunk import banner, limb
TAU = 2 * math.pi; AR = {a['id']: a for a in L['areas']}; PT = {p['id']: p for p in W['paths']}
def shift(m, k, d):
    for p in m.parts[k:]: p[0].__iadd__(A(*d))
def out(name, m, c, ao=1.2, f=None): export(name, [to_object(f'{name}_LOD0', m, ao, .8)] + ([to_object(f'{name}_LOD1', f)] if f else []) + [to_object(f'{name}_COL', c, col=True)])
def gate():
    a = AR['gerbang']; z = W['areaZ']['gerbang']; m, c = Mesh(), Mesh(); g = lambda w, h, n=15: gothic(w, h, n)
    for me in (m, c): me.at(a['x'], a['y'], z)
    # lengkung ganda kayu hidup, menghadap selatan (sumbu x)
    for w, h, r, y in ((7.6, 8.2, .3, 0), (6.5, 7.1, .2, .22), (6.5, 7.1, .2, -.22), (8.8, 9.6, .17, 0)):
        q = g(w, h); m.tube([[p[0], y + .1 * math.sin(i * .9), p[1] - .3] for i, p in enumerate(q)], r, 'M_Wood', 9, tint=LIV, bump=.06)
    for sg in (-1, 1):
        for k in range(4):                           # jalinan antara dua lengkung
            t = np.linspace(0, 1, 9); m.tube([[sg * (3.35 - .9 * (k + u) / 4 * 1.2 + .42 * math.sin(u * math.pi) * (1 if k % 2 else -1)), .1 * math.cos(u * 6), 3.9 + (k + u) * .98] for u in t], .075, 'M_Wood', 6, tint=LIV)
        x = sg * 4.75; m.lathe([(.75, -.4), (.72, .5), (.55, .75), (.5, 3.4), (.62, 3.7), (.5, 4.0), (.42, 5.2), (.6, 5.4), (.5, 5.7), (.12, 7.4), (0, 7.9)], 'M_Wood', 12, tint=LIV, wob=.03); shift(m, -1, (0, 0, 0)); m.parts[-1][0].__iadd__(A(x, 0, 0)); c.tube([[x, 0, -.4], [x, 0, 6]], .75, 'x', 8)
        for zz in (.72, 3.68, 5.4): m.tube([[x + (.68 if zz < 5 else .6) * math.cos(b), (.68 if zz < 5 else .6) * math.sin(b), zz] for b in np.linspace(0, TAU, 17)], .06, 'M_Gold', 5, caps=False)
        for k in range(5): b = TAU * k / 5; m.tube(spline([[x + 1.7 * math.cos(b), 1.7 * math.sin(b), -.3], [x + .9 * math.cos(b), .9 * math.sin(b), .3], [x + .6 * math.cos(b + .5), .6 * math.sin(b + .5), 1.8], [x + .52 * math.cos(b + 1.2), .52 * math.sin(b + 1.2), 3.5]], 9), np.linspace(.26, .08, 9), 'M_Bark', 7, bump=.15, uvs=1.2)
        for yy in (-1, 1): lantern(m, x - sg * .0, yy * .95, 2.5, 1.5); m.beam([x, yy * .4, 3.1], [x, yy * 1.05, 3.1], .07)
        xb = sg * 7.6; m.tube([[xb, 0, -.4], [xb + .05, 0, 2.5], [xb, 0, 5.4]], [.16, .13, .1], 'M_Wood', 8, tint=LIV); m.beam([xb - .9, 0, 5.1], [xb + .9, 0, 5.1], .1, mat='M_Gold'); [m.add(*banner(xb, yy * .08, 5.05, -math.pi / 2 if yy < 0 else math.pi / 2, 1.5, 3.9)) for yy in (-1, 1)]; m.lathe([(.0, 5.4), (.16, 5.5), (.05, 5.75), (0, 6.2)], 'M_Gold', 8); m.parts[-1][0].__iadd__(A(xb, 0, 0))
    k = len(m.parts); m.lathe([(0, -.55), (.3, 0), (0, .55)], 'M_Pod', 6); shift(m, k, (0, 0, 8.35)); m.tube([[.55 * math.cos(b) * .8, 0, 8.35 + .85 * math.sin(b)] for b in np.linspace(0, TAU, 21)], .07, 'M_Gold', 6)
    out('gerbang', m, c)
def portal():
    a = AR['portal']; z = W['areaZ']['portal']; m, c = Mesh(), Mesh(); yaw = math.atan2(-a['y'], -a['x']); r = np.random.default_rng(5)      # menghadap batang
    for me in (m, c): me.at(a['x'], a['y'], z, yaw)
    # gundukan akar: lapisan tabung melengkung membentuk terowongan
    for i in range(9):
        x = 1.5 - i * .95; q = gothic(6.2 + .7 * math.sin(i * 1.7) + (1.4 if i == 0 else 0), 6.6 + .5 * math.cos(i) + (.9 if i == 0 else 0), 13); rr = (.62 if i else .85) * r.uniform(.85, 1.15); P = np.array([[x + .35 * math.sin(j * .5 + i), p[0], p[1] - .5] for j, p in enumerate(q)]); m.tube(P, rr, 'M_Bark', 10, bump=.16, uvs=2.2, lobes=4); c.tube(P[::4], rr * 1.25, 'x', 6)
    for i in range(16):
        s_ = -1 if i % 2 else 1; t = i / 15; m.tube(spline([[2.2 - 9 * t + r.uniform(-.5, .5), s_ * 7.8, -.6], [1.5 - 8 * t, s_ * 5.2, 1.2], [1 - 7.4 * t, s_ * 4.1, 4.2], [.6 - 6.8 * t, s_ * 1.9, 7.2], [.4 - 6.4 * t, 0, 8.3]], 14), np.linspace(.85, .35, 14), 'M_Bark', 9, bump=.17, uvs=2)
    for i in range(12): b = TAU * i / 12; m.tube(spline([[-3 + 4.6 * math.cos(b), 4.6 * math.sin(b), 6.2], [-3 + 3.2 * math.cos(b + .5), 3.2 * math.sin(b + .5), 8.4], [-3 + 3.4 * math.cos(b + 1), 3.4 * math.sin(b + 1), 10.4]], 9), np.linspace(.6, .3, 9), 'M_Bark', 8, bump=.15, uvs=1.7)
    m.tube([[-3, 0, 7.4], [-3, 0, 10.4]], [3.1, 3.2], 'M_InnerBark', 18, bump=.05); m.disc(0, 4, 10.5, 'M_Planks', 28, c=(-3, 0)); k = len(m.parts); m.lathe([(0, 10.1), (3.9, 10.2), (4.1, 10.35), (4.0, 10.5)], 'M_DarkWood', 28)
    for i in range(6): b = TAU * (i + .5) / 6; m.tube(spline([[3.6 * math.cos(b), 3.6 * math.sin(b), 10.4], [3.4 * math.cos(b), 3.4 * math.sin(b), 12], [3.8 * math.cos(b), 3.8 * math.sin(b), 13.4]], 7), np.linspace(.2, .12, 7), 'M_Bark', 7, bump=.13, uvs=1)
    m.lathe([(5.2, 13.0), (4.6, 13.7), (2.8, 14.7), (1.1, 15.7), (.1, 16.9)], 'M_Shingle', 26, wob=.02, tint=(.95, 1.2, .8)); m.lathe([(5.2, 13.0), (0, 14.4)], 'M_DarkWood', 20, flip=True); 
    for i in range(18): b0, b1 = TAU * i / 18, TAU * (i + 1) / 18; [m.beam([3.85 * math.cos(b0), 3.85 * math.sin(b0), 10.5 + h], [3.85 * math.cos(b1), 3.85 * math.sin(b1), 10.5 + h], .08, tint=LIV) for h in (.5, 1.0)]; m.beam([3.85 * math.cos(b0), 3.85 * math.sin(b0), 10.4], [3.85 * math.cos(b0), 3.85 * math.sin(b0), 11.6], .08, tint=LIV)
    shift(m, k, m.M @ A(-3, 0, 0)); [m.add(*banner(2.55, s_ * 4.7, 6.4, 0, 1.6, 4.4)) for s_ in (-1, 1)]
    for s_ in (-1, 1): lantern(m, 3.0, s_ * 2.9, 3.4, 1.7)
    m.disc(0, 3.6, .06, 'M_Stone', 32, c=(-1.5, 0)); m.disc(3.6, 3.85, .09, 'M_Gold', 32, c=(-1.5, 0))
    ring = [[-4.2, 2.05 * math.cos(b), 3.0 + 2.55 * math.sin(b)] for b in np.linspace(0, TAU, 49)]; m.tube(ring, .28, 'M_InnerBark', 10, bump=.15, uvs=1.2, tint=(1.1, 1, .85)); m.tube([[p[0] + .22, p[1] * .93, 3 + (p[2] - 3) * .94] for p in ring], .06, 'M_Gold', 6)
    n = 40; V = [[-4.1, 0, 3]] + [[-4.1, 1.95 * math.cos(b), 3 + 2.42 * math.sin(b)] for b in np.linspace(0, TAU, n + 1)]; uv = [[.5, .5]] + [[.5 + .5 * math.cos(b), .5 + .5 * math.sin(b)] for b in np.linspace(0, TAU, n + 1)]; m.add(V, np.tile([1, 0, 0], (n + 2, 1)), uv, [[0, i, i + 1] for i in range(1, n + 1)], 'M_Portal'); c.quad([[-4.4, -3.2, -.5], [-4.4, 3.2, -.5], [-4.4, 3.2, 6], [-4.4, -3.2, 6]], 'x', two=True)
    m.at(); c.at(); out('portal', m, c, 1.6)
def paviliun():
    a = AR['paviliun']; z = W['areaZ']['paviliun']; m, c = Mesh(), Mesh(); cx, cy = a['x'] + 7, a['y'] + 12.5; fz = z + .55; r = np.random.default_rng(9)
    for me in (m, c): me.at(cx, cy, fz)
    R = 6.4; sq = lambda b: R / (abs(math.cos(b)) ** 4 + abs(math.sin(b)) ** 4) ** .25 * .86; n = 48; bs = np.linspace(0, TAU, n + 1); ring = np.array([[sq(b) * math.cos(b), sq(b) * math.sin(b), 0] for b in bs])
    P = np.stack([ring * 0, ring], 1); m.grid(P, P[..., :2] / 2.6, 'M_Planks', N=np.broadcast_to(A(0, 0, 1), P.shape), flip=True); c.grid(P[::3], P[::3][..., :2], 'x', flip=True); Q = np.stack([ring, ring * 1.01 - A(0, 0, .3), ring * .1 - A(0, 0, .35)], 1); m.grid(Q, np.stack([np.repeat(bs[:, None] * 3, 3, 1), np.tile([0, .3, 3], (n + 1, 1))], -1), 'M_DarkWood', tint=(1.3, 1.2, 1), flip=True)
    door = math.atan2(-1, -.15)                      # menghadap jalur di selatan
    for i in range(n):
        b = (bs[i] + bs[i + 1]) / 2
        if abs((b - door + math.pi) % TAU - math.pi) < .30: continue
        p, q = ring[i] * .97, ring[i + 1] * .97; c.quad([p, q, q + A(0, 0, 1.1), p + A(0, 0, 1.1)], 'x', two=True); m.tube([p + A(0, 0, 1.02), q + A(0, 0, 1.02)], .065, 'M_Wood', 7, tint=LIV, caps=False); m.tube([p + A(0, 0, .15), q + A(0, 0, .15)], .04, 'M_Wood', 5, tint=LIV, caps=False); m.tube([p, (p + q) / 2 + A(0, 0, .55), q + A(0, 0, 1.0)], .032, 'M_Bark', 5, uvs=.6, caps=False); m.tube([q, (p + q) / 2 + A(0, 0, .5), p + A(0, 0, 1.0)], .032, 'M_Bark', 5, uvs=.6, caps=False)
    for i in range(8):                               # tiang kayu hidup yang bercabang menopang atap
        b = TAU * (i + .5) / 8; e = A(math.cos(b), math.sin(b), 0); s_ = sq(b) * .93; t = A(-math.sin(b), math.cos(b), 0); m.tube(spline([e * s_ - A(0, 0, .3), e * s_ * .98 + A(0, 0, 1.3), e * s_ + A(0, 0, 2.9)], 9), np.linspace(.24, .17, 9), 'M_Wood', 9, tint=LIV, bump=.08, lobes=3); c.tube([e * s_, e * s_ + A(0, 0, 2.5)], .24, 'x', 6)
        for sg in (-1, 1): m.tube(spline([e * s_ + A(0, 0, 1.9), e * s_ + t * sg * .7 + A(0, 0, 2.8), e * s_ * .97 + t * sg * 1.9 + A(0, 0, 3.35)], 8), np.linspace(.12, .07, 8), 'M_Wood', 7, tint=LIV, bump=.08)
        m.tube(spline([e * s_ + A(0, 0, 2.2), e * s_ * .6 + A(0, 0, 3.6), e * s_ * .1 + A(0, 0, 4.7)], 8), np.linspace(.13, .08, 8), 'M_Wood', 7, tint=LIV)
        m.tube(spline([e * s_ * .95 - A(0, 0, .3), e * s_ * .7 - A(0, 0, 1.8), e * s_ * .45 - A(0, 0, 4.5)], 7), np.linspace(.26, .5, 7), 'M_Bark', 8, bump=.16, uvs=1.4)
    prf = [(1.22, 3.0), (1.1, 3.35), (.82, 3.95), (.5, 4.65), (.2, 5.25), (.02, 5.5)]; P = np.stack([np.array([[sq(b) * s_ * math.cos(b), sq(b) * s_ * math.sin(b), h + .16 * math.cos(b * 2)] for b in bs]) for s_, h in prf], 1); UV = np.stack([np.repeat((bs / TAU * 16)[:, None], 6, 1), np.tile(np.array([0, .6, 1.8, 3.2, 4.4, 5]) / 1.3, (n + 1, 1))], -1); m.grid(P, UV, 'M_Shingle', tint=(.95, 1.05, .85), closed_u=True); m.grid(P - A(0, 0, .16), UV, 'M_DarkWood', tint=(1.3, 1.2, 1), closed_u=True, flip=True); m.tube(P[:, 0] - A(0, 0, .08), .1, 'M_Wood', 6, tint=LIV, caps=False)
    for i in range(3): b = door + math.pi + (i - 1) * .8; lantern(m, 3.4 * math.cos(b), 3.4 * math.sin(b), 2.7, 1.5); m.tube([[3.4 * math.cos(b), 3.4 * math.sin(b), 3.3], [3.4 * math.cos(b), 3.4 * math.sin(b), 4.4]], .02, 'M_Gold', 4)
    k = len(m.parts); m.lathe([(0, .82), (1.25, .82), (1.3, .76), (1.2, .7), (.2, .66), (.16, .15), (.6, 0)][::-1], 'M_Wood', 20, tint=LIV); shift(m, k, (0, 1.5, 0)); c.tube([[0, 1.5, 0], [0, 1.5, .8]], 1.2, 'x', 8)
    for i in range(5): b = TAU * i / 5 + .5; k = len(m.parts); m.lathe([(0, .46), (.3, .46), (.31, .4), (.2, .36), (.13, .2), (.26, 0)][::-1], 'M_Wood', 10); shift(m, k, (2.0 * math.cos(b), 1.5 + 2.0 * math.sin(b), 0))
    d = A(math.cos(door), math.sin(door), 0); s_ = sq(door)
    for me in (m, c): me.deck([d * (s_ - .1), d * (s_ + 3.4) - A(0, 0, .62)], 2.6, 'M_Planks', .12)
    m.at(); c.at()
    B = PT['jembatan']; bridge(m, c, np.array(B['pts'])[B['bridge'][0]:B['bridge'][1] + 1], 3.4, 2.6); out('paviliun', m, c, 1.3)
def bridge(m, c, P, w, rise):
    P = np.array(P, float); s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]; t = np.linspace(0, s_[-1], 41); C = np.stack([np.interp(t, s_, P[:, k]) for k in range(3)], 1); u = t / t[-1]; C[:, 2] = P[0, 2] * (1 - u) + P[-1, 2] * u + rise * np.sin(math.pi * u) ** 1.0 * 1. + .04; d = unit((C[-1] - C[0]) * [1, 1, 0]); C = np.vstack([C[0] - d * 2.2 - A(0, 0, .35), C, C[-1] + d * 2.2 - A(0, 0, .35)]); n = A(-d[1], d[0], 0); m.deck(C, w, 'M_Planks', .16); c.deck(C[::2], w, 'x' if 0 else 'M_Planks', .16)
    for sg in (-1, 1):
        o = n * sg * w / 2; m.tube(C + o - A(0, 0, .2), .19, 'M_Wood', 8, tint=LIV, bump=.05); L_ = t[-1]; u2 = np.linspace(0, 1, 25); Z0 = P[0, 2] - 3.2; AP = np.stack([np.interp(u2, np.linspace(0, 1, len(C)), C[:, k]) for k in range(3)], 1); AP[:, 2] = Z0 + (AP[len(AP) // 2, 2] - .7 - Z0) * np.sin(math.pi * np.clip(u2, .0, 1)) ** .62; m.tube(AP + o * .82, .3, 'M_Bark', 9, bump=.14, uvs=1.6)
        for j in range(3, 23, 2): q = AP[j] + o * .82; top = C[int(round(u2[j] * (len(C) - 1)))] + o * .95 - A(0, 0, .25); m.tube([q, (q + top) / 2 + d * .15 * (1 if j < 12 else -1), top], .11, 'M_Bark', 6, uvs=.9, bump=.1) if top[2] - q[2] > .5 else None
        k = 0; seg = C[1:-1]
        for j in range(0, len(seg) - 2, 2):
            a, b = seg[j] + o * .96, seg[j + 2] + o * .96; c.quad([a, b, b + A(0, 0, 1.15), a + A(0, 0, 1.15)], 'x', two=True); m.beam(a - A(0, 0, .1), a + A(0, 0, 1.12), .12, tint=LIV); m.tube([a + A(0, 0, 1.08), (a + b) / 2 + A(0, 0, 1.12), b + A(0, 0, 1.08)], .062, 'M_Wood', 7, tint=LIV, caps=False); m.tube([a + A(0, 0, .2), b + A(0, 0, .2)], .04, 'M_Wood', 5, tint=LIV, caps=False)
            for q in (0, 1): m.tube([a + (b - a) * v + A(0, 0, .62 + .4 * math.cos(v * math.pi + q * math.pi)) for v in np.linspace(0, 1, 6)], .028, 'M_Wood', 5, tint=LIV, caps=False)
        for e in (seg[0], seg[-1]): q = e + o * 1.06; m.tube([q - A(0, 0, 1.2), q + A(0, 0, 1.3), q + A(0, 0, 2.3)], [.2, .15, .09], 'M_Wood', 8, tint=LIV); lantern(m, *(q + A(0, 0, 2.62)), 1.25)
def jembatan_selatan():
    m, c = Mesh(), Mesh(); B = PT['lingkar-timur']; bridge(m, c, np.array(B['pts'])[B['bridge'][0]:B['bridge'][1] + 1], 3.2, 2.8); out('jembatan-selatan', m, c, 1.2)
def tebing():
    lx, ly = L['river']['lip']; fd = A(-.535, -.845); pd = A(.845, -.535); m, c = Mesh(), Mesh(); f = Mesh()
    lat = np.arange(-128, 131, 2.); ts = np.arange(-60, 60, .5); rows = 18; P = np.zeros((len(lat), rows, 3)); UV = np.zeros((len(lat), rows, 2)); ao = np.ones((len(lat), rows))
    for i, q in enumerate(lat):
        xy = A(lx, ly) + pd * q + ts[:, None] * fd; z = ground(xy[:, 0], xy[:, 1]); g = -np.gradient(z, ts); k = int(np.argmax(np.convolve(g, np.ones(9) / 9, 'same'))); a = k; b = k
        while a > 1 and g[a - 1] > .35: a -= 1
        while b < len(ts) - 2 and g[b + 1] > .35: b += 1
        zt, zb = z[a], z[b]; s_ = np.linspace(0, 1, rows); T0, T1 = ts[a] - 1.4, ts[b] + 1.6; fall = float(np.clip(1 - (abs(q) - 90) / 38, 0, 1))
        base = np.stack([np.full(rows, q), T0 + (T1 - T0) * s_ ** 1.15, zt + .5 - (zt - zb + 2.4) * s_], 1); nz = fbm3(np.stack([np.full(rows, q / 11), base[:, 2] / 6.5, s_ * 0 + 3], 1), 4); led = np.abs(noise3(np.stack([np.full(rows, q / 30), base[:, 2] / 5, s_ * 0], 1))); push = (1.7 + 3.8 * nz + 2.6 * led) * np.sin(math.pi * np.clip(s_, .03, 1) ** .6) * fall * (.45 if abs(q) < 15 else 1); base[:, 1] += np.clip(push, -.4, 9) - (1 - fall) * 2; P[i] = np.c_[lx + pd[0] * base[:, 0] + fd[0] * base[:, 1], ly + pd[1] * base[:, 0] + fd[1] * base[:, 1], base[:, 2] - (1 - fall) * 1.5]; UV[i] = np.c_[np.full(rows, q / 9), base[:, 2] / 9]; ao[i] = np.clip(.72 + push * .07, .5, 1.1)
    m.grid(P, UV, 'M_Rock', np.repeat(ao.reshape(-1, 1), 3, 1), flip=True); c.grid(P[::2, ::3], UV[::2, ::3], 'x', flip=True)
    n0 = np.cross(P[3, 0] - P[0, 0], P[0, 3] - P[0, 0]); print('GLB arah tebing', float(np.dot(n0[:2], fd)))
    out('tebing', m, c, 0)
def dark_elf():
    D = L['darkElf']; sx, sy = D['shaft']; hx, hy = D['hall']; m, c = Mesh(), Mesh(); r = np.random.default_rng(21); u = unit(A(14, -11, 0)); yaw = math.atan2(u[1], u[0]); fz, cz = D['floorZ'], D['ceilZ']
    # bangunan pintu di permukaan: kubah akar dengan mulut lengkung ke arah batang
    for me in (m, c): me.at(sx, sy, 100, yaw)
    for i in range(22):
        b = .62 + (TAU - 1.24) * i / 21; R = 11.6; e = A(math.cos(b), math.sin(b), 0); tw = A(-math.sin(b), math.cos(b), 0); P = spline([e * (R + 3.5) + tw * r.uniform(-2, 2) - A(0, 0, 1), e * R + A(0, 0, 1.0), e * (R - 1.0) + tw * .8 + A(0, 0, 4.6), e * 6.2 + tw * 1.4 + A(0, 0, 8.4), e * 1.2 + A(0, 0, 9.8 + r.uniform(-.3, .4))], 14); m.tube(P, np.linspace(1.35, .6, 14) * r.uniform(.85, 1.1), 'M_Bark', 9, bump=.17, uvs=2.2, lobes=4, tint=(.85, .8, .82))
    a = np.linspace(.60, TAU - .60, 25); prf = [(11.2, -.8), (10.6, 3), (9.4, 6.0), (6.4, 8.4), (2.5, 9.6), (0, 9.9)]
    for me, mt, fl in ((m, 'M_InnerBark', True), (c, 'x', True)): me.lathe(prf, mt, 24, a0=.60, a1=TAU - .60, flip=fl, tint=(.5, .45, .5)); me.lathe(prf[2:], mt, 6, a0=-.61, a1=.61, flip=fl, tint=(.5, .45, .5))
    q = gothic(12.4, 8.6, 13); 
    for k, (rr, dx) in enumerate(((.8, 9.9), (.45, 10.7), (.4, 9.2))): m.tube([[dx + .3 * math.sin(i * .6 + k), p[0] * (1 + .03 * k), p[1] - .5] for i, p in enumerate(q)], rr, 'M_Bark', 10, bump=.16, uvs=2, tint=(.85, .8, .85))
    for sg in (-1, 1): m.add(*banner(11.3, sg * 7.6, 7.0, 0, 1.7, 4.8, 1)); lantern(m, 11.5, sg * 5.2, 3.2, 1.6, 'M_LanternDark'); m.beam([10.4, sg * 5.6, 3.9], [11.6, sg * 5.2, 3.9], .1)
    R1 = D['shaftR'] + 1.4
    for me in (m, c): me.disc(D['shaftR'] - .55, R1 + 1.6, 100.04 - 100, 'M_Stone' if me is m else 'x', 48 if me is m else 20)
    m.at(); c.at(); st = np.array(W['darkStair']); n = len(st); nn = np.c_[-np.cos(st[:, 3]), -np.sin(st[:, 3]), 0 * st[:, 0]]
    d0 = A(math.cos(st[0, 3]), math.sin(st[0, 3]), 0); o0 = A(sx, sy, 0) + A(d0[1], -d0[0], 0) * .9
    for me in (m, c): me.deck([o0 + d0 * 7.2 + A(0, 0, 100.0), o0 + d0 * 9.6 + A(0, 0, 100.05)], 3.2, 'M_Planks', .2)      # ambang menutup celah bibir poros
    c.deck(st[::4, :3], 4.1, 'M_Planks', .3, nrm=nn[::4]); steps = 420                         # collision berupa bidang miring
    for i in range(steps):
        t = (i + .5) / steps; j = t * (n - 1); th = np.interp(j, np.arange(n), st[:, 3]); z = 100 - 70 * t; dth = (st[-1, 3] - st[0, 3]) / steps; V = []; r0, r1 = 4.35, 8.5
        a0, a1 = th - dth * .55, th + dth * .55; p = lambda r_, a_, zz: [sx + r_ * math.cos(a_), sy + r_ * math.sin(a_), zz]; hh = 70 / steps; m.quad([p(r0, a0, z), p(r1, a0, z), p(r1, a1, z), p(r0, a1, z)][::1], 'M_Stone', [[0, 0], [1.4, 0], [1.4, .2], [0, .2]], tint=(.62, .58, .66), n=A(0, 0, 1)); m.quad([p(r0, a1, z), p(r1, a1, z), p(r1, a1, z - hh), p(r0, a1, z - hh)], 'M_Stone', [[0, 0], [1.4, 0], [1.4, .06], [0, .06]], tint=(.45, .42, .5), n=A(-math.sin(a1), math.cos(a1), 0)); m.quad([p(r0, a0, z), p(r0, a1, z), p(r0, a1, z - .5), p(r0, a0, z - .5)], 'M_Stone', [[0, 0], [.2, 0], [.2, .2], [0, .2]], tint=(.5, .47, .55), n=A(-math.cos(th), -math.sin(th), 0)); m.quad([p(r0, a0, z - .5), p(r0, a1, z - .5), p(r1, a1, z - .5), p(r1, a0, z - .5)], 'M_DarkWood', tint=(.6, .55, .6), n=A(0, 0, -1)) 
    dv = unit(A(hx - sx, hy - sy)); th0 = math.atan2(dv[1], dv[0]); hw = 2.9; aw = hw / 8.9; R = 8.9; full = lambda z0, z1, a0, a1, sg, me, mt: None
    for me, mt, sg in ((m, 'M_InnerBark', 40), (c, 'x', 18)):
        k = len(me.parts); me.lathe([(R, z) for z in np.linspace(36.4, 99.96, 18 if me is m else 6)], mt, sg, flip=True, wob=.012 if me is m else 0, tint=(.52, .48, .56), a0=th0 - math.pi, a1=th0 + math.pi); me.lathe([(R, 29.5), (R, 36.4)], mt, sg, flip=True, a0=th0 + aw, a1=th0 + TAU - aw, tint=(.5, .46, .55)); me.disc(0, R, 30, 'M_Stone' if me is m else 'x', sg, tint=(.6, .56, .66)); [p[0].__iadd__(A(sx, sy, 0)) for p in me.parts[k:]]
    m.tube([[sx, sy, 29.5], [sx + .3, sy, 60], [sx, sy, 101]], [2.2, 1.7, 2.4], 'M_Bark', 12, bump=.15, uvs=2.4, lobes=5, tint=(.7, .65, .72)); c.tube([[sx, sy, 29.5], [sx, sy, 101]], 2, 'x', 7)
    dist = math.dist((sx, sy), (hx, hy)); HR = D['hallR']; g = gothic(2 * hw, 6.4, 9); s_ = np.linspace(8.4, dist - HR * .965, 26); nrm = A(-dv[1], dv[0])
    P = np.array([[[sx + dv[0] * q_ + nrm[0] * (y + .18 * math.sin(q_ * .7 + z)), sy + dv[1] * q_ + nrm[1] * (y + .18 * math.sin(q_ * .7 + z)), 30 + z + (.15 * math.sin(q_ * .5 + y) if z > 1 else 0)] for q_ in s_] for y, z in g]); gl = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; UV = np.stack([np.repeat(gl[:, None], 26, 1) / 3, np.repeat(s_[None], len(g), 0) / 3], -1); m.grid(P, UV, 'M_InnerBark', (.5, .46, .54), flip=False); c.grid(P[::2, ::5], UV[::2, ::5], 'x', flip=False)
    for me, mt in ((m, 'M_Stone'), (c, 'x')): F0 = np.array([[[sx + dv[0] * q_ + nrm[0] * y, sy + dv[1] * q_ + nrm[1] * y, 30.01] for q_ in np.linspace(8, dist - HR * .9, 8)] for y in (-hw - .2, hw + .2)]); me.grid(F0, F0[..., :2] / 3, mt, (.58, .54, .62), flip=True)
    for q_ in np.arange(12, dist - HR - 1, 5.5): m.tube([[sx + dv[0] * (q_ + .3 * math.sin(i)) + nrm[0] * y * .97, sy + dv[1] * (q_ + .3 * math.sin(i)) + nrm[1] * y * .97, 29.8 + z * .98] for i, (y, z) in enumerate(g)], .3, 'M_Bark', 8, bump=.17, uvs=1.5, tint=(.75, .7, .78))
    # aula bawah akar
    b0 = math.atan2(-dv[1], -dv[0]); aw = hw / HR; pf = [(HR, fz - .5), (HR + 1.5, fz + 5), (HR + .5, fz + 10), (HR * .9, fz + 16), (HR * .66, fz + 21), (HR * .35, cz - 1), (0, cz)]
    for me, mt, sg in ((m, 'M_InnerBark', 72), (c, 'x', 24)):
        k = len(me.parts); me.lathe([(HR, fz - .5), (HR + 1.5, fz + 6.5)], mt, sg, flip=True, a0=b0 + aw, a1=b0 + TAU - aw, tint=(.46, .42, .5)); me.lathe([(HR + 1.5, fz + 6.5)] + pf[2:], mt, sg, flip=True, tint=(.42, .38, .47), a0=b0 - math.pi, a1=b0 + math.pi, wob=.01 if me is m else 0); me.disc(0, HR + 1, fz, 'M_Stone' if me is m else 'x', sg, tint=(.55, .5, .6)); [p[0].__iadd__(A(hx, hy, 0)) for p in me.parts[k:]]
    k = len(m.parts); m.disc(9, 9.5, fz + .03, 'M_Gold', 48, tint=(.7, .6, .8)); m.disc(16, 16.3, fz + .03, 'M_Gold', 64, tint=(.7, .6, .8)); [p[0].__iadd__(A(hx, hy, 0)) for p in m.parts[k:]]
    for i in range(9):                               # kolom akar menjuntai dari langit-langit
        b = b0 + TAU * (i + .5) / 9; R = 27 + 2 * math.sin(i * 2.3); x, y = hx + R * math.cos(b), hy + R * math.sin(b); P = spline([[x, y, fz - .6], [x + .5, y, fz + 6], [x, y + .6, fz + 14], [x, y, cz - 1]], 14); t = np.linspace(-1, 1, 14); m.tube(P, 1.0 + 1.5 * np.abs(t) ** 2.4, 'M_Bark', 12, bump=.17, uvs=2.4, lobes=5, tint=(.72, .66, .76)); c.tube(P[::4], 1.5, 'x', 7)
        for q_ in range(5): e = b + r.uniform(-.8, .8); m.tube(spline([[x, y, fz + 11], [x + 3 * math.cos(e), y + 3 * math.sin(e), fz + 17], [x + 8 * math.cos(e), y + 8 * math.sin(e), cz - 2]], 7), np.linspace(.6, .25, 7), 'M_Bark', 7, bump=.15, uvs=1.7, tint=(.7, .64, .74))
        m.add(*banner(x - 2.0 * math.cos(b), y - 2.0 * math.sin(b), fz + 8.6, b + math.pi, 1.6, 4.6, 1))
    for i in range(20):                              # gugus kristal, dijaga jarang
        b = b0 + .5 + (TAU - 1.) * i / 19; R = HR - r.uniform(2, 6); x, y = hx + R * math.cos(b), hy + R * math.sin(b)
        for q_ in range(int(r.integers(2, 5))): h = r.uniform(.6, 2.4); d = unit(A(r.normal() * .45, r.normal() * .45, 1)); w = h * .17; p0 = A(x + r.normal() * .6, y + r.normal() * .6, fz - .2); m.tube([p0, p0 + d * h * .75, p0 + d * h], [w, w * .85, .01], 'M_Crystal', 6, caps=False)
    for i in range(6):                               # relung kios bawah tanah
        b = b0 + math.pi + (i - 2.5) * .42; x, y = hx + 37 * math.cos(b), hy + 37 * math.sin(b); e = b + math.pi
        for me in (m,): me.at(x, y, fz, e); me.beam([.4, -1.6, .9], [.4, 1.6, .9], .8, .08, 'M_DarkWood', tint=(1.4, 1.3, 1.4)); [me.beam([.4, s2, 0], [.4, s2, .9], .14, tint=(.6, .55, .65)) for s2 in (-1.4, 1.4)]; P0 = [me.tube([[.3 + .4 * math.sin(j), p[0], p[1]] for j, p in enumerate(gothic(4.6, 4.2, 7))], .2, 'M_Bark', 7, bump=.15, uvs=1.2, tint=(.75, .7, .8))]; basket(me, .4, -.7, .94, .22, (.35, .25, .6), r); basket(me, .4, .5, .94, .2, (.3, .45, .5), r); crate(me, -.9, 1.2, 0, .6, .3); lantern(me, .4, 0, 3.0, 1.2, 'M_LanternDark'); me.at()
        c.at(x, y, fz, e); c.beam([.4, -1.6, .5], [.4, 1.6, .5], .8, 1., 'x'); c.at()
    k = len(m.parts); m.lathe([(3.4, 0), (3.5, .7), (3.1, .75), (3.0, .3), (0, .28)][::1], 'M_Stone', 28, tint=(.7, .65, .8)); [m.tube([[2.6 * math.cos(b), 2.6 * math.sin(b), .3], [.5 * math.cos(b + .8), .5 * math.sin(b + .8), 2.6], [1.6 * math.cos(b + 1.6), 1.6 * math.sin(b + 1.6), 4.8]], [.34, .22, .06], 'M_Bark', 8, bump=.15, uvs=1.3, tint=(.75, .7, .8)) for b in np.arange(5) * TAU / 5]; m.lathe([(0, 2.2), (.42, 3.0), (0, 4.2)], 'M_Crystal', 6); shift(m, k, (hx, hy, fz)); c.tube([[hx, hy, fz], [hx, hy, fz + 1]], 3.5, 'x', 12)
    out('dark-elf', m, c, 0)
def lift():
    m = Mesh(); R = L['lift']['radius']; f = Mesh(); f.disc(0, R, 0, 'M_Planks', 12); f.tube([[0, 0, 4.4], [0, 0, 5]], .3, 'M_Bark', 5)
    m.disc(0, R, 0, 'M_Planks', 32); m.lathe([(0, -.3), (R - .2, -.3), (R + .06, -.14), (R, 0)], 'M_DarkWood', 32, tint=(1.4, 1.3, 1.1)); m.tube([[R * math.cos(b), R * math.sin(b), .02] for b in np.linspace(0, TAU, 41)], .07, 'M_Gold', 6, caps=False)
    for i in range(12):                              # keranjang anyaman akar, terbuka di sisi +X dan -X
        b = TAU * i / 12 + TAU / 24; op = abs(math.cos(b)) > .8
        for tw in ((.55, -.55) if not op else (0,)): P = [[(R - .05 + .35 * math.sin(math.pi * t) - (R - .35) * max(0, t - .62) ** 1.6 * 4.1) * math.cos(b + tw * t), (R - .05 + .35 * math.sin(math.pi * t) - (R - .35) * max(0, t - .62) ** 1.6 * 4.1) * math.sin(b + tw * t), 4.6 * t] for t in np.linspace(0, 1, 13)]; m.tube(P, np.linspace(.075, .05, 13), 'M_Wood', 6, tint=LIV)
    for h in (1.05, .5):
        for s0 in (1, -1): m.tube([[ (R + .16) * math.cos(b), (R + .16) * math.sin(b), h] for b in np.linspace(.62, math.pi - .62, 15) * s0], .05, 'M_Wood', 6, tint=LIV)
    m.lathe([(.3, 4.3), (.42, 4.6), (.2, 4.9), (.12, 5.4)], 'M_Gold', 10); lantern(m, 0, 0, 3.7, 1.5); export('lift', [to_object('lift_LOD0', m, 1., .7), to_object('lift_LOD1', f)])
def sungai():
    """Pita air: posisi, uv aliran (u lintang 0..1, v jarak/lebar), warna = (kedalaman tepi, laju, buih)."""
    q = np.array(W['river']['pts']); sp = W['river']['split']; m = Mesh()
    for part, (a, b) in enumerate(((0, sp), (sp, len(q)))):
        p = q[a:b][::2] if part == 0 else q[a:b][::3]; p = np.vstack([p, q[b - 1]]) if part == 0 else p; t = unit(np.gradient(p[:, :2], axis=0)); n = np.c_[-t[:, 1], t[:, 0]]; s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]; g = np.abs(np.gradient(p[:, 2]) / np.maximum(np.gradient(s_), .1)); us = np.linspace(-1, 1, 11); P = np.stack([np.c_[p[:, 0] + n[:, 0] * u * (p[:, 3] + 1.2), p[:, 1] + n[:, 1] * u * (p[:, 3] + 1.2), p[:, 2] + 0 * s_] for u in us]); UV = np.stack([np.stack([np.full(len(p), (u * .5 + .5)) * p[:, 3] / 8, s_ / 16], 1) for u in us]); sp_ = np.clip(g * 14, 0, 1); C = np.stack([np.c_[np.full(len(p), 1 - abs(u) ** 2.2), sp_, np.clip(sp_ + (np.abs(p[:, 3]) < 9) * .25, 0, 1)] for u in us]); m.grid(P, UV, 'M_Water', C.reshape(-1, 3), N=np.broadcast_to(A(0, 0, 1), P.shape), flip=True)
    # tirai air terjun: tiga lembar dari bibir 140 m ke kolam 100 m
    lx, ly = L['river']['lip']; fd = A(-.535, -.845); pd = A(.845, -.535); v = Mesh()
    for (c0, w, off, sd) in ((0, 27, 0, 0), (-3, 15, 1.3, 1), (7, 11, 1.6, 2), (-10, 8, .8, 3)):
        t = np.linspace(0, 1, 22); u = np.linspace(-1, 1, 15); P = np.zeros((15, 22, 3)); UV = np.zeros((15, 22, 2)); C = np.zeros((15, 22, 3))
        for i, a in enumerate(u):
            drop = 40.6 * t ** 1.7; out_ = -2.6 + (4.2 + off + .9 * math.sin(a * 5 + sd) + .5 * math.sin(a * 13)) * (1 - (1 - t) ** 2.4) + 3.0 * t; lat = c0 + a * w / 2 * (1 + .10 * t) + .4 * np.sin(t * 9 + a * 7 + sd); P[i] = np.c_[lx + pd[0] * lat + fd[0] * out_, ly + pd[1] * lat + fd[1] * out_, 140.25 + .15 * off - drop]; UV[i] = np.c_[np.full(22, (a + 1) * w / 26 + sd * .37), -t ** .62 * 3.0]; C[i] = np.c_[np.full(22, 1 - abs(a) ** 5), t, np.full(22, .6 + .1 * sd)]
        v.grid(P, UV, 'M_Fall', C.reshape(-1, 3), flip=False)
    export('sungai', [to_object('sungai_LOD0', m)]); export('air-terjun', [to_object('air_terjun_LOD0', v)])
if __name__ == '__main__':
    for p in sys.argv[1:]: reset(); globals()[p](); save_blend('zona_' + p)

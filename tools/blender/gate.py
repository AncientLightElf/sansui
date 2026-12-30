"""Gerbang istana Pintu Hutan (rumah gerbang, menara, sayap galeri, plaza, portal) dan cabang Guild Petualang."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from props import lantern, LIV
from trunk import banner
from zones import out, shift, AR, TAU
GT = L['gate']; IV = (.98, .95, .88); ROOF = (.50, .80, .70); GX, GY0, GY1 = -2.4, 8.5, 17.5
def sheet(m, P, want, mat, tint=(1, 1, 1), uv=None, flat=True):
    """Lembar (n, k, 3) dengan sisi depan searah `want`."""
    P = np.asarray(P, float); n, k = P.shape[:2]; F = [[i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1] for i in range(n - 1) for j in range(k - 1)] + [[i * k + j, (i + 1) * k + j + 1, i * k + j + 1] for i in range(n - 1) for j in range(k - 1)]
    F = np.array(F); V = P.reshape(-1, 3); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); w = np.broadcast_to(np.asarray(want, float), V.shape)
    if (fn * w[F[:, 0]]).sum() < 0: F = F[:, ::-1]; fn = -fn
    if flat: N = w.copy()
    else: N = np.zeros_like(V); [np.add.at(N, F[:, q], fn) for q in range(3)]; N = unit(N)
    if uv is None:
        ts = TEX.get(mat, 1.); L1 = np.cumsum(np.r_[np.zeros((1, k)), np.linalg.norm(np.diff(P, axis=0), axis=2)], 0); L2 = np.cumsum(np.c_[np.zeros((n, 1)), np.linalg.norm(np.diff(P, axis=1), axis=2)], 1); uv = np.stack([L1, L2], -1) / ts
    m.add(V, N, np.asarray(uv, float).reshape(-1, 2), F, mat, tint)
def arch_wall(m, fn, hw, top, w, h, want, mat, tint=(1, 1, 1), k=4):
    """Dinding berlubang lengkung runcing; fn(u, z) -> titik lokal."""
    q = gothic(w, h, 9); sp = h * .5; o = [(-hw, -1.), (-hw, sp)]
    for t in np.linspace(0, 1, 9): o.append((-hw, sp + (top - sp) * t / .5) if t <= .5 else (-hw * (1 - (t - .5) / .5), top))
    o = o[:1] + o[2:]; o = np.array(o + [(-a, b) for a, b in o[-2::-1]]); q = q.copy(); q[[0, -1], 1] = -1
    G = np.stack([q + (o - q) * t for t in np.linspace(0, 1, k)], 1); ts = TEX.get(mat, 1.); sheet(m, [[fn(*p) for p in r] for r in G], want, mat, tint, uv=G / ts)
def window(m, p, yaw, w, h, frame=.09, mat='M_Glass'):
    n = A(math.cos(yaw), math.sin(yaw), 0); r = A(-math.sin(yaw), math.cos(yaw), 0); p = A(*p); g = gothic(w, h, 7); V = np.array([p + n * .06 + A(0, 0, h * .4)] + [p + n * .06 + r * a + A(0, 0, b) for a, b in g]); uv = [[.5, .4]] + [[a / w * .96 + .5, b / h * .98 + .01] for a, b in g]; k = len(g)
    F = [[0, i, i % k + 1] for i in range(1, k + 1)]; e = np.cross(V[2] - V[0], V[3] - V[0]); F = F if e @ n > 0 else [f[::-1] for f in F]; m.add(V, np.tile(n, (k + 1, 1)), uv, F, mat)
    m.tube([p + n * .08 + r * a * 1.06 + A(0, 0, b * 1.03) for a, b in g], frame, 'M_Wood', 6, tint=LIV, caps=False); m.tube([p + n * .17 + r * a * 1.06 + A(0, 0, b * 1.03) for a, b in g], frame * .3, 'M_Gold', 4, caps=False); m.beam(p + n * .14 - r * w * .66, p + n * .14 + r * w * .66, .24, .14, mat='M_Stone', tint=IV)
class Lite(Mesh):
    """Versi jauh: tabung bersisi empat, tanpa ornamen halus."""
    def tube(s, P, r, mat='M_Wood', sides=8, **k):
        if np.max(r) >= .085: P = np.asarray(P, float); q = np.unique(np.r_[np.arange(0, len(P), 2), len(P) - 1]); super().tube(P[q], np.broadcast_to(np.asarray(r, float), (len(P),))[q], mat, 4, **{**k, 'bump': 0.})
    def lathe(s, prof, mat, seg=24, **k): super().lathe(prof, mat, max(6, seg // 2), **k)
def ring(m, x, y, z, r, t=.07, mat='M_Gold', n=32): m.tube([[x + r * math.cos(b), y + r * math.sin(b), z] for b in np.linspace(0, TAU, n + 1)], t, mat, 5, caps=False)
def lath(m, x, y, prof, mat, seg=24, **k): i = len(m.parts); m.lathe(prof, mat, seg, **k); shift(m, i, m.M @ A(x, y, 0) if hasattr(m, 'M') else (x, y, 0))
def roof(m, x, y, r, z, h, seg=24, tint=ROOF):
    p = [(r * 1.0, z - .35), (r * .80, z + h * .06), (r * .56, z + h * .20), (r * .34, z + h * .40), (r * .17, z + h * .64), (r * .06, z + h * .88), (.03, z + h)]; lath(m, x, y, p, 'M_Shingle', seg, tint=tint); lath(m, x, y, [(r * .99, z - .37), (0, z + h * .03)], 'M_DarkWood', seg, flip=True, tint=(.9, .8, .7)); ring(m, x, y, z - .36, r, .09)
    for k in range(8): b = TAU * k / 8; m.tube([[x + (a + .05) * math.cos(b), y + (a + .05) * math.sin(b), c + .03] for a, c in p], np.linspace(.09, .03, 7), 'M_Gold', 5, caps=False); m.tube(spline([[x + r * math.cos(b), y + r * math.sin(b), z - .35], [x + r * 1.10 * math.cos(b), y + r * 1.10 * math.sin(b), z - .2], [x + r * 1.13 * math.cos(b), y + r * 1.13 * math.sin(b), z + .28]], 5), np.linspace(.09, .02, 5), 'M_Gold', 5)
    s = max(.5, r * .16); lath(m, x, y, [(0, z + h - .2), (.10 * s, z + h), (.30 * s, z + h + .35 * s), (.08 * s, z + h + .75 * s), (.14 * s, z + h + 1.0 * s), (0, z + h + 2.7 * s)], 'M_Gold', 8)
def rails(m, P, h=1.05, step=1.1):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(d[-1] / step)); at = lambda s: A(*[np.interp(s, d, P[:, i]) for i in range(3)]); Q = [at(s) for s in np.linspace(0, d[-1], n + 1)]
    m.tube([q + A(0, 0, h) for q in Q], .07, 'M_Wood', 6, tint=LIV); m.tube([q + A(0, 0, h + .07) for q in Q], .025, 'M_Gold', 4)
    for a, b in zip(Q, Q[1:]): m.beam(a, a + A(0, 0, h), .10, tint=LIV); c = (a + b) / 2; m.tube([a + A(0, 0, .1), c + A(0, 0, h * .85), b + A(0, 0, .1)], .035, 'M_Wood', 4, tint=LIV)
def tower(m, c, x, y, R, H, gal=3.2, rh=11., rows=2, wn=5, roots=7, seg=28, face=-math.pi / 2, flag=True):
    lath(m, x, y, [(R * 1.42, -3), (R * 1.36, .3), (R * 1.18, 1.1), (R * 1.03, 2.4), (R * .95, H * .5), (R * .93, H - 2.4), (R * 1.0, H - 1.5), (R * 1.24, H - .35), (R * 1.26, H)], 'M_Stone', seg, tint=IV); c.tube([[x, y, -2], [x, y, H + gal]], R * 1.12, 'x', 12)
    for z, r in ((2.4, 1.05), (H * .5, .975), (H - 2.2, .955), (H - .15, 1.27)): ring(m, x, y, z, R * r, .09)
    nr = 8
    for k in range(nr):                              # rusuk kayu hidup memilin naik dan mekar menjadi penyangga serambi
        b = TAU * k / nr + face; z = np.linspace(.2, H - .1, 13); tw = b + .5 * np.sin(z / H * math.pi) * (1 if k % 2 else -1) * .55; rr = R * np.interp(z, [0, 1.1, 2.4, H * .5, H - 2.4, H - .3], [1.38, 1.2, 1.05, .97, .95, 1.24]) + .05; m.tube(np.c_[x + rr * np.cos(tw), y + rr * np.sin(tw), z], np.interp(z, [0, 3, H], [.30, .17, .13]), 'M_Wood', 6, tint=LIV, bump=.08)
    for k in range(roots): b = TAU * (k + .5) / roots; e = lambda r, a=0: (x + R * r * math.cos(b + a), y + R * r * math.sin(b + a)); m.tube(spline([[*e(2.0), -.7], [*e(1.62), .15], [*e(1.30, .10), 1.3], [*e(1.08, .28), 3.6], [*e(1.0, .5), 6.4]], 11), np.linspace(R * .15, R * .035, 11), 'M_Bark', 7, bump=.16, uvs=1.2)
    for q in range(rows):
        zc = H * (.24 + .40 * q) + .8
        for k in range(wn): b = face + TAU * k / wn + (0 if q % 2 == 0 else math.pi / wn); rr = R * (.985 if q == 0 else .945); window(m, (x + rr * math.cos(b), y + rr * math.sin(b), zc), b, R * .30, R * .30 * 2.7)
    m.disc(0, R * 1.24, H + .01, 'M_Planks', seg, c=(x, y)); nc = 8                 # serambi terbuka berlentera
    rails(m, [[x + R * 1.16 * math.cos(b), y + R * 1.16 * math.sin(b), H] for b in np.linspace(0, TAU, 17)])
    for k in range(nc):
        b0, b1 = TAU * k / nc, TAU * (k + 1) / nc; p = lambda b, z, r=1.0: [x + R * r * math.cos(b), y + R * r * math.sin(b), z]; lath(m, *p(b0, 0)[:2], [(.2, H), (.15, H + .3), (.11, H + gal * .6), (.2, H + gal)], 'M_Wood', 7, tint=LIV)
        m.tube(spline([p(b0, H + gal * .55), p(b0 + (b1 - b0) * .2, H + gal * .82), p((b0 + b1) / 2, H + gal * .98), p(b1 - (b1 - b0) * .2, H + gal * .82), p(b1, H + gal * .55)], 9), .08, 'M_Wood', 5, tint=LIV, caps=False)
    lath(m, x, y, [(R * 1.05, H + gal - .1), (R * 1.16, H + gal + .1), (R * 1.1, H + gal + .4)], 'M_Wood', seg, tint=LIV); lantern(m, x, y, H + gal * .52, 2.6); roof(m, x, y, R * 1.52, H + gal + .5, rh, seg)
    if flag: b = face; m.add(*banner(x + R * 1.13 * math.cos(b), y + R * 1.13 * math.sin(b), H * .80, b, R * .42, H * .30))
def gate():
    m, c, f = Mesh(), Mesh(), Lite(); build(m, c); build(f, Mesh()); out('gerbang', m, c, 1.4, f)
def build(m, c):
    a = AR['gerbang']; z0 = W['areaZ']['gerbang']
    for me in (m, c): me.at(a['x'], a['y'], z0)
    ow, oh, hw, top = 8., 9.8, 8.2, 13.2
    # rumah gerbang: dua muka berlengkung dan kubah lorong
    for y, s in ((GY0, -1), (GY1, 1)):
        for me in (m, c): arch_wall(me, lambda u, z, y=y: [GX + u, y, z], hw, top, ow, oh, (0, s, 0), 'M_Stone' if me is m else 'x', IV)
        for w, h, t, d, mt in ((ow + .5, oh + .4, .52, .05, 'M_Bark'), (ow - .35, oh - .2, .26, -.2, 'M_Wood'), (ow + 1.7, oh + 1.25, .22, .12, 'M_Wood'), (ow + 1.05, oh + .82, .07, .42, 'M_Gold'), (ow + 2.3, oh + 1.65, .06, .14, 'M_Gold')): m.tube([[GX + p[0], y + s * (d + .05 * math.sin(i * .9)), p[1] - .4] for i, p in enumerate(gothic(w, h, 13))], t, mt, 8, tint=LIV if mt == 'M_Wood' else (1, 1, 1), bump=.12 if mt == 'M_Bark' else .03, uvs=1.6)
        k = len(m.parts); m.lathe([(0, -.62), (.36, 0), (0, .62)], 'M_Pod', 6); shift(m, k, m.M @ A(GX, y + s * .55, 11.55)); m.tube([[GX + .95 * math.cos(b), y + s * .32, 11.55 + .95 * math.sin(b)] for b in np.linspace(0, TAU, 25)], .10, 'M_Gold', 6, caps=False)
        for q in range(8): b = TAU * q / 8; m.tube([[GX + 1.0 * math.cos(b), y + s * .3, 11.55 + 1.0 * math.sin(b)], [GX + (1.75 if q % 2 == 0 else 1.4) * math.cos(b), y + s * .3, 11.55 + (1.75 if q % 2 == 0 else 1.4) * math.sin(b)]], [.09, .01], 'M_Gold', 5)
        for u in (-6.9, -5.6, -4.3, 4.3, 5.6, 6.9): window(m, (GX + u, y + s * .02, 9.6 + (.55 if abs(u) < 5 else 0)), s * math.pi / 2, .85, 2.3, .07)
        for sg in (-1, 1): m.add(*banner(GX + sg * 6.3, y + s * .25, 9.0, s * math.pi / 2, 1.7, 5.4)); lantern(m, GX + sg * 4.95, y + s * 1.0, 4.4, 2.0); m.tube(spline([[GX + sg * 4.95, y, 4.6], [GX + sg * 4.95, y + s * .6, 5.4], [GX + sg * 4.95, y + s * 1.0, 5.15]], 6), .06, 'M_Gold', 5)
        for h_, w_, z_ in ((.55, .9, top), (.3, 1.3, top + .4)): m.beam([GX - hw, y, z_], [GX + hw, y, z_], w_, h_, mat='M_Stone', tint=IV)
        m.beam([GX - hw, y + s * .62, top + .12], [GX + hw, y + s * .62, top + .12], .1, mat='M_Gold'); rails(m, [[GX - hw, y + s * .45, top + .55], [GX + hw, y + s * .45, top + .55]])
        for u in np.linspace(-hw + .8, hw - .8, 9): m.tube(spline([[GX + u, y + s * .1, top - 1.5], [GX + u, y + s * .25, top - .7], [GX + u, y + s * .66, top - .2]], 5), np.linspace(.08, .16, 5), 'M_Wood', 5, tint=LIV)
    g = gothic(ow, oh, 9); ys = np.linspace(GY0, GY1, 6); V = np.array([[[GX + p[0], y, p[1] - (1 if i in (0, len(g) - 1) else 0)] for y in ys] for i, p in enumerate(g)]); inn = np.repeat((A(GX, 0, 3) - np.array([[GX + p[0], 0, p[1]] for p in g]))[:, None], 6, 1).reshape(-1, 3)
    for me in (m, c): sheet(me, V, unit(inn), 'M_Stone' if me is m else 'x', (.82, .78, .72))
    for y in np.linspace(GY0 + 1.5, GY1 - 1.5, 4): m.tube([[GX + p[0] * .985, y, p[1] * .99 - .4] for p in gothic(ow, oh, 13)], .24, 'M_Wood', 7, tint=LIV, bump=.05); m.tube([[GX + p[0] * .93, y, p[1] * .96 - .4] for p in gothic(ow, oh, 13)], .04, 'M_Gold', 4)
    for y in (GY0 + 3, GY1 - 3): lantern(m, GX, y, 6.9, 2.6); m.tube([[GX, y, 7.7], [GX, y, 9.7]], .03, 'M_Gold', 4)
    for sg in (-1, 1):                               # daun pintu terbuka
        x = GX + sg * 3.72; m.beam([x, GY0 + .5, 3.2], [x, GY0 + 3.7, 3.2], .16, 6.2, mat='M_DarkWood', tint=(1, .9, .8), ch=.02)
        for zz in (1.1, 3.1, 5.1): m.beam([x - sg * .1, GY0 + .5, zz], [x - sg * .1, GY0 + 3.6, zz], .06, .2, mat='M_Gold')
        for yy in np.linspace(GY0 + .9, GY0 + 3.3, 4): m.beam([x - sg * .09, yy, .2], [x - sg * .09, yy, 6.2], .05, .08, mat='M_Wood', tint=LIV)
    m.quad([[GX - hw, GY0, top + .3], [GX + hw, GY0, top + .3], [GX + hw, GY1, top + .3], [GX - hw, GY1, top + .3]], 'M_Stone', [[0, 0], [6, 0], [6, 3.5], [0, 3.5]], tint=IV)
    for sg in (-1, 1):
        for me in (m, c): sheet(me, [[[GX + sg * hw, y, z] for z in (-1, 6, top)] for y in (GY0, GY1)], (sg, 0, 0), 'M_Stone' if me is m else 'x', IV)
    # istana di atas gerbang
    cx, cy, zb = GX, 13., top + .3; lath(m, cx, cy, [(5.5, zb), (5.3, zb + .6), (4.9, zb + 1), (4.75, zb + 7.2), (5.1, zb + 7.8), (5.6, zb + 8.3)], 'M_Stone', 32, tint=IV); [ring(m, cx, cy, zz, rr, .09) for zz, rr in ((zb + 1, 4.98), (zb + 7.4, 4.95), (zb + 8.3, 5.65))]
    for k in range(10):
        b = -math.pi / 2 + TAU * k / 10; window(m, (cx + 4.82 * math.cos(b), cy + 4.82 * math.sin(b), zb + 1.7), b, 1.35, 4.9, .11); b += math.pi / 10; m.tube(spline([[cx + 6.6 * math.cos(b), cy + 5.0 * math.sin(b), zb - .2], [cx + 5.7 * math.cos(b), cy + 5.1 * math.sin(b), zb + 2.4], [cx + 5.0 * math.cos(b), cy + 5.0 * math.sin(b), zb + 5.6], [cx + 5.5 * math.cos(b), cy + 5.5 * math.sin(b), zb + 8.4]], 9), np.linspace(.32, .13, 9), 'M_Wood', 7, tint=LIV, bump=.07)
    roof(m, cx, cy, 7.4, zb + 8.8, 15, 36); zd = zb + 11.4; lath(m, cx, cy, [(3.3, zd - 1), (2.9, zd + .4), (2.7, zd + 5.6), (3.4, zd + 6.4), (3.5, zd + 6.8)], 'M_Stone', 24, tint=IV); [ring(m, cx, cy, zz, rr, .08) for zz, rr in ((zd + .5, 2.96), (zd + 6.7, 3.54))]
    for k in range(6): b = -math.pi / 2 + TAU * k / 6; window(m, (cx + 2.8 * math.cos(b), cy + 2.8 * math.sin(b), zd + 1.3), b, .95, 3.4)
    roof(m, cx, cy, 4.7, zd + 7.2, 15.5, 28)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):   # menara sudut
        x, y = cx + sx * 6.7, cy + sy * 3.6; lath(m, x, y, [(.1, top - 2.6), (.7, top - 1.4), (1.25, top - .2), (1.2, top + 5.4), (1.45, top + 6)], 'M_Stone', 14, tint=IV); ring(m, x, y, top - .1, 1.3, .06, n=18); ring(m, x, y, top + 5.9, 1.48, .06, n=18); window(m, (x, y + sy * 1.18, top + 2.4), sy * math.pi / 2, .6, 1.9, .06); roof(m, x, y, 2.0, top + 6.3, 6.4, 16)
    for sg in (-1, 1):
        tower(m, c, GX + sg * 10.9, 10.8, 3.7, 21.5, rh=13.5); tower(m, c, GX + sg * 9.6, 18.4, 2.1, 15, gal=2.3, rh=8, wn=4, roots=5, seg=18, face=math.pi / 2)
        # sayap galeri beratap menuju menara ujung
        p0, p1 = A(GX + sg * 13.6, 11.6, 0), A(GX + sg * 25.2, 15.2, 0); d = unit(p1 - p0); n = A(d[1], -d[0], 0) * (1 if d[0] > 0 else -1); ln = np.linalg.norm(p1 - p0); yw = math.atan2(n[1], n[0]); hz = 7.6
        for me in (m, c): me.beam(p0 + A(0, 0, hz / 2 - 1), p1 + A(0, 0, hz / 2 - 1), 5.2, hz + 2, mat='M_Stone' if me is m else 'x', tint=IV, ch=.01)
        prof = [(3.7, hz - .5), (2.6, hz + .75), (1.4, hz + 2.6), (.5, hz + 4.6), (0, hz + 5.4)]
        for s in (-1, 1): sheet(m, [[p0 + d * t + n * s * o_ + A(0, 0, h_) for o_, h_ in prof] for t in np.linspace(-.6, ln + .6, 6)], unit(n * s + A(0, 0, .8)), 'M_Shingle', ROOF, flat=False); m.tube([p0 + d * t + n * s * 3.7 + A(0, 0, hz - .5) for t in (-.5, ln + .5)], .10, 'M_Gold', 5); m.beam(p0 + n * s * 2.75 + A(0, 0, hz - .35), p1 + n * s * 2.75 + A(0, 0, hz - .35), .5, .4, mat='M_Wood', tint=LIV)
        m.tube([p0 + A(0, 0, hz + 5.4), p1 + A(0, 0, hz + 5.4)], .13, 'M_Gold', 6)
        for s in (-1, 1):
            for q in range(4): t = ln * (q + .5) / 4; window(m, p0 + d * t + n * s * 2.6 + A(0, 0, 1.9), yw if s > 0 else yw + math.pi, 1.35, 4.1, .11)
            for q in range(5): t = ln * q / 4; e = p0 + d * t; m.tube(spline([e + n * s * 4.6 - A(0, 0, .6), e + n * s * 3.5 + A(0, 0, 1.4), e + n * s * 2.8 + A(0, 0, 4.4), e + n * s * 3.0 + A(0, 0, hz - .3)], 9), np.linspace(.42, .15, 9), 'M_Bark', 7, bump=.14, uvs=1.3)
        for q in range(3): t = ln * (q + 1) / 4; e = p0 + d * t; lath(m, e[0], e[1], [(0, hz + 5.3), (.14, hz + 5.6), (.05, hz + 5.9), (0, hz + 7)], 'M_Gold', 6)
        tower(m, c, GX + sg * 27.2, 15.8, 2.7, 13.5, gal=2.6, rh=10, wn=5, seg=22)
    # plaza batu dan lantai lorong
    px, py = 0., -4.5; m.disc(0, 6.4, .07, 'M_Inlay', 64, uvmode='unit', c=(px, py)); 
    for r0, r1, mt, zz in ((6.4, 6.7, 'M_Gold', .085), (6.7, 12.2, 'M_Stone', .06), (12.2, 12.5, 'M_Gold', .075), (12.5, 13.2, 'M_Stone', .055)): m.disc(r0, r1, zz, mt, 72, c=(px, py), tint=(.86, .84, .8) if mt == 'M_Stone' else (1, 1, 1))
    m.deck([[-.6, 5.5, .05], [-1.8, 9, .055], [GX, 13, .055], [GX - .4, 17.5, .055], [-4.4, 21, .04]], 6.6, 'M_Stone', .3, tint=(.86, .84, .8))
    gate_portal(m, c); m.at(); c.at()
def gate_portal(m, c):
    """Portal perjalanan di sisi barat plaza; cincin menghadap plaza dan jalan masuk."""
    x, y = GT['portal'][0], GT['portal'][1] - AR['gerbang']['y']; yaw = math.radians(GT['portalYaw']); u, v = A(math.cos(yaw), math.sin(yaw), 0), A(-math.sin(yaw), math.cos(yaw), 0); o = A(x, y, 0); P = lambda a, b, z: o + u * a + v * b + A(0, 0, z)
    for k, (R, h) in enumerate(((5.2, .22), (4.5, .44), (3.8, .66))): lath(m, x, y, [(R, -.6), (R, h - .04), (R - .06, h)], 'M_Stone', 40, tint=IV); m.disc(0 if k == 2 else R - .8, R - .05, h, 'M_Stone', 40, c=(x, y), tint=(.9, .88, .84)); ring(m, x, y, h, R - .02, .035, n=40)
    lath(c, x, y, [(6.3, -.05), (3.7, .66), (0, .66)], 'x', 20)
    zc, R = 4.15, 3.05; B = np.linspace(0, TAU, 61)
    m.tube([P(.0, R * math.cos(b), zc + R * 1.08 * math.sin(b)) for b in B], .42 , 'M_Bark', 10, bump=.17, uvs=1.5, caps=False)
    for ph in (0, 2.1, 4.2): m.tube([P(.44 * math.cos(b * 7 + ph), (R + .44 * math.sin(b * 7 + ph)) * math.cos(b), zc + (R + .44 * math.sin(b * 7 + ph)) * 1.08 * math.sin(b)) for b in np.linspace(0, TAU, 141)], .075, 'M_Gold' if ph == 0 else 'M_Wood', 5, tint=(1, 1, 1) if ph == 0 else LIV, caps=False)
    for sx in (.36, -.36): m.tube([P(sx, (R - .34) * math.cos(b), zc + (R - .34) * 1.08 * math.sin(b)) for b in B], .07, 'M_Gold', 5, caps=False)
    n = 48; bb = np.linspace(0, TAU, n + 1)
    for s in (1, -1): V = [P(.02 * s, 0, zc)] + [P(.02 * s, 2.72 * math.cos(b), zc + 2.94 * math.sin(b)) for b in bb]; F = [[0, i, i + 1] for i in range(1, n + 1)]; m.add(V, np.tile(u * s, (n + 2, 1)), [[.5, .5]] + [[.5 + .5 * math.cos(b), .5 + .5 * math.sin(b)] for b in bb], F if s > 0 else [f[::-1] for f in F], 'M_Portal')
    for k in range(9): b = math.radians(-20 + 27.5 * k); L_ = 1.5 if k == 4 else .75 + .12 * (k % 2); q = lambda r: P(0, r * math.cos(b), zc + r * 1.08 * math.sin(b)); m.tube([q(R + .3), q(R + .3 + L_ * .5), q(R + .3 + L_)], [.16, .12, .01], 'M_Gold' if k % 2 == 0 else 'M_Wood', 6, tint=(1, 1, 1) if k % 2 == 0 else LIV)
    k = len(m.parts); m.lathe([(0, -.5), (.3, 0), (0, .5)], 'M_Pod', 6); shift(m, k, m.M @ P(.45, 0, zc + R * 1.08 + .1))
    for sg in (-1, 1):                               # akar memeluk cincin dan dua tiang lentera
        for q in range(4): m.tube(spline([P(-1.6 + q * 1.1, sg * (4.6 + .3 * q), .1), P(-.8 + q * .55, sg * 3.7, 1.0), P(0, sg * 3.45, 2.5), P(.1 * (q - 1.5), sg * (3.42 - .1 * q), 4.4 + q * .5)], 11), np.linspace(.42, .1, 11), 'M_Bark', 8, bump=.16, uvs=1.3)
        e = P(2.2, sg * 3.6, 0); lath(m, e[0], e[1], [(.5, .3), (.46, .9), (.26, 1.1), (.2, 3.1), (.34, 3.4), (.3, 3.55)], 'M_Stone', 12, tint=IV); ring(m, e[0], e[1], 3.45, .36, .04, n=16); lantern(m, e[0], e[1], 4.1, 2.0); c.tube([[e[0], e[1], 0], [e[0], e[1], 3.5]], .45, 'x', 7); c.tube([P(0, sg * 3.3, 0), P(0, sg * 3.3, 6)], .7, 'x', 7)
    c.quad([P(0, -3.2, 0), P(0, 3.2, 0), P(0, 3.2, 7), P(0, -3.2, 7)], 'x', two=True)
GO, GYAW = (GT['guild'][0], GT['guild'][1] - AR['gerbang']['y']), math.radians(GT['guildYaw'])          # ambang pintu guild (relatif pusat area) dan arah muka
def guild():
    a = AR['gerbang']; z0 = W['areaZ']['gerbang']; m, c = Mesh(), Mesh(); D, H_, HW, ez = GT['guildDepth'], 6.4, 6.6, 6.4; WD = (.80, .72, .62)
    for me in (m, c): me.at(a['x'] + GO[0], a['y'] + GO[1], z0, GYAW)
    fl = .14
    for me in (m, c):
        s = 'M_Stone' if me is m else 'x'; arch_wall(me, lambda u, z: [0, u, z], HW, ez, 2.7, 3.9, (1, 0, 0), s, IV); arch_wall(me, lambda u, z: [-.45, u, z], HW, ez, 2.7, 3.9, (-1, 0, 0), 'M_Planks' if me is m else 'x', WD)
        g = gothic(2.7, 3.9, 9); sheet(me, [[[x, p[0], p[1]] for x in (0, -.45)] for p in g], unit(np.repeat([[0, -p[0], 2 - p[1]] for p in g], 2, 0)), 'M_DarkWood' if me is m else 'x')
        for y in (-HW, HW): s_ = np.sign(y); sheet(me, [[[x, y, z] for z in (-1, 3, ez)] for x in (0, -D)], (0, s_, 0), s, IV); sheet(me, [[[x, y - s_ * .4, z] for z in (0, 3, ez)] for x in (-.45, -D + .4)], (0, -s_, 0), 'M_Planks' if me is m else 'x', WD)
        sheet(me, [[[-D, y, z] for z in (-1, 3, ez)] for y in (-HW, HW)], (-1, 0, 0), s, IV); sheet(me, [[[-D + .4, y, z] for z in (0, 3, ez)] for y in (-HW + .4, HW - .4)], (1, 0, 0), 'M_Planks' if me is m else 'x', WD)
        me.quad([[-D, -HW, fl], [.0, -HW, fl], [.0, HW, fl], [-D, HW, fl]], 'M_Planks' if me is m else 'x', [[0, 0], [4, 0], [4, 5], [0, 5]]); me.quad([[0, -3.4, fl], [2.9, -3.4, fl], [2.9, 3.4, fl], [0, 3.4, fl]], s, [[0, 0], [1, 0], [1, 2.4], [0, 2.4]], tint=(.9, .88, .84)); me.quad([[2.9, -3.4, fl], [3.6, -3.4, -.02], [3.6, 3.4, -.02], [2.9, 3.4, fl]], s, tint=(.9, .88, .84))
    m.quad([[-D, -HW, ez - .3], [-D, HW, ez - .3], [0, HW, ez - .3], [0, -HW, ez - .3]], 'M_DarkWood', [[0, 0], [5, 0], [5, 4], [0, 4]], n=(0, 0, -1), tint=(.8, .7, .6))
    # rangka kayu dan atap pelana melengkung, ridge ke arah muka
    for y in np.linspace(-HW, HW, 6):
        for x in (.05, -D - .05): m.beam([x, y, 3.9 if abs(y) < 2 and x > 0 else -.3], [x, y, ez], .26, tint=LIV)
    for x in np.linspace(-D, 0, 5):
        for s_ in (-1, 1): m.beam([x, s_ * (HW + .05), -.3], [x, s_ * (HW + .05), ez], .26, tint=LIV); m.tube(spline([[x, s_ * HW, 4.6], [x, s_ * (HW + .5), 5.4], [x, s_ * (HW + 1.2), 5.9]], 5), .09, 'M_Wood', 5, tint=LIV)
        m.beam([x, -HW, ez - .42], [x, HW, ez - .42], .24, tint=(.75, .66, .55))
    for zz in (3.95, ez - .1): m.beam([.08, -HW - .1, zz], [.08, HW + .1, zz], .24, tint=LIV); [m.beam([0, s_ * (HW + .08), zz], [-D, s_ * (HW + .08), zz], .24, tint=LIV) for s_ in (-1, 1)]; m.beam([-D - .08, -HW, zz], [-D - .08, HW, zz], .24, tint=LIV)
    pr = [(HW + 1.5, ez - .75), (HW - .5, ez + .7), (HW - 2.8, ez + 3.0), (1.6, ez + 5.6), (0, ez + 7.2)]
    for s_ in (-1, 1):
        sheet(m, [[[x, s_ * o_, h_ + .35 * max(0, (x + 1) / 2.4)] for o_, h_ in pr] for x in np.linspace(1.4, -D - 1.2, 8)], unit(A(0, s_, .8)), 'M_Shingle', ROOF, flat=False)
        for x in (1.42, -D - 1.22): m.tube([[x, s_ * o_, h_ + .06 + (.35 if x > 0 else 0)] for o_, h_ in pr], .16, 'M_Wood', 6, tint=LIV); m.tube([[x + (.16 if x > 0 else -.16), s_ * o_, h_ + .1 + (.35 if x > 0 else 0)] for o_, h_ in pr], .05, 'M_Gold', 5)
    m.tube([[1.5, 0, ez + 7.6], [-D - 1.2, 0, ez + 7.22]], .13, 'M_Gold', 6)
    for x, zz in ((1.5, ez + 7.5), (-D - 1.2, ez + 7.1)): k = len(m.parts); m.lathe([(0, 0), (.16, .3), (.06, .7), (0, 1.8)], 'M_Gold', 8); shift(m, k, m.M @ A(x, 0, zz))
    gb = [(-o_ * .96, h_) for o_, h_ in pr] + [(o_ * .96, h_) for o_, h_ in pr[-2::-1]]
    for x, w_ in ((.02, 1), (-D - .02, -1)): sheet(m, [[[x, yy, ez - .3 + (hh - ez + .3) * t] for t in (0, .5, 1)] for yy, hh in gb if hh >= ez - .8], (w_, 0, 0), 'M_Planks', (.92, .84, .72))
    # lambang guild: bintang kompas di atas pedang silang
    ex, ezc = .22, ez + 2.9; m.tube([[ex, 1.75 * math.cos(b), ezc + 1.75 * math.sin(b)] for b in np.linspace(0, TAU, 37)], .13, 'M_Gold', 7, caps=False); V = [[ex - .02, 0, ezc]] + [[ex - .02, 1.7 * math.cos(b), ezc + 1.7 * math.sin(b)] for b in np.linspace(0, TAU, 33)]; m.add(V, np.tile([1, 0, 0], (34, 1)), [[.5, .5]] + [[.5 + .3 * math.cos(b), .5 + .3 * math.sin(b)] for b in np.linspace(0, TAU, 33)], [[0, i, i + 1] for i in range(1, 33)], 'M_Cloth', (.35, .75, .55))
    for q in range(8): b = TAU * q / 8; R = 1.55 if q % 2 == 0 else .85; t = A(0, math.cos(b), math.sin(b)); e = A(0, -math.sin(b), math.cos(b)) * .2; o = A(ex, 0, ezc); [m.add([o + A(.14, 0, 0), o + t * R, o + t * .3 + e * s_], np.tile(unit(A(1, 0, 0) + e * s_ * 3), (3, 1)), [[0, 0], [1, 0], [0, 1]], [[0, 1, 2]] if s_ > 0 else [[0, 2, 1]], 'M_Gold') for s_ in (-1, 1)]
    for s_ in (-1, 1): d = unit(A(0, s_ * .72, .70)); o = A(ex + .06, 0, ezc); m.beam(o - d * 2.5, o + d * 2.6, .05, .2, mat='M_Stone', tint=(.8, .84, .86)); m.beam(o - d * 1.7 - np.cross(d, A(1, 0, 0)) * .5, o - d * 1.7 + np.cross(d, A(1, 0, 0)) * .5, .12, mat='M_Gold'); m.beam(o - d * 2.6, o - d * 1.7, .14, mat='M_DarkWood')
    # serambi, papan nama, jendela
    for y in (-3.2, 3.2): c.tube([[2.6, y, 0], [2.6, y, 4]], .22, 'x', 6); k = len(m.parts); m.lathe([(.34, 0), (.3, .5), (.17, .7), (.15, 3.3), (.3, 3.7), (.3, 3.9)], 'M_Wood', 9, tint=LIV); shift(m, k, m.M @ A(2.6, y, 0)); lantern(m, 2.6, y * 1.0 + (.55 if y > 0 else -.55), 3.0, 1.6)
    sheet(m, [[[x, y, zz] for x, zz in ((0, 5.5), (1.6, 4.7), (3.3, 4.05))] for y in (-4.1, 4.1)], (0.4, 0, 1), 'M_Shingle', ROOF); m.beam([2.6, -4, 3.95], [2.6, 4, 3.95], .22, tint=LIV); m.tube([[3.3, -4.1, 4.05], [3.3, 4.1, 4.05]], .07, 'M_Gold', 5)
    m.tube([[-.0, p[0], p[1] - .1] for p in gothic(2.9, 4.05, 11)], .17, 'M_Wood', 7, tint=LIV); [m.beam([.1 + .02, s_ * 1.4 + s_ * 0, .2], [1.35, s_ * 1.75, .2 + .0], .1, mat='M_DarkWood') for s_ in ()]
    for s_ in (-1, 1): m.beam([.12, s_ * 1.5, 1.9], [.12 + .5, s_ * 2.72, 1.9], .1, 3.2, mat='M_DarkWood', tint=(1, .9, .8), ch=.02); window(m, (.03, s_ * 4.6, 1.1), 0, 1.5, 2.5, .1); window(m, (.03, s_ * 3.4, 4.35), 0, .8, 1.6, .07); window(m, (.03, s_ * 5.2, 4.35), 0, .8, 1.6, .07); m.add(*banner(.35, s_ * 6.1, 5.9, 0, 1.1, 3.6))
    for x in (-2.2, -5.5, -8.8):
        for s_ in (-1, 1): window(m, (x, s_ * (HW + .02), 1.3), s_ * math.pi / 2, 1.4, 2.4, .1); window(m, (x, s_ * (HW - .41), 1.3), -s_ * math.pi / 2, 1.4, 2.4, .08); window(m, (x, s_ * (HW + .02), 4.3), s_ * math.pi / 2, .9, 1.6, .07)
    k = len(m.parts); m.lathe([(1.0, -1), (.95, 6), (.8, 9), (.72, 13.6), (.95, 13.8), (.95, 14.2), (.6, 14.2), (.5, 13.6)], 'M_Stone', 10, tint=(.8, .78, .74)); shift(m, k, m.M @ A(-D + 1.6, HW + .3, 0)); c.tube([m_ for m_ in ([-D + 1.6, HW + .3, -1], [-D + 1.6, HW + .3, 8])], 1., 'x', 8)
    # isi ruang: meja layan, rak, meja bundar, bangku
    for me in (m, c): me.beam([-8.2, -3.4, fl + .55], [-8.2, 3.4, fl + .55], .8, 1.1, mat='M_DarkWood' if me is m else 'x', tint=(1.1, 1, .85), ch=.02)
    m.beam([-8.2, -3.6, fl + 1.14], [-8.2, 3.6, fl + 1.14], 1.05, .1, tint=LIV); [m.beam([-7.78, y, fl + .1], [-7.78, y, fl + 1.05], .1, mat='M_Gold') for y in np.linspace(-3.2, 3.2, 7)]; r = np.random.default_rng(8)
    for zz in (.9, 1.8, 2.7, 3.6): m.beam([-D + .7, -4, zz], [-D + .7, 4, zz], .5, .07, tint=LIV); [lath(m, *(A(-D + .7, y, 0)[:2]), [(0, zz + .04), (.1, zz + .05), (.13, zz + .2), (.05, zz + .33), (.06, zz + .4)], ['M_Glass', 'M_Gold', 'M_Shingle'][int(r.integers(3))], 7) for y in np.linspace(-3.6, 3.6, 13) + r.uniform(-.1, .1, 13)]
    [m.beam([-D + .7, y, .1], [-D + .7, y, 4], .12, .5, tint=LIV) for y in (-4.05, -1.35, 1.35, 4.05)]
    for x, y in ((-2.9, -4.1), (-2.9, 4.1), (-5.7, 4.1)):
        k = len(m.parts); m.lathe([(.5, fl), (.14, fl + .12), (.12, fl + .7), (.4, fl + .78), (.95, fl + .8), (.95, fl + .88), (0, fl + .88)], 'M_Wood', 16, tint=LIV); [m.lathe([(.26, fl + .42), (.28, fl + .5), (0, fl + .5)], 'M_DarkWood', 9) for _ in range(4)]
        shift(m, k, m.M @ A(x, y, 0)); [shift(m, k + 1 + j, m.M @ A(1.4 * math.cos(j * 1.57 + .5), 1.4 * math.sin(j * 1.57 + .5), 0)) for j in range(4)]; [m.beam([x + 1.4 * math.cos(j * 1.57 + .5), y + 1.4 * math.sin(j * 1.57 + .5), fl], [x + 1.4 * math.cos(j * 1.57 + .5), y + 1.4 * math.sin(j * 1.57 + .5), fl + .45], .12) for j in range(4)]; c.tube([[x, y, 0], [x, y, .95]], .95, 'x', 8); lantern(m, x, y, fl + 1.12, .8)
    for x, y in ((-3, 0), (-6.2, 0)): lantern(m, x, y, 4.6, 2.2); m.tube([[x, y, 5.2], [x, y, ez - .3]], .025, 'M_Gold', 4)
    board(m, c, -5.6, -HW + .5, math.pi / 2, fl); board(m, c, 3.4, 5.2, 0, 0., True); m.at(); c.at(); out('guild', m, c, 1.2)
def board(m, c, x, y, yaw, z, roofed=False):
    u, v = A(math.cos(yaw), math.sin(yaw), 0), A(-math.sin(yaw), math.cos(yaw), 0); o = A(x, y, z); r = np.random.default_rng(31); m.beam(o - v * 1.35 + A(0, 0, 1.75), o + v * 1.35 + A(0, 0, 1.75), .1, 1.6, mat='M_Planks', tint=(.8, .7, .58), ch=.02); [m.beam(o + v * s * 1.4 - A(0, 0, .3), o + v * s * 1.4 + A(0, 0, 2.75), .15, tint=LIV) for s in (-1, 1)]; [m.beam(o - v * 1.5 + A(0, 0, h), o + v * 1.5 + A(0, 0, h), .15, tint=LIV) for h in (.95, 2.6)]; c.quad([o - v * 1.4, o + v * 1.4, o + v * 1.4 + A(0, 0, 2.6), o - v * 1.4 + A(0, 0, 2.6)], 'x', two=True)
    for i in range(11): p = o + u * (.075 + .004 * i) + v * (-1.1 + 2.2 * ((i * .618) % 1)) + A(0, 0, 1.25 + .5 * (i % 3) * .85 + r.uniform(-.05, .05)); w, h, t = r.uniform(.2, .3), r.uniform(.28, .4), r.uniform(-.1, .1); e, f = v * math.cos(t) + A(0, 0, math.sin(t)), A(0, 0, math.cos(t)) - v * math.sin(t); m.quad([p - e * w / 2 - f * h / 2, p + e * w / 2 - f * h / 2, p + e * w / 2 + f * h / 2, p - e * w / 2 + f * h / 2], 'M_Stone', [[0, 0], [.1, 0], [.1, .1], [0, .1]], n=u, tint=(1, .95, .8)); k = len(m.parts); m.lathe([(0, -.02), (.025, 0), (0, .03)], 'M_Gold', 5); shift(m, k, m.M @ (p + f * h * .4 + u * .02))
    if roofed: [sheet(m, [[o + v * t + u * s * q + A(0, 0, h) for q, h in ((.55, 2.65), (.25, 2.85), (0, 3.2))] for t in (-1.75, 1.75)], unit(u * s + A(0, 0, 1)), 'M_Shingle', ROOF) for s in (-1, 1)]; m.tube([o - v * 1.8 + A(0, 0, 3.22), o + v * 1.8 + A(0, 0, 3.22)], .06, 'M_Gold', 5)
if __name__ == '__main__':
    for p in sys.argv[1:]: reset(); globals()[p](); save_blend('zona_' + p)

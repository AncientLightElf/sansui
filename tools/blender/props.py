"""Modul: pagar, lentera, rumah dahan, kios, perabot arena/pasar, menara pengintai."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
G1, G2 = (.95, .95, .95), (.78, .8, .82)
LIV = (.86, .8, .72)
def lantern(m, x, y, z, s=1., mat='M_Lantern', lod=0):
    seg = 6
    if lod: m.lathe([(0, z - .3 * s), (.15 * s, z - .1 * s), (.17 * s, z + .1 * s), (.02 * s, z + .34 * s)], mat, 5); m.parts[-1][0][:, :2] += [x, y]; return
    def shift(k): 
        for p in m.parts[k:]: p[0][:, 0] += x; p[0][:, 1] += y
    k = len(m.parts); m.lathe([(.02 * s, z - .2 * s), (.11 * s, z - .14 * s), (.135 * s, z + .06 * s), (.09 * s, z + .2 * s)], mat, seg); m.lathe([(.0, z + .4 * s), (.03 * s, z + .33 * s), (.07 * s, z + .25 * s), (.18 * s, z + .17 * s), (.17 * s, z + .15 * s), (.0, z + .16 * s)][::-1], 'M_Gold', seg); m.lathe([(0, z - .32 * s), (.03 * s, z - .27 * s), (.12 * s, z - .2 * s), (.12 * s, z - .16 * s), (0, z - .15 * s)], 'M_Gold', seg)
    for i in range(seg): a = 2 * math.pi * i / seg; c, q = math.cos(a), math.sin(a); m.tube([[c * .125 * s, q * .125 * s, z - .17 * s], [c * .15 * s, q * .15 * s, z + .05 * s], [c * .105 * s, q * .105 * s, z + .2 * s]], .011 * s, 'M_Gold', 4, caps=False)
    shift(k)
def rail(m, lod, mat='M_Wood', gold=True, tint=G1):
    if lod: m.beam([0, 0, 0], [0, 0, 1.08], .13, mat=mat, tint=tint); m.beam([0, 0, 1.02], [2, 0, 1.02], .11, mat=mat, tint=tint); m.beam([0, 0, .16], [2, 0, .16], .07, mat=mat, tint=tint); m.beam([.1, 0, .2], [1.9, 0, .95], .05, mat=mat, tint=tint); m.beam([.1, 0, .95], [1.9, 0, .2], .05, mat=mat, tint=tint); return
    m.tube([[0, 0, -.05], [0, 0, .2], [0, 0, .9], [0, 0, 1.08]], [.085, .07, .062, .085], mat, 7, tint=tint); m.lathe([(.0, 1.06), (.075, 1.08), (.06, 1.15), (0, 1.25)], 'M_Gold' if gold else mat, 7)
    x = np.linspace(0, 2, 7); m.tube(np.c_[x, x * 0, 1.0 + .02 * np.sin(x * math.pi)], .058, mat, 7, tint=tint, caps=False, flat=.8); m.tube(np.c_[x, x * 0, .15 + 0 * x], .036, mat, 5, tint=tint, caps=False)
    x = np.linspace(0, 2, 13)
    for ph in (0, 1): m.tube(np.c_[x, x * 0 + (.012 if ph else -.012), .56 + .39 * np.cos(x * math.pi + ph * math.pi)], .024, mat, 5, tint=tint, caps=False)
    for c in (.5, 1.5): m.tube(np.c_[np.array([-.17, -.13, 0, .13, .17]) + c, np.zeros(5), [.17, .5, .92, .5, .17]], .015, mat, 4, tint=tint, caps=False)
def rope_rail(m, lod):
    m.beam([0, 0, -.2], [0, 0, 1.05], .09, tint=G2)
    for z in (1.0, .55): m.tube(np.c_[np.linspace(0, 1, 2 if lod else 5) * 2, np.zeros(2 if lod else 5), z - .06 * np.sin(np.linspace(0, 1, 2 if lod else 5) * math.pi)], .028, 'M_Cloth', 3 if lod else 5, tint=(.62, .5, .34), caps=False)
def fence(m, lod):
    s = 5 if lod else 8; m.tube([[0, 0, -.35], [.02, 0, .4], [0, .02, 1.1]], [.105, .09, .08], 'M_Bark', s, bump=.12, uvs=1.1); m.tube([[0, 0, 1.1], [0, 0, 1.13]], [.082, .05], 'M_Wood', s)
    x = np.linspace(-.08, 2.08, 3 if lod else 6)
    for z, q in ((.92, .03), (.5, -.04)): m.tube(np.c_[x, .03 * np.sin(x * 3 + z), z + q * np.sin(x * 2.2)], .05, 'M_Bark', 4 if lod else 6, bump=.15, uvs=.9, caps=not lod)
def lantern_post(m, lod):
    s = 5 if lod else 8; m.tube(spline([[0, 0, -.1], [.02, 0, .8], [-.03, .02, 1.7], [0, 0, 2.45]], 3 if lod else 8), np.linspace(.1, .05, 3 if lod else 8), 'M_Wood', s, tint=LIV)
    if not lod:
        for sg in (-1, 1): m.tube(spline([[0, 0, 1.9], [0, sg * .22, 2.2], [0, sg * .24, 2.62], [0, 0, 3.02]], 8), .022, 'M_Wood', 5, tint=LIV)
        m.lathe([(.2, -.02), (.17, .08), (.09, .16)], 'M_Stone', 8)
    lantern(m, 0, 0, 2.66, 1.05, lod=lod)
def lantern_hook(m, lod):
    n = 5 if lod else 12; P = spline([[0, 0, -.25], [-.05, .03, .8], [.05, 0, 1.7], [-.02, 0, 2.5], [.2, 0, 2.88], [.5, 0, 2.8], [.56, 0, 2.62]], n); m.tube(P, np.linspace(.105, .035, n), 'M_Bark', 5 if lod else 8, bump=.1, uvs=.9); lantern(m, .56, 0, 2.2, 1.15, lod=lod)
def lantern_wall(m, lod, mat='M_Lantern'):
    m.tube(spline([[-.5, 0, .2], [-.1, 0, .4], [.25, 0, .42], [.42, 0, .3]], 3 if lod else 7), .045, 'M_Wood', 4 if lod else 6, tint=LIV); lantern(m, .42, 0, -.1, 1.2, mat, lod)

# ---------------------------------------------------------------- rumah
def walls(m, plan, H, ops, mat, t=.16, lean=0., tint=(1, 1, 1), seg=36, col=False):
    """ops: (theta, setengah sudut, ambang, tinggi puncak, spring). Kolom tepat di tepi bukaan agar lengkung mulus."""
    ths = [np.linspace(-math.pi, math.pi, seg + 1)]
    for c, h, *_ in ops: ths.append(c + h * np.linspace(-1, 1, 3 if col else 11)); ths.append([c - h - 1e-4, c + h + 1e-4])
    th = np.unique(np.concatenate([(np.asarray(x) + math.pi) % (2 * math.pi) - math.pi for x in ths] + [[math.pi]])); segs = []
    for a, b in zip(th[:-1], th[1:]):
        if b - a < 5e-5: continue
        mid = (a + b) / 2; op = next((o for o in ops if abs((mid - o[0] + math.pi) % (2 * math.pi) - math.pi) < o[1]), None)
        if op is None: segs.append((a, b, (0, 0), (H, H)))
        else:
            tp = lambda x: op[2] + float(gothic_top(((x - op[0] + math.pi) % (2 * math.pi) - math.pi) / op[1], 2, op[3] - op[2])); 
            if op[2] > 0: segs.append((a, b, (0, 0), (op[2], op[2])))
            segs.append((a, b, (tp(a), tp(b)), (H, H)))
    ts = TEX.get(mat, 1.)
    for a, b, lo, hi in segs:
        for off, flip in ((0, False), (-t, True)):
            P = []; UV = []; N = []
            for x, z0, z1 in ((a, lo[0], hi[0]), (b, lo[1], hi[1])):
                r = plan(x) + off; P.append([[math.cos(x) * (r + lean * z / H), math.sin(x) * (r + lean * z / H), z] for z in (z0, z1)]); UV.append([[z / ts, x * r / ts] for z in (z0, z1)]); N.append([[math.cos(x), math.sin(x), 0]] * 2)
            m.grid(P, UV, mat, tint, flip=flip, N=np.array(N) * (-1 if flip else 1))
def arch_frame(m, c, plan, half, sill, top, r=.09, mat='M_Wood', tint=LIV, lod=0, lean=0, H=1, out=.05, window=False):
    q = gothic(2, top - sill, 4 if lod else 9); P = [[math.cos(c + y * half) * (plan(c + y * half) + out + lean * (z + sill) / H), math.sin(c + y * half) * (plan(c + y * half) + out + lean * (z + sill) / H), z + sill] for y, z in q]; m.tube(P, r, mat, 4 if lod else 7, tint=tint)
    if window:
        i = -.09; G_ = [[math.cos(c + y * half) * (plan(c) + i), math.sin(c + y * half) * (plan(c) + i), z + sill] for y, z in q]; n = len(G_); f = [[0, k, k + 1] for k in range(1, n - 1)]; uv = np.array([[y * .5 + .5, z / (top - sill)] for y, z in q])
        for s_ in (1, -1): m.add(G_, np.tile([math.cos(c) * s_, math.sin(c) * s_, 0], (n, 1)), uv, f if s_ < 0 else [x[::-1] for x in f], 'M_Window')
        if not lod:
            rr = plan(c) - .02; pt = lambda y, z: [math.cos(c + y * half) * rr, math.sin(c + y * half) * rr, z + sill]; h = top - sill
            m.tube([pt(0, 0), pt(0, h * .55), pt(0, h)], .02, mat, 4, tint=tint, caps=False)
            for sg in (-1, 1): m.tube([pt(sg * y, z) for y, z in ((1, h * .28), (.5, h * .5), (0, h * .8))], .016, mat, 4, tint=tint, caps=False); m.tube([pt(sg * y, z) for y, z in ((0, h * .1), (.5, h * .34), (.96, h * .6))], .016, mat, 4, tint=tint, caps=False)
def interior(m, x0):
    m.at(x0); m.disc(0, 3.0, .03, 'M_Planks', 20)
    m.beam([-2.1, -1.1, .42], [-2.1, 1.1, .42], 1.0, .16, 'M_Wood'); m.beam([-2.1, -1.05, .56], [-2.1, 1.0, .56], .92, .18, 'M_Cloth', tint=(.36, .5, .34)); m.beam([-2.1, -1.0, .7], [-2.1, -.62, .7], .7, .14, 'M_Cloth', tint=(.86, .82, .7))
    m.lathe([(.0, .74), (.46, .74), (.46, .68), (.08, .66), (.07, .1), (.24, 0)][::-1], 'M_Wood', 10); [m.parts[-1][0].__iadd__(A(.3, 1.6, 0))]
    lantern(m, .3, 1.6, 1.02, .7); m.at()
def house_a(m, lod, col=False):
    x0 = -1.7; H = 2.75; plan = lambda t: 3.05; ops = [(0, .27, 0, 2.35, 0)] + [(a, .2, .85, 2.2, 0) for a in (.95, -.95, 2.2, -2.2)]
    m.at(x0); walls(m, plan, H, ops, 'M_Wood', lean=.28, tint=(1.12, 1.02, .9), seg=12 if lod or col else 36, col=col)
    if col: m.lathe([(4.3, 2.55), (2.2, 3.7), (0, 6.2)], 'x', 10); m.at(); return
    for o in ops: arch_frame(m, o[0], plan, o[1], o[2], o[3], .085, lod=lod, lean=.28, H=H, window=o[2] > 0)
    n = 5 if lod else 11
    for k in range(n):
        a = .47 + (2 * math.pi - .94) * k / (n - 1); c, s = math.cos(a), math.sin(a); m.tube(spline([[c * 3.35, s * 3.35, -.5], [c * 3.16, s * 3.16, .8], [c * 3.36, s * 3.36, 2.1], [c * 4.0, s * 4.0, 2.72]], 3 if lod else 7), [.15, .1, .06] if lod else np.linspace(.17, .06, 7), 'M_Bark', 4 if lod else 6, bump=.1, uvs=1.)
    pr = [(4.42, 2.5), (4.25, 2.72), (3.5, 3.05), (2.45, 3.62), (1.45, 4.5), (.7, 5.5), (.24, 6.35), (.05, 6.7)]; m.lathe(pr[::2] + pr[-1:] if lod else pr, 'M_Shingle', 9 if lod else 28, wob=.012, urep=16)
    m.lathe([(4.42, 2.5), (3.0, 2.72), (0, 3.4)], 'M_DarkWood', 9 if lod else 20, flip=True, tint=(1.2, 1.1, 1)); 
    if not lod: m.tube([[4.42 * math.cos(a), 4.42 * math.sin(a), 2.5 + .05 * math.sin(a * 5)] for a in np.linspace(0, 2 * math.pi, 33)], .055, 'M_Wood', 5, tint=LIV, caps=False); m.lathe([(.0, 6.6), (.12, 6.75), (.05, 6.95), (.09, 7.05), (0, 7.5)], 'M_Gold', 7); m.at(); interior(m, x0); lantern(m, 1.75, 1.05, 2.12, 1.)
    m.at()
def house_b(m, lod, col=False):
    x0 = -1.5; H = 2.5; n4 = 3.4; plan = lambda t: 1 / ((abs(math.cos(t)) / 2.75) ** n4 + (abs(math.sin(t)) / 3.9) ** n4) ** (1 / n4)
    ops = [(0, .25, 0, 2.3, 0)] + [(a, .17, .8, 2.1, 0) for a in (.62, -.62, 1.57, -1.57, math.pi - .5, math.pi + .5)]
    m.at(x0); walls(m, plan, H, ops, 'M_Wood', tint=(1.05, .95, .84), seg=16 if lod or col else 44, col=col)
    n = 5 if lod or col else 25; m2 = 5 if lod or col else 11; ys = np.linspace(-5.1, 5.1, n); P = np.zeros((2 * m2 - 1, n, 3)); UV = np.zeros((2 * m2 - 1, n, 2))
    for i in range(2 * m2 - 1):
        u = abs(i - m2 + 1) / (m2 - 1); sg = np.sign(i - m2 + 1)
        ridge = 4.65 + .95 * (np.abs(ys) / 5.1) ** 2.2; z = ridge - (ridge - 2.28) * (u ** .72) - .12 * np.sin(u * math.pi); P[i] = np.c_[np.full(n, sg * u * 3.75 * 1.0) * (1 - .10 * (np.abs(ys) / 5.1) ** 2), ys * (1 - .12 * u), z]; UV[i] = np.c_[ys / 1.7, np.full(n, u * 5 / 1.7)]
    m.grid(P, UV, 'M_Shingle' if not col else 'x', flip=False)
    if col: m.at(); return
    Q = P.copy(); Q[..., 2] -= .13; m.grid(Q, UV, 'M_DarkWood', flip=True, tint=(1.2, 1.1, 1.))
    for e in (0, -1): m.tube(P[:, e][:: 2 if lod else 1] + A(0, 0, -.05), .09, 'M_Wood', 4 if lod else 6, tint=LIV)
    for i in (0, -1): m.tube(P[i][:: 2 if lod else 1] + A(0, 0, -.06), .06, 'M_Wood', 4 if lod else 5, tint=LIV)
    m.tube(P[m2 - 1] + A(0, 0, .02), .1, 'M_Wood', 4 if lod else 6, tint=LIV)
    for o in ops: arch_frame(m, o[0], plan, o[1], o[2], o[3], .08, lod=lod, window=o[2] > 0)
    for sg in (-1, 1):                              # dinding pelana di atas dinding
        yy = sg * 3.72; xs = np.linspace(-2.5, 2.5, 5 if lod else 11); top = np.interp(np.abs(xs) / 3.75, np.linspace(0, 1, m2), [P[m2 - 1 + k][np.argmin(np.abs(ys - yy)), 2] for k in range(m2)]) - .1; m.grid(np.stack([np.c_[xs, xs * 0 + yy, xs * 0 + 2.4], np.c_[xs, xs * 0 + yy, top]]), np.stack([np.c_[xs * 0, xs], np.c_[top - 2.4, xs]]) / 1.6, 'M_Wood', flip=sg > 0, tint=(1.05, .95, .84))
    if not lod:
        for k in range(12): a = .4 + (2 * math.pi - .8) * k / 11; r = plan(a) + .06; c, s = math.cos(a), math.sin(a); m.tube(spline([[c * (r + .25), s * (r + .25), -.4], [c * r, s * r, 1.], [c * r, s * r, 2.0], [c * (r + .5), s * (r + .3), 2.62]], 6), np.linspace(.15, .07, 6), 'M_Bark', 6, bump=.1, uvs=1.)
        m.at(); interior(m, x0); lantern(m, 1.85, .95, 2.0, 1.)
    m.at()
def house_c(m, lod, col=False):
    x0 = -1.7; H = 2.35; plan = lambda t: 2.95; ops = [(0, .28, 0, 2.2, 0)] + [(a, .24, .7, 2.0, 0) for a in (1.15, -1.15, 2.5, -2.5)]
    m.at(x0); walls(m, plan, H, ops, 'M_InnerBark', tint=(.95, .88, .78), seg=12 if lod or col else 36, col=col)
    if col: m.lathe([(3.6, 2.3), (2.8, 4.2), (0, 6)], 'x', 10); m.at(); return
    for o in ops: arch_frame(m, o[0], plan, o[1], o[2], o[3], .1, 'M_Bark', (1, 1, 1), lod=lod, window=o[2] > 0)
    nl = 7
    for k in range(nl):                             # atap kelopak daun tumpang tindih
        for ring, (r0, z0, h) in enumerate([(3.85, 2.12, 3.1), (2.6, 3.5, 2.7)] if not lod else [(3.8, 2.15, 3.7)]):
            a = 2 * math.pi * (k + ring * .5) / nl; n, w = (3, 3) if lod else (7, 7); P = np.zeros((w, n, 3)); UV = np.zeros((w, n, 2))
            for i, u in enumerate(np.linspace(-1, 1, w)):
                for j, t in enumerate(np.linspace(0, 1, n)):
                    r = r0 * (1 - t ** 1.7) + .05; hw = (.62 if not lod else .5) * (1 - (1 - t) ** 3 * .75) if t < .5 else .62; b = a + u * hw * (1.0 - .1 * t); rr = r + .1 * (1 - u * u) - .02 * ring + (.16 * (1 - t) if t < .3 else 0); P[i, j] = [rr * math.cos(b), rr * math.sin(b), z0 + h * math.sin(t * math.pi / 2) ** 1.05 + (.22 * u * u * (1 - t))]; UV[i, j] = [u * 1.2 + k * .3, t * 2.6]
            m.grid(P, UV, 'M_Shingle', tint=(1.0, 1.22, .86)); m.grid(P - A(0, 0, .04), UV, 'M_DarkWood', flip=True)
            if not lod: m.tube(P[w // 2] + A(0, 0, .03), .035, 'M_Wood', 4, tint=LIV, caps=False)
    m.lathe([(.0, 5.9), (.3, 6.0), (.16, 6.3), (.06, 6.9), (0, 7.4)], 'M_Wood', 5 if lod else 9, tint=LIV)
    if not lod:
        for k in range(9): a = .5 + (2 * math.pi - 1.) * k / 8; c, s = math.cos(a), math.sin(a); m.tube(spline([[c * 3.5, s * 3.5, -.5], [c * 3.02, s * 3.02, .7], [c * 3.08, s * 3.08, 1.7], [c * 3.6, s * 3.6, 2.4]], 7), np.linspace(.2, .07, 7), 'M_Bark', 7, bump=.14, uvs=1.)
        m.at(); interior(m, x0); lantern(m, 1.7, 1.05, 2.05, 1.)
    m.at()
def house_platform(m, lod, col=False):
    R = 6.35
    if col: m.disc(0, R, 0, 'x', 16); m.lathe([(R, 0), (R, -.3), (0, -.3)][::-1], 'x', 12); return
    m.disc(0, R, 0, 'M_Planks', 14 if lod else 40, rings=1 if lod else 2); m.lathe([(0, -.24), (R - .1, -.24), (R + .04, -.12), (R, 0)], 'M_DarkWood', 14 if lod else 40, tint=(1.3, 1.2, 1.05))
    n = 5 if lod else 9
    for k in range(n):                              # penyangga melengkung menuju dahan (arah +X, bawah)
        a = 2 * math.pi * k / n; c, s = math.cos(a), math.sin(a); e = A(6.6, 0, -4.6); m.tube(spline([[c * 5.6, s * 5.6, -.2], [c * 4.0 + .6, s * 4.0, -1.0], [c * 1.8 + 2.4, s * 1.8, -2.7], [e[0] + c * .5, s * .7, e[2] - .5]], 4 if lod else 9), np.linspace(.17, .42, 4 if lod else 9), 'M_Bark', 5 if lod else 7, bump=.14, uvs=1.6)
    if not lod: 
        for r in (2.2, 4.4): m.tube([[r * math.cos(a), r * math.sin(a), -.3] for a in np.linspace(0, 2 * math.pi, 25)], .1, 'M_Wood', 5, caps=False)
def awning(m, w, d, z0, z1, tint, lod, sag=.22, mat='M_Cloth'):
    n = 5 if lod else 11; P = np.zeros((n, n, 3)); UV = np.zeros((n, n, 2))
    for i, u in enumerate(np.linspace(-1, 1, n)):
        for j, v in enumerate(np.linspace(-1, 1, n)): P[i, j] = [v * d / 2 * (1 - .06 * u * u), u * w / 2 * (1 - .08 * (1 - v * v)), z0 + (z1 - z0) * (1 - v) / 2 - sag * (1 - u * u) * (1 - v * v) - .10 * (1 - abs(v))]; UV[i, j] = [u * w / 2, v * d / 2]
    m.grid(P, UV, mat, tint, flip=True); m.grid(P - A(0, 0, .015), UV, mat, tuple(np.array(tint) * .75))
    if not lod: 
        e = P[:, -1]; q = e.copy(); q[:, 2] -= .22 + .05 * np.cos(np.arange(n) * math.pi); 
        for f in (0, 1): m.grid(np.stack([e, q]), np.stack([np.c_[e[:, 1], e[:, 1] * 0], np.c_[e[:, 1], e[:, 1] * 0 + .25]]), mat, tint, flip=bool(f))
def crate(m, x, y, z, s=.5, yaw=0):
    M0, T0 = m.M, m.T; m.M = M0 @ rotz(yaw); m.T = T0 + M0 @ A(x, y, z)
    for q in (-1, 1):
        for h in (.1, .3, .5): m.beam([-s / 2, q * s / 2, h * s * 1.3], [s / 2, q * s / 2, h * s * 1.3], .03, .16 * s * 1.3, tint=G2); m.beam([q * s / 2, -s / 2, h * s * 1.3], [q * s / 2, s / 2, h * s * 1.3], .03, .16 * s * 1.3, tint=G2)
    m.beam([-s / 2, 0, .05], [s / 2, 0, .05], s * .96, .04, tint=G2); m.M, m.T = M0, T0
def basket(m, x, y, z, r=.24, fruit=(.62, .2, .1), rng=None):
    k = len(m.parts); m.lathe([(0, .02), (r * .72, .02), (r, r * .9), (r * 1.06, r * .95), (r * .92, r * .9)], 'M_Cloth', 10, tint=(.55, .4, .22)); m.lathe([(r * .92, r * .8), (r * .5, r * 1.0), (0, r * 1.05)], 'M_Cloth', 8, tint=tuple(np.array(fruit) * .8)); rng = rng or np.random.default_rng(1)
    for i in range(9): a, q = rng.uniform(0, 6.28), r * .72 * math.sqrt(rng.uniform()); c = A(q * math.cos(a), q * math.sin(a), r * 1.0 + .03); m.lathe([(0, -.055), (.045, -.035), (.06, 0), (.04, .04), (0, .05)], 'M_Cloth', 6, tint=tuple(np.array(fruit) * rng.uniform(.8, 1.25))); m.parts[-1][0].__iadd__(c)
    for p in m.parts[k:]: p[0].__iadd__(A(x, y, z))
def stall(m, lod, v, col=False):
    w, tint = {'a': (4.6, (.86, .80, .66)), 'b': (4.0, (.52, .15, .12)), 'c': (5.0, (.34, .44, .28))}[v]; d = 2.6; r = np.random.default_rng(ord(v))
    if col: m.beam([.75, -w / 2 + .2, .47], [.75, w / 2 - .2, .47], .8, .94, 'x'); [m.beam([x, y, 0], [x, y, 2.5], .2, mat='x') for x in (-1.2, 1.25) for y in (-w / 2, w / 2)]; return
    for x, z in ((-1.2, 2.95), (1.25, 2.4)):
        for y in (-w / 2, w / 2): m.tube(spline([[x, y, -.2], [x + .04, y, .9], [x - .03, y * .99, 1.8], [x, y, z]], 3 if lod else 6), np.linspace(.09, .065, 3 if lod else 6), 'M_Bark', 5 if lod else 7, bump=.1, uvs=.9)
        m.tube([[x, -w / 2 - .2, z], [x, 0, z + .05], [x, w / 2 + .2, z]], .06, 'M_Wood', 5, tint=LIV)
    awning(m, w + .5, d + .7, 2.42, 3.0, tint, lod); m.beam([.75, -w / 2 + .15, .9], [.75, w / 2 - .15, .9], .85, .07, 'M_Planks'); m.beam([1.08, -w / 2 + .2, .5], [1.08, w / 2 - .2, .5], .05, .75, 'M_Wood', tint=G2)
    for y in (-w / 2 + .3, w / 2 - .3): m.beam([.5, y, 0], [.5, y, .88], .1, tint=G2); m.beam([1., y, 0], [1., y, .88], .1, tint=G2)
    if lod: return
    m.beam([-1.05, -w / 2 + .2, 1.0], [-1.05, w / 2 - .2, 1.0], .4, .05); m.beam([-1.05, -w / 2 + .2, 1.6], [-1.05, w / 2 - .2, 1.6], .35, .05)
    fr = [(.62, .2, .1), (.75, .5, .12), (.3, .42, .1), (.42, .16, .3), (.7, .62, .3)]
    for i in range(6): basket(m, .72 + r.uniform(-.1, .1), -w / 2 + .5 + (w - 1) * i / 5, .94, r.uniform(.17, .24), fr[int(r.integers(5))], r)
    for i in range(7):
        k = len(m.parts); h = r.uniform(.2, .34); q = r.uniform(.06, .1); m.lathe([(0, 0), (q * .8, 0), (q, h * .4), (q * .5, h * .75), (q * .4, h * .95), (q * .55, h)], 'M_MossRock' if i % 3 else 'M_Gold', 8, tint=(1.5, .95, .7)); [p[0].__iadd__(A(-1.05, -w / 2 + .4 + (w - .8) * i / 6, 1.03 + .6 * (i % 2))) for p in m.parts[k:]]
    crate(m, 1.6, w / 2 - .1, 0, .55, .3); crate(m, 1.75, -w / 2 + .1, 0, .5, -.2); basket(m, 1.65, w / 2 - .85, 0, .27, fr[2], r); lantern(m, 1.2, -w / 2 + .4, 2.0, .9); lantern(m, 1.2, w / 2 - .4, 2.0, .9)
def bench(m, lod, col=False):
    a = np.linspace(-.5, .5, 9)
    if col: m.beam([0, -1.4, .24], [0, 1.4, .24], .5, .48, 'x'); return
    m.deck(np.c_[4 * np.cos(a) - 4, 4 * np.sin(a), 0 * a + .48], .5, 'M_Wood', .1)
    for q in (-.38, 0, .38): m.tube([[4 * math.cos(q) - 4, 4 * math.sin(q), -.1], [4 * math.cos(q) - 4, 4 * math.sin(q), .4]], [.2, .15], 'M_Bark', 7, bump=.15, uvs=1.)
def arena_post(m, lod, col=False):
    s = 6 if lod or col else 12; m.tube([[0, 0, -.4], [0, 0, 1.0], [0, 0, 1.75], [0, 0, 1.76], [0, 0, 1.86], [0, 0, 2.3]], [.27, .25, .24, .275, .26, .01], 'M_Wood' if not col else 'x', s, tint=(.95, .86, .74))
    if lod or col: return
    for z in (.95, 1.62): m.tube([[.262 * math.cos(a), .262 * math.sin(a), z] for a in np.linspace(0, 2 * math.pi, 13)], .03, 'M_DarkWood', 5, caps=False)
    for k in range(6): a0 = k * math.pi / 3; m.tube([[.255 * math.cos(a0 + .4 * math.sin(t * math.pi)), .255 * math.sin(a0 + .4 * math.sin(t * math.pi)), 1.0 + .58 * t] for t in np.linspace(0, 1, 6)], .018, 'M_DarkWood', 4, caps=False)
def arena_root(m, lod, col=False):
    x = np.linspace(-.2, 8.2, 5 if lod or col else 22)
    if col: m.beam([0, 0, .4], [8, 0, .4], .6, .9, 'x'); return
    for k in range(3 if lod else 5): ph = k * 1.31; m.tube(np.c_[x, .28 * np.sin(x * 1.7 + ph), .42 + .26 * np.cos(x * 1.45 + ph * 1.7)], .15 - .017 * k, 'M_Bark', 4 if lod else 7, bump=.2, uvs=1.3)
def target(m, lod, col=False):
    m.tube([[0, 0, 1.3], [.12, 0, 1.3]], .62, 'M_Cloth' if not col else 'x', 20, tint=(.75, .62, .38))
    if col: return
    for r, c in ((.6, (.8, .74, .6)), (.42, (.5, .13, .1)), (.24, (.8, .74, .6)), (.1, (.5, .13, .1))): m.tube([[.12, 0, 1.3], [.125 + (.62 - r) * .02, 0, 1.3]], r, 'M_Cloth', 18, tint=c)
    for y in (-.5, .5): m.beam([.05, y * .5, 2.0], [-.05, y * 1.5, -.1], .09, tint=G2)
    m.beam([0, 0, 1.9], [-1.0, 0, -.1], .09, tint=G2)
def hut(m, lod, h, r, col=False, ladder=True):
    """Pelataran pandang berpilar kayu, beratap sirap."""
    s = 5 if lod or col else 8; n = 6
    if col: m.at(0, 0, h); m.disc(0, r, 0, 'x', 12); m.at(); m.tube([[0, 0, 0], [0, 0, h]], .9, 'x', 6); 
    else: 
        m.at(0, 0, h); m.disc(0, r, 0, 'M_Planks', 12 if lod else 28); m.lathe([(0, -.25), (r, -.25), (r + .05, -.1), (r, 0)], 'M_DarkWood', 12 if lod else 28, tint=(1.3, 1.2, 1)); m.at()
        m.tube(spline([[0, 0, -.6], [.1, 0, h * .4], [0, .08, h * .8], [0, 0, h + .1]], 4 if lod else 9), np.linspace(1.15, .75, 4 if lod else 9), 'M_Bark', 7 if lod else 12, bump=.12, uvs=1.8)
        for k in range(n):
            a = 2 * math.pi * (k + .5) / n; c, q = math.cos(a), math.sin(a); m.tube(spline([[c * .6, q * .6, h - 2.4], [c * r * .55, q * r * .55, h - 1.1], [c * r * .93, q * r * .93, h - .15]], 3 if lod else 7), np.linspace(.26, .13, 3 if lod else 7), 'M_Bark', s, bump=.12, uvs=1.2); m.tube(spline([[c * r * .93, q * r * .93, h - .2], [c * r * .9, q * r * .9, h + 1.3], [c * r * .98, q * r * .98, h + 2.5]], 3 if lod else 6), np.linspace(.11, .08, 3 if lod else 6), 'M_Bark', s, bump=.1, uvs=.9)
        m.lathe([(r + .75, h + 2.3), (r * .8, h + 2.95), (r * .35, h + 3.75), (.04, h + 4.6)], 'M_Shingle', 9 if lod else 22, wob=.02, urep=12); m.lathe([(r + .75, h + 2.3), (0, h + 3.2)], 'M_DarkWood', 9 if lod else 18, flip=True, tint=(1.2, 1.1, 1))
    m_ = 14
    for k in range(m_):
        a, b = 2 * math.pi * k / m_ - math.pi / m_, 2 * math.pi * (k + 1) / m_ - math.pi / m_
        if k == 0: continue
        p, q = A(math.cos(a), math.sin(a), 0) * r * .96, A(math.cos(b), math.sin(b), 0) * r * .96
        if col: m.quad([p + [0, 0, h], q + [0, 0, h], q + [0, 0, h + 1.1], p + [0, 0, h + 1.1]], 'x', two=True)
        else:
            for z in (1.0, .55): m.beam(p + [0, 0, h + z], q + [0, 0, h + z], .07, tint=LIV)
            m.beam(p + [0, 0, h], p + [0, 0, h + 1.05], .07, tint=LIV)
    # tangga landai yang bisa dilalui
    run = h * 1.25; a, b = A(r - .1 + run, 0, 0), A(r - .1, 0, h); nst = int(h / .3)
    if col: m.quad([[r - .15, -.8, h], [r - .1 + run + .3, -.8, -.25], [r - .1 + run + .3, .8, -.25], [r - .15, .8, h]], 'x', two=True)
    else:
        for y in (-.8, .8): m.beam(a + [0, y, -.2], b + [0, y, -.05], .1, .24, tint=G2)
        for k in range(nst): p = a + (b - a) * (k + .5) / nst; m.beam(p + [0, -.78, .02], p + [0, .78, .02], .34, .06, 'M_Planks')
        if not lod:
            for y in (-.86, .86): m.tube([a + [0, y, .95], b + [0, y, .95]], .045, 'M_Wood', 6, tint=LIV); [m.beam(a + (b - a) * t + [0, y, 0], a + (b - a) * t + [0, y, .95], .06, tint=LIV) for t in (.03, .35, .67, .99)]
            lantern(m, 0, 0, h + 2.35, 1.2)
def simple(f):
    return lambda m, lod, col=False: f(m, lod)
P = {'rail': (simple(rail), .5, False), 'rail_dark': (simple(lambda m, l: rail(m, l, 'M_DarkWood', False, (.8, .7, .85))), .5, False), 'rope_rail': (simple(rope_rail), 0, False), 'fence': (simple(fence), .5, False), 'lantern_post': (simple(lantern_post), .4, False), 'lantern_hook': (simple(lantern_hook), .4, False),
     'lantern_wall': (simple(lantern_wall), 0, False), 'lantern_dark': (simple(lambda m, l: lantern_wall(m, l, 'M_LanternDark')), 0, False), 'house_a': (house_a, 1.6, True), 'house_b': (house_b, 1.6, True), 'house_c': (house_c, 1.6, True), 'house_platform': (house_platform, 2.5, True),
     'stall_a': (lambda m, l, col=False: stall(m, l, 'a', col), 1., True), 'stall_b': (lambda m, l, col=False: stall(m, l, 'b', col), 1., True), 'stall_c': (lambda m, l, col=False: stall(m, l, 'c', col), 1., True), 'bench': (bench, .5, True), 'arena_post': (arena_post, .5, True), 'arena_root': (arena_root, .7, True), 'target': (target, .5, True),
     'watch_hut': (lambda m, l, col=False: hut(m, l, 2.6, 2.8, col), 1.5, True), 'watchtower': (lambda m, l, col=False: hut(m, l, 8.5, 3.2, col), 2., True)}
if __name__ == '__main__':
    reset()
    for n, (f, ao, hascol) in P.items():
        o = []
        for lod in (0, 1): m = Mesh(); f(m, lod); o.append(to_object(f'{n}_LOD{lod}', m, ao, .85))
        if hascol: m = Mesh(); f(m, 1, col=True); o.append(to_object(f'{n}_COL', m, col=True))
        export(n, o)
    save_blend('props')

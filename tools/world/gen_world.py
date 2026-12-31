"""Membuat data dunia (heightmap, splat, pohon, penempatan) dari src/data/layout.json.
Jalankan: python tools/world/gen_world.py  ->  public/world/*"""
import json, math, os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from scipy.spatial import cKDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'world')
L = json.load(open(os.path.join(ROOT, 'src/data/layout.json')))
H, G = L['half'], L['grid']
N = 2 * H // G + 1
rng = np.random.default_rng(1207)
ax = np.linspace(-H, H, N)
X, Y = np.meshgrid(ax, ax)
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def fbm(n, wl, octv=5, seed=0, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1.; tot = 0; w = wl / (2 * H) * n
    for _ in range(octv):
        k = max(int(n / w) + 4, 4)
        c = r.standard_normal((k, k)); q = np.linspace(1, k - 3, n)
        out += amp * map_coordinates(c, np.meshgrid(q, q, indexing='ij'), order=3); tot += amp * amp
        amp *= gain; w /= 2
        if w < 2: break
    return out / math.sqrt(tot)


def resample(pts, step):
    """Catmull-Rom lalu disampel ulang per jarak tetap."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for i in range(1, len(q) - 2):
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]
        a, b, c, d = q[i - 1:i + 3]
        o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.vstack(o + [p[-1:]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o[:, :2], axis=0), axis=1))]
    t = np.linspace(0, s[-1], max(int(s[-1] / step), 1) + 1)
    return np.stack([np.interp(t, s, o[:, k]) for k in range(o.shape[1])], 1)


def prof(tab, z):
    a = np.array(tab, float); return np.interp(z, a[:, 0], a[:, 1])


T = L['trunk']
rout = lambda z: prof(T['profile'], z)
rin = lambda z: rout(z) - prof(T['wall'], z)

# ------------------------------------------------------------------ terrain dasar
R = np.hypot(X, Y)
n1, n2 = fbm(N, 420, 5, 11), fbm(N, 90, 5, 12)
s = np.clip((-150 - Y) / 650, 0, 1)
Z = 100 - 42 * s ** 1.1
Z += sm(Y, 180, 800) * 20 + sm(-X, 330, 800) * 9
hill = sm(R, 230, 520)
Z += hill * (n1 * 6.5 + n2 * 1.5) + sm(R, 140, 260) * n2 * .35
lx, ly = L['river']['lip']; fd = np.array([-.535, -.845])
t = (X - lx) * fd[0] + (Y - ly) * fd[1]; lat = (X - lx) * -fd[1] + (Y - ly) * fd[0]
edge = fbm(N, 60, 4, 13) * 5 * sm(np.abs(lat), 14, 60)
w = 6 + 130 * sm(np.abs(lat), 95, 340)
high = 142.5 + np.clip(-t, 0, 400) * .075 + n2 * 1.6
k = sm(-(t + edge - 1), -w, w * .6)
Z = Z * (1 - k) + np.maximum(high, Z) * k

# ------------------------------------------------------------------ sungai
rn = np.array(L['river']['nodes'], float)
up, dn = resample(rn[:6], 2), resample(rn[6:], 2)
riv = np.vstack([up, dn]); nup = len(up)
riv[:nup, 2] = np.minimum.accumulate(riv[:nup, 2]); riv[nup:, 2] = np.minimum.accumulate(riv[nup:, 2])
tree = cKDTree(riv[:, :2])
d, i = tree.query(np.c_[X.ravel(), Y.ravel()]); d = d.reshape(X.shape); i = i.reshape(X.shape)
lev, hw = riv[i, 2], riv[i, 3]
bank = sm(d, hw, hw + 26)
target = lev + .7 + n2 * .25
Zr = np.where(d > hw, target * (1 - bank) + np.where(bank < 1, np.maximum(Z, lev + .9), Z) * bank, Z)
depth = np.where(riv[i, 3] > 26, 3.2, 1.7)
bed = lev + .7 - (depth + .7) * (1 - np.clip(d / hw, 0, 1) ** 2.2)
Z = np.where(d <= hw, bed, Zr)
river_d = d - hw

# ------------------------------------------------------------------ area datar & jalur
flat = {}
def height(x, y, A=None):
    A = Z if A is None else A
    x, y = np.asarray(x, float), np.asarray(y, float)
    r = map_coordinates(A, [np.atleast_1d(y + H) / G, np.atleast_1d(x + H) / G], order=1, mode='nearest')
    return r if x.ndim else r[0]

Zs = gaussian_filter(Z, 9)
fix = {'batang': 100., 'dark-elf': 100., 'pasar': 99.4, 'portal': 99.2, 'paviliun': 97.4}
for a in L['areas']:
    if a['id'] == 'air-terjun': continue
    z = fix.get(a['id'], float(height(a['x'], a['y'], Zs))); flat[a['id']] = z
    if a['id'] == 'batang': continue
    dd = np.hypot(X - a['x'], Y - a['y']); q = sm(dd, a.get('clear', a['r']), a.get('clear', a['r']) + 30) if a['id'] != 'paviliun' else sm(dd, 9, 20)
    Z = z * (1 - q) + Z * q
q = sm(R, 172, 235); Z = 100 * (1 - q) + Z * q

anchors = [(a['x'], a['y'], flat[a['id']]) for a in L['areas'] if a['id'] in flat and a['id'] != 'batang']
paths = []; Zs = gaussian_filter(Z, 5)
wsum = np.zeros_like(Z); zsum = np.zeros_like(Z); path_d = np.full(Z.shape, 1e3)
grid_pts = np.c_[X.ravel(), Y.ravel()]
for p in L['paths']:
    c = resample(p['pts'], 2); z = height(c[:, 0], c[:, 1], Zs)
    br = p.get('bridge'); mask = np.zeros(len(c), bool)
    if br:
        a, b = [np.argmin(np.hypot(c[:, 0] - q[0], c[:, 1] - q[1])) for q in br]; a, b = min(a, b), max(a, b)
        mask[a:b + 1] = True; z[a:b + 1] = np.linspace(z[a], z[b], b - a + 1)
    z = gaussian_filter(z, 7, mode='nearest')
    for _ in range(300):                       # batasi kemiringan 21%
        dz = np.diff(z); ex = np.clip(dz, -.42, .42) - dz; z[:-1] -= ex * .5; z[1:] += ex * .5
    for (axx, ayy, azz) in anchors + [(0, 0, 100.)]:
        dd = np.hypot(c[:, 0] - axx, c[:, 1] - ayy); r0 = 160 if axx == ayy == 0 else 20
        k = 1 - sm(dd, r0, r0 + 40); z = z * (1 - k) + azz * k
    if br: ab = np.linspace(z[a], z[b], b - a + 1); z[a:b + 1] = ab
    paths.append(dict(id=p['id'], w=p['w'], pts=np.c_[c, z], mask=mask, bridge=[int(a), int(b)] if br else None))
allp = np.vstack([np.c_[p['pts'], np.full(len(p['pts']), p['w']), p['mask']] for p in paths])
use = allp[allp[:, 4] == 0]
tp = cKDTree(use[:, :2]); dd, ii = tp.query(grid_pts, k=6)
ww = 1 / (dd + .3) ** 3; pz = (use[ii, 2] * ww).sum(1) / ww.sum(1)
path_d = (dd[:, 0] - use[ii[:, 0], 3] / 2).reshape(Z.shape); pz = pz.reshape(Z.shape)
q = sm(path_d, 1.2, 13); q = np.where(R < 170, 1, q)
q = np.maximum(q, 1 - sm(river_d, 0, 5))
Z = pz * (1 - q) + Z * q
Z = np.where(R < 165, 100, Z)

# ------------------------------------------------------------------ akar raksasa
def root_line(a, k):
    ln = rng.uniform(560, 800); st = np.arange(92, ln, 4.)
    w1, w2, p1, p2 = rng.uniform(.05, .13), rng.uniform(.03, .06), *rng.uniform(0, 6.28, 2)
    f = sm(st, 170, 380)
    th = math.radians(a) + f * (w1 * np.sin(st / 105 + p1) + w2 * np.sin(st / 41 + p2))
    return np.c_[st * np.cos(th), st * np.sin(th)], st

nobridge = allp[:, :2]
tpa = cKDTree(nobridge); Zg = gaussian_filter(Z, 2)
area_xyr = [(a['x'], a['y'], a.get('clear', a['r'])) for a in L['areas'] if a['id'] not in ('batang', 'air-terjun')]
roots = []
def finish_root(xy, st, rad, lift0, arch=None):
    g = height(xy[:, 0], xy[:, 1], Zg); dr, ir = tree.query(xy); g = np.where(dr < riv[ir, 3], riv[ir, 2], g)
    off = lift0.copy()
    if arch is None:
        dp, _ = tpa.query(xy); need = np.zeros(len(xy)); bury = np.zeros(len(xy))
        near = dp < rad + 4
        inr = (dr < riv[ir, 3] + rad + 2)
        near |= inr
        for (axx, ayy, ar) in area_xyr: near |= np.hypot(xy[:, 0] - axx, xy[:, 1] - ayy) < ar + rad + 2
        big = rad > 3.4
        need[near & big] = (rad + 7.5)[near & big]; bury[near & ~big] = (rad + 1.8)[near & ~big]
        env = np.zeros(len(xy)); dn_ = np.zeros(len(xy))
        for j in np.where(need > 0)[0]: env = np.maximum(env, need[j] * np.exp(-((st - st[j]) / 44) ** 2))
        for j in np.where(bury > 0)[0]: dn_ = np.maximum(dn_, bury[j] * np.exp(-((st - st[j]) / 30) ** 2))
        wob = np.clip(np.sin(st / 58 + st[0] + xy[0, 0]), 0, 1) ** 2 * 9 * sm(rad, 4, 9)
        off = np.maximum(np.maximum(off, env), wob) - dn_ - (env < 1) * 0
    z = gaussian_filter(g, 3, mode='nearest') + off
    roots.append(dict(p=np.c_[xy, z, rad], off=off))

for k, a in enumerate(L['rootAngles']):
    xy, st = root_line(a, k); t_ = (st - st[0]) / (st[-1] - st[0])
    rad = 2.2 + 17 * (1 - t_) ** 2.1 + 5 * np.exp(-(st - 92) / 30)
    keep = (np.abs(xy) < H + 30).all(1); xy, st, rad = xy[keep], st[keep], rad[keep]
    finish_root(xy, st, rad, 30 * np.exp(-np.clip(st - 118, 0, None) / 34) - rad * .25 * sm(st, 160, 300))
nbig = len(roots)
for k in range(46):                                # akar sekunder bercabang dari akar utama
    b = roots[k % nbig]['p']; j = int(rng.uniform(.12, .8) * len(b)); base = b[j]
    dirv = b[min(j + 3, len(b) - 1), :2] - b[j, :2]; a0 = math.atan2(dirv[1], dirv[0]) + rng.choice([-1, 1]) * rng.uniform(.5, 1.0)
    ln = rng.uniform(55, 130); st = np.arange(0, ln, 2.5); th = a0 + .35 * np.sin(st / 17 + rng.uniform(0, 6)) + .2 * np.sin(st / 7)
    xy = base[:2] + np.c_[np.cumsum(np.cos(th)) * 2.5, np.cumsum(np.sin(th)) * 2.5]
    if (np.abs(xy) > H - 5).any() or (np.hypot(*xy.T) < 185).any(): continue
    rad = min(base[3] * .55, 3.3) * (1 - st / ln * .85) + .15
    finish_root(xy, st, rad, (base[2] - height(base[0], base[1], Zg)) * np.exp(-st / 9) + rad * .15)
for (p0, p1, hgt, r0) in [((-448, -158), (-572, -268), 21, 5.2), ((346, 142), (500, 178), 27, 4.6), ((-262, -70), (-196, -196), 24, 4.6), ((-36, -452), (54, -470), 17, 3.6)]:
    t_ = np.linspace(-.12, 1.12, 60); p0, p1 = np.array(p0, float), np.array(p1, float); dv = p1 - p0; nv = np.array([-dv[1], dv[0]]) / np.linalg.norm(dv)
    xy = p0 + t_[:, None] * dv + nv * (np.sin(t_ * 5) * 4)[:, None]; st = t_ * np.linalg.norm(dv)
    finish_root(xy, st, r0 * (1.25 - .5 * t_) , np.sin(np.clip(t_, -.12, 1.12) * math.pi) * hgt - r0 * .4, arch=1)
rp = np.vstack([np.c_[r['p'], r['off']] for r in roots])

# ------------------------------------------------------------------ batang: spiral, tingkat, dahan, rumah
S, LF = L['spiral'], L['lift']
P = {}                                             # zona -> modul -> daftar transform
def put(zone, mod, x, y, z, yaw=0., pitch=0., sx=1., sy=1., sz=1.):
    P.setdefault(zone, {}).setdefault(mod, []).append([round(float(v), 3) for v in (x, y, z, yaw, pitch, sx, sy, sz)])
def rail(zone, a, b, mod='rail'):
    a, b = np.array(a, float), np.array(b, float); v = b - a; h = math.hypot(v[0], v[1]); ln = np.linalg.norm(v)
    if ln < .2: return
    put(zone, mod, *a, math.atan2(v[1], v[0]), math.atan2(v[2], h), ln / 2)
def rail_line(zone, pts, seg=2., mod='rail'):
    q = resample(pts, seg) if len(pts) > 2 else np.array([np.array(pts[0]) + (np.array(pts[1]) - np.array(pts[0])) * t for t in np.linspace(0, 1, max(int(np.linalg.norm(np.array(pts[1], float) - np.array(pts[0], float)) / seg), 1) + 1)])
    for a, b in zip(q[:-1], q[1:]): rail(zone, a, b, mod)

lvz = [l['z'] for l in L['levels']]
helix = []
for hi in range(2):
    th, z, pts, land = math.radians(S['phase'] + 180 * hi), 100., [], []
    todo = list(lvz); flat_left = 4.
    while True:
        r = rin(z) - S['inset'] + .8
        pts.append([r * math.cos(th), r * math.sin(th), z, th, 1 if flat_left > 0 else 0])
        ds = 1.
        if flat_left > 0:
            flat_left -= ds
            if flat_left <= 0 and not todo: break
        else:
            z = z + ds * S['slope']
            if todo and z >= todo[0] - 1e-6: z = todo.pop(0); flat_left = 12.; land.append(th + 6 / r)
        th += ds / r
    helix.append(dict(pts=np.array(pts), land=land))

def seg_of(z):
    e = [100] + lvz
    for j in range(len(lvz)):
        if z < e[j + 1] - 1e-6: return f'spiral-{j}'
    return f'spiral-{len(lvz) - 1}'
hw_ = S['width'] / 2
for h in helix:
    p = h['pts']
    for j in range(0, len(p) - 2, 2):
        a, b = p[j], p[j + 2]
        if b[2] <= 100.01 and a[2] <= 100.01: continue
        nearl = min(abs(a[2] - z) for z in lvz) < .35 and a[4]
        if nearl: continue
        ia = [a[0] - math.cos(a[3]) * hw_, a[1] - math.sin(a[3]) * hw_, a[2]]; ib = [b[0] - math.cos(b[3]) * hw_, b[1] - math.sin(b[3]) * hw_, b[2]]
        rail(seg_of(a[2]), ia, ib)
    for j in range(12, len(p), 34):
        a = p[j]; put(seg_of(a[2]), 'lantern_wall', a[0] + math.cos(a[3]) * (hw_ + .5), a[1] + math.sin(a[3]) * (hw_ + .5), a[2] + 2.6, a[3] + math.pi)

levels = []; houses = []
bank_of = lambda i: i % 3
for li, lv in enumerate(L['levels']):
    z = lv['z']; ri, ro = float(rin(z)), float(rout(z)); rf = ri - S['inset'] + .8 - hw_ - .1
    ld = [h['land'][li] % (2 * math.pi) for h in helix]
    offs = [45, 90, 135] if z < 1000 else [74, 106]
    if lv['kind'] == 'hall': offs = [50, 130]
    doors = [(l + math.radians(o)) % (2 * math.pi) for l in ld for o in offs]
    zone = f"tingkat-{lv['id']}"; O = LF['opening']
    gaps = [(l, 6.5 / rf) for l in ld] + [(dth, 3.2 / rf) for dth in doors]
    n = int(2 * math.pi * rf / 2)
    for j in range(n):
        a, b = 2 * math.pi * j / n, 2 * math.pi * (j + 1) / n; m = (a + b) / 2
        if any(abs((m - g + math.pi) % (2 * math.pi) - math.pi) < w_ for g, w_ in gaps): continue
        rail(zone, [rf * math.cos(a) * .997, rf * math.sin(a) * .997, z], [rf * math.cos(b) * .997, rf * math.sin(b) * .997, z])
    n = int(2 * math.pi * O / 2)
    for j in range(n):
        a, b = 2 * math.pi * j / n, 2 * math.pi * (j + 1) / n; m = (a + b) / 2
        if min(abs((m + math.pi) % (2 * math.pi) - math.pi), abs(m - math.pi)) < .16: continue
        rail(zone, [O * math.cos(a), O * math.sin(a), z], [O * math.cos(b), O * math.sin(b), z])
    for sx in (-1, 1):
        for sy in (-1, 1): rail_line(zone, [[sx * O, sy * 1.7, z], [sx * (LF['offset'] + LF['radius'] + .1), sy * 1.7, z]])
    for j in range(10):
        a = 2 * math.pi * (j + .5) / 10; put(zone, 'lantern_post', (O + 2) * math.cos(a), (O + 2) * math.sin(a), z, a)
    brs = []
    for bi, dth in enumerate(doors):
        c, s_ = math.cos(dth), math.sin(dth); nx, ny = -s_, c
        for sd in (-1, 1): rail_line(zone, [[c * (rf + .2) + nx * sd * 2.6, s_ * (rf + .2) + ny * sd * 2.6, z], [c * (ri + 1.5) + nx * sd * 2.6, s_ * (ri + 1.5) + ny * sd * 2.6, z]])
        if lv['kind'] == 'hall':
            rb = 11.; cx, cy = c * (ro + 4), s_ * (ro + 4); m = 26
            for j in range(m):
                a = dth - 1.95 + 3.9 * j / m; b = dth - 1.95 + 3.9 * (j + 1) / m
                rail(zone, [cx + rb * math.cos(a), cy + rb * math.sin(a), z], [cx + rb * math.cos(b), cy + rb * math.sin(b), z])
            for a in (-1.3, 1.3): put(zone, 'lantern_post', cx + 9.6 * math.cos(dth + a), cy + 9.6 * math.sin(dth + a), z, dth + a)
            continue
        zb = f"{zone}-b{bi}"; ln = lv['branchLen'] * rng.uniform(.9, 1.08); st = np.arange(0, ln + .1, 2.)
        am, ph = rng.uniform(5, 11), rng.uniform(0, 6.28)
        f = sm(st, 14, 70); latr = f * (am * np.sin(st / 34 + ph) - am * math.sin(14 / 34 + ph)); rise = f * (rng.uniform(4, 9) * (st / ln) ** 1.3 + .8 * np.sin(st / 21))
        r0 = ri + 1.5; bx = c * (r0 + st) + nx * latr; by = s_ * (r0 + st) + ny * latr; bz = z + rise
        trunk_len = ro - r0
        rad = lv['branchR'] * (1 - .62 * (st / ln)) * (1 + .5 * np.exp(-np.clip(st - trunk_len, 0, None) / 12))
        pts = np.c_[bx, by, bz]; tg = np.gradient(pts, axis=0); tg /= np.linalg.norm(tg[:, :2], axis=1)[:, None]
        nn = np.c_[-tg[:, 1], tg[:, 0]]; hs = []
        nh = {280: 6, 530: 5, 800: 5, 1040: 6}[z]; s0 = trunk_len + 24
        for hidx in range(nh):
            tip = hidx == nh - 1; sh = ln if tip else s0 + (ln - s0 - 16) * hidx / (nh - 1.4)
            j = min(int(sh / 2), len(st) - 1); side = 1 if (hidx + bi) % 2 else -1
            pr = 6.2
            if tip: ctr = pts[j] + np.r_[tg[j, :2] * (pr + .2), 0]; yaw = math.atan2(-tg[j, 1], -tg[j, 0])
            else: ctr = pts[j] + np.r_[nn[j] * side * (pr + 1.7), 0]; yaw = math.atan2(-nn[j, 1] * side, -nn[j, 0] * side)
            v = int(rng.integers(0, 3)); hs.append((j, side, tip, ctr, yaw))
            houses.append([*[round(float(q), 2) for q in ctr], round(yaw, 4), v, li, bi])
            put(zb, f"house_{'abc'[v]}", *ctr, yaw); put(zb, 'house_platform', *ctr, yaw)
            m = 18
            for q in range(m):                       # pagar pelataran dengan bukaan ke jalur
                a0, a1 = yaw + 2 * math.pi * q / m, yaw + 2 * math.pi * (q + 1) / m; mid = ((a0 + a1) / 2 - yaw + math.pi) % (2 * math.pi) - math.pi
                if abs(mid) < .52: continue
                rail(zb, [ctr[0] + pr * math.cos(a0), ctr[1] + pr * math.sin(a0), ctr[2]], [ctr[0] + pr * math.cos(a1), ctr[1] + pr * math.sin(a1), ctr[2]])
        for sd in (-1, 1):
            for j in range(int((trunk_len - 1) / 2) + 1, len(st) - 1):
                if any((not t_ip) and s2 == sd and abs(j - j2) <= 1.6 for j2, s2, t_ip, *_ in hs): continue
                a, b = pts[j] + np.r_[nn[j] * sd * 1.75, 0], pts[j + 1] + np.r_[nn[j + 1] * sd * 1.75, 0]; rail(zb, a, b)
        for j in range(int(trunk_len / 2) + 6, len(st) - 4, 11):
            sd = 1 if j % 2 else -1; put(zb, 'lantern_post', *(pts[j] + np.r_[nn[j] * sd * 1.62, 0]), math.atan2(nn[j, 1] * sd, nn[j, 0] * sd))
        brs.append(dict(zone=zb, p=np.round(np.c_[pts, rad], 2).tolist()))
    # jembatan gantung antar dahan bertetangga
    sus = []
    if brs:
        order = np.argsort(doors); nb = len(order)
        for q in range(0, nb, 2):
            A, B = brs[order[q]]['p'], brs[order[(q + 1) % nb]]['p']; j = int(len(A) * .62); a, b = np.array(A[j][:3]), np.array(B[min(j, len(B) - 1)][:3])
            v = (b - a)[:2]; v /= np.linalg.norm(v); a[:2] += v * 1.7; b[:2] -= v * 1.7
            sus.append([a.round(2).tolist(), b.round(2).tolist()])
            for br, jj, sg in ((brs[order[q]], j, 1), (brs[order[(q + 1) % nb]], min(j, len(B) - 1), -1)):   # lepas pagar di sambungan
                e = np.array(br['p'][jj][:2]) + v * sg * 1.7; lst = P[br['zone']]['rail']
                P[br['zone']]['rail'] = [r_ for r_ in lst if math.hypot(r_[0] + math.cos(r_[3]) - e[0], r_[1] + math.sin(r_[3]) - e[1]) > 2.1]
                P[br['zone']]['lantern_post'] = [r_ for r_ in P[br['zone']]['lantern_post'] if math.hypot(r_[0] - e[0], r_[1] - e[1]) > 2.2]
            m = 40; ts = np.linspace(0, 1, m + 1); D = np.linalg.norm(b - a); sag = D * .045
            pr_ = a + (b - a) * ts[:, None]; pr_[:, 2] -= sag * 4 * ts * (1 - ts); nv = np.array([-v[1], v[0], 0])
            for sd in (-1, 1):
                for e, f_ in zip(pr_[:-1], pr_[1:]): rail(zone, e + nv * sd * 1.3, f_ + nv * sd * 1.3, 'rope_rail')
    levels.append(dict(id=lv['id'], name=lv['name'], kind=lv['kind'], z=z, rin=round(ri, 2), rout=round(ro, 2), rf=round(rf, 2), landings=[round(x, 4) for x in ld], doors=[round(x, 4) for x in doors], branches=brs, bridges=sus))

# ------------------------------------------------------------------ Dark Elf
DE = L['darkElf']; sx_, sy_ = DE['shaft']; hx, hy = DE['hall']
a0 = math.radians(-38); a1 = math.atan2(hy - sy_, hx - sx_) + 2 * math.pi * 3; ns = 260
sp = []
for j in range(ns + 1):
    t_ = j / ns; th = a0 + (a1 - a0) * t_; sp.append([sx_ + 6.4 * math.cos(th), sy_ + 6.4 * math.sin(th), 100 - 70 * t_, th])
sp = np.array(sp)
for j in range(6, ns - 6, 4):
    a, b = sp[j], sp[j + 4 if j + 4 <= ns else ns]
    rail('dark-elf', [sx_ + 4.6 * math.cos(a[3]), sy_ + 4.6 * math.sin(a[3]), a[2]], [sx_ + 4.6 * math.cos(b[3]), sy_ + 4.6 * math.sin(b[3]), b[2]], 'rail_dark')
for j in range(16, ns, 26):
    a = sp[j]; put('dark-elf', 'lantern_dark', sx_ + 8.3 * math.cos(a[3]), sy_ + 8.3 * math.sin(a[3]), a[2] + 2.5, a[3] + math.pi)
dv = np.array([hx - sx_, hy - sy_]); dl = np.linalg.norm(dv); dv = dv / dl; nv = np.array([-dv[1], dv[0]])
for j, q in enumerate(np.arange(16, dl - DE['hallR'] - 4, 13)):
    sd = 1 if j % 2 else -1; c_ = np.array([sx_, sy_]) + dv * q + nv * sd * 2.35; put('dark-elf', 'lantern_dark', c_[0], c_[1], 32.6, math.atan2(-nv[1] * sd, -nv[0] * sd))

# ------------------------------------------------------------------ taman dan tempat duduk di dalam batang
def furnish(zone, z, r0, r1, lanes, seed, stalls=0, rings=None):
    """lanes: [(sudut, setengah lebar)] yang harus tetap lapang; pilar batang juga dihindari."""
    r = np.random.default_rng(seed); rr = .60 * (float(rin(z)) - 5.2); pil = [math.radians(S['phase'] + 22.5 + 45 * i) for i in range(8)]; wrap_ = lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi); left = stalls
    def free(x, y, pad):
        R, t = math.hypot(x, y), math.atan2(y, x)
        if abs(y) < 3 + pad and R < LF['opening'] + 12: return False
        if any(R * math.sin(min(wrap_(t - a), math.pi / 2)) < w + pad for a, w in lanes): return False
        return all(math.hypot(x - rr * math.cos(a), y - rr * math.sin(a)) > 5.6 + pad for a in pil)
    for k, R in enumerate(rings or np.arange(r0, r1, 15.5)):
        n = max(5, int(2 * math.pi * R / 13)); off = r.uniform(0, 1)
        for j in range(n):
            a = 2 * math.pi * (j + off) / n; x, y = R * math.cos(a), R * math.sin(a)
            if not free(x, y, 2.6): continue
            q = (j + k) % 4
            if q in (0, 2): put(zone, 'planter_a' if (j // 2 + k) % 2 else 'planter_b', x, y, z, r.uniform(0, 6.28), 0, *[round(r.uniform(.85, 1.15), 2)] * 3)
            elif q == 1:
                if left and R > r1 - 24: put(zone, 'stall_' + 'abc'[left % 3], x, y, z, a + math.pi); left -= 1
                else: put(zone, 'bench', x, y, z, a + math.pi)
            else: put(zone, 'lantern_post', x, y, z, a)
for li, lv in enumerate(L['levels']):
    q = levels[li]; furnish(f"tingkat-{lv['id']}", lv['z'], LF['opening'] + 9, q['rf'] - 5, [(d, 2.6) for d in q['doors']] + [(d, 5) for d in q['landings']], 50 + li, stalls=0 if lv['kind'] == 'hall' else 5, rings=[q['rf'] - 7] if lv['kind'] == 'hall' else None)
ent = [math.radians(e['angle']) for e in T['entrances']]
furnish('lantai-akar', 100.04, 27, 96, [(a, 6) for a in ent] + [(math.radians(S['phase'] + 180 * i), 9) for i in (0, 1)], 77, stalls=6)
for a in ent:
    for R in range(26, 110, 14):
        for sd in (-1, 1): put('lantai-akar', 'lantern_post', R * math.cos(a) - sd * 5.6 * math.sin(a), R * math.sin(a) + sd * 5.6 * math.cos(a), 100.0, a)

# ------------------------------------------------------------------ penempatan permukaan
def gz(x, y): return float(height(x, y))
def path_gap(x, y): return min(float(np.hypot(p['pts'][:, 0] - x, p['pts'][:, 1] - y).min()) - p['w'] / 2 for p in paths)
mk = next(a for a in L['areas'] if a['id'] == 'pasar')
for j, (ang, rr, v) in enumerate([(100, 25, 'a'), (128, 27, 'b'), (158, 26, 'c'), (188, 27, 'a'), (232, 27, 'b'), (262, 25, 'c'), (300, 25, 'a'), (330, 27, 'b'), (8, 26, 'c'), (66, 25, 'b')]):
    a = math.radians(ang)
    for da in sorted(np.radians(np.arange(-24, 25, 2)), key=abs):      # geser kios agar mulut jalur tetap lapang
        x, y = mk['x'] + rr * math.cos(a + da), mk['y'] + rr * math.sin(a + da)
        if path_gap(x, y) > 3.4: a += da; break
    put('pasar', f'stall_{v}', x, y, gz(x, y), a + math.pi)
for ang, rr in [(20, 12), (140, 12), (260, 12)]:
    a = math.radians(ang); x, y = mk['x'] + rr * math.cos(a), mk['y'] + rr * math.sin(a); put('pasar', 'bench', x, y, gz(x, y), a)
for j in range(9):
    a = math.radians(j * 40 + 14); x, y = mk['x'] + 18.5 * math.cos(a), mk['y'] + 18.5 * math.sin(a); put('pasar', 'lantern_post', x, y, gz(x, y), a + math.pi)
ar = next(a for a in L['areas'] if a['id'] == 'arena')
for j in range(26):
    a = 2 * math.pi * j / 26; gap = False
    for p in paths:
        c = p['pts'];
        if np.min(np.hypot(c[:, 0] - (ar['x'] + 33 * math.cos(a)), c[:, 1] - (ar['y'] + 33 * math.sin(a)))) < 3.6: gap = True
    if gap: continue
    x, y = ar['x'] + 33 * math.cos(a), ar['y'] + 33 * math.sin(a); put('arena', 'arena_post', x, y, gz(x, y), a)
    b = 2 * math.pi * (j + 1) / 26; x2, y2 = ar['x'] + 33 * math.cos(b), ar['y'] + 33 * math.sin(b)
    if all(np.min(np.hypot(p['pts'][:, 0] - (x + x2) / 2, p['pts'][:, 1] - (y + y2) / 2)) > 4.4 for p in paths): put('arena', 'arena_root', x, y, gz(x, y), math.atan2(y2 - y, x2 - x), 0, math.hypot(x2 - x, y2 - y) / 8)
for ang in (236, 250, 264): a = math.radians(ang); x, y = ar['x'] + 29 * math.cos(a), ar['y'] + 29 * math.sin(a); put('arena', 'target', x, y, gz(x, y), a + math.pi)
a = math.radians(292); x, y = ar['x'] + 41 * math.cos(a), ar['y'] + 41 * math.sin(a); put('arena', 'watch_hut', x, y, gz(x, y), a + math.pi)
for ps in paths:                                   # lentera, pagar, dan tiang sepanjang jalur
    c = ps['pts']; tg = np.gradient(c[:, :2], axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9; nn = np.c_[-tg[:, 1], tg[:, 0]]
    main = ps['w'] > 3
    for j in range(8, len(c) - 6, 17 if main else 34):
        if ps['mask'][max(0, j - 4):j + 5].any() or np.hypot(*c[j, :2]) < 168: continue
        sd = 1 if (j // 17) % 2 else -1; x, y = c[j, :2] + nn[j] * sd * (ps['w'] / 2 + .9)
        if any(math.hypot(x - axx, y - ayy) < arr * .8 for axx, ayy, arr in area_xyr): continue
        if tpa.query([x, y])[0] < 1.8 or tree.query([x, y])[0] < 24: continue
        put('jalur', 'lantern_hook', x, y, gz(x, y) - .05, math.atan2(-nn[j, 1] * sd, -nn[j, 0] * sd))
    if main:
        j = 10
        while j < len(c) - 14:
            run = int(rng.integers(5, 10)); sd = rng.choice([-1, 1])
            for q in range(j, min(j + run, len(c) - 8)):
                a, b = c[q, :2] + nn[q] * sd * (ps['w'] / 2 + 1.5), c[q + 1, :2] + nn[q + 1] * sd * (ps['w'] / 2 + 1.5)
                if ps['mask'][max(0, q - 5):q + 6].any() or np.hypot(*a) < 165 or np.hypot(*a) < 165: continue
                if any(math.hypot(a[0] - axx, a[1] - ayy) < arr for axx, ayy, arr in area_xyr) or tpa.query(a)[0] < ps['w'] / 2 + .9: continue
                rail('jalur', [*a, gz(*a) - .08], [*b, gz(*b) - .08], 'fence')
            j += run + int(rng.integers(8, 20))
for o in L['outposts']:
    if o['id'].startswith('pos'):
        dd_, ii_ = tpa.query([o['x'], o['y']]); q = nobridge[ii_]; put('jalur', 'watchtower', o['x'], o['y'], gz(o['x'], o['y']), math.atan2(q[1] - o['y'], q[0] - o['x']))

# pengisi lapangan: bangku penonton, taman bundar, dan lentera; mulut jalur dibiarkan lapang
def ring(zone, c, R, n, mods, seed, face=math.pi, need=3.2, off=0.):
    r = np.random.default_rng(seed)
    for j in range(n):
        a = 2 * math.pi * (j + off) / n; x, y = c['x'] + R * math.cos(a), c['y'] + R * math.sin(a)
        if path_gap(x, y) < need: continue
        near = [math.hypot(x - q[0], y - q[1]) for v in P.get(zone, {}).values() for q in v]
        if near and min(near) < 3.4: continue
        m = mods[j % len(mods)]; put(zone, m, x, y, gz(x, y), a + face if not m.startswith('planter') else r.uniform(0, 6.28))
ring('arena', ar, 29, 24, ['bench', 'bench', 'lantern_post'], 61)
ring('arena', ar, 38.5, 22, ['planter_a', 'planter_b', 'bench'], 62, off=.5)
ring('pasar', mk, 8.6, 8, ['planter_a', 'bench'], 63, need=2.4)
ring('pasar', mk, 31.5, 26, ['planter_b', 'lantern_post', 'planter_a'], 64, need=3.4, off=.3)
pt = next(a for a in L['areas'] if a['id'] == 'portal'); ring('portal', pt, 17, 14, ['planter_b', 'bench', 'lantern_post'], 65)

# plaza gerbang: taman bundar, bangku, lentera, barisan lentera di jalan masuk, dan lampu dalam guild
GT = L['gate']; g0 = A['gerbang'] if isinstance(globals().get('A'), dict) else next(a for a in L['areas'] if a['id'] == 'gerbang')
for m_, x, y, yw in [('planter_a', -10.5, 5.2, 0), ('planter_a', 6.4, 5.4, 1), ('planter_a', -20.5, -17.5, 2), ('planter_b', -25.5, -12.5, 0), ('planter_b', 17.5, 5.2, 0), ('planter_a', 23, -3.8, 0), ('bench', -6.8, -16.4, 1.1), ('bench', 11.5, 4.6, -1.57), ('bench', -14.8, 3.6, -.9), ('lantern_post', 5.0, -17.0, 0), ('lantern_post', -4.6, -18.6, 0), ('lantern_post', -13, .8, 0), ('lantern_post', 12.4, -3.4, 0), ('lantern_post', 21, 3.4, 0)] + [('lantern_post', sd * 3.9 + 1.4, -d, 0) for d in (27, 36, 45, 54) for sd in (-1, 1)]:
    x, y = g0['x'] + x, g0['y'] + y
    if path_gap(x, y) > .7: put('gerbang', m_, x, y, gz(x, y), yw)
gya = math.radians(GT['guildYaw']); gl = lambda u, v: (GT['guild'][0] + u * math.cos(gya) - v * math.sin(gya), GT['guild'][1] + u * math.sin(gya) + v * math.cos(gya))
for u, v, yw in [(-3.85, 6.18, -math.pi / 2), (-3.85, -6.18, math.pi / 2), (-7.1, 6.18, -math.pi / 2), (-7.6, -6.18, math.pi / 2)]: put('gerbang', 'lantern_wall', *gl(u, v), fix['gerbang'] + 3.1 if 'gerbang' in fix else gz(g0['x'], g0['y']) + 3.1, gya + yw)

# ------------------------------------------------------------------ vegetasi
tpr = cKDTree(rp[:, :2])
def clear_mask(xy, extra=0.):
    ok = np.hypot(xy[:, 0], xy[:, 1]) > 158 + extra
    dp, ip = tpa.query(xy); ok &= dp > allp[ip, 3] / 2 + 1.6 + extra
    dr, ir = tree.query(xy); ok &= dr > riv[ir, 3] + 2 + extra
    for axx, ayy, arr in area_xyr: ok &= np.hypot(xy[:, 0] - axx, xy[:, 1] - ayy) > (arr if arr > 18 else 15) + extra
    for o in L['outposts']: ok &= np.hypot(xy[:, 0] - o['x'], xy[:, 1] - o['y']) > 5 + extra
    dq, iq = tpr.query(xy, k=3)
    for q in range(3): ok &= ~((dq[:, q] < rp[iq[:, q], 3] * 1.12 + .8 + extra) & (rp[iq[:, q], 4] - rp[iq[:, q], 3] < 9))
    return ok
gy, gx = np.gradient(Z, G); slope = np.hypot(gx, gy)
def slope_at(xy): return map_coordinates(slope, [(xy[:, 1] + H) / G, (xy[:, 0] + H) / G], order=1, mode='nearest')
def scatter(cell, keep, seed):
    r = np.random.default_rng(seed); n = int(2 * (H - 4) / cell); g_ = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2)
    xy = (g_ + r.uniform(.12, .88, g_.shape)) * cell - H + 4; return xy[r.random(len(xy)) < keep(xy)], r
TREE = json.load(open(os.path.join(ROOT, 'src/data/trees.json'))); IDX = {k: [i for i, t in enumerate(TREE) if k in t['id']] for k in ('pine', 'fir', 'oak', 'ash', 'maple', 'giant', 'bush')}; CW = np.array([t['w'] for t in TREE])
dens = fbm(N, 170, 4, 21) * .8 + fbm(N, 52, 2, 22) * .55; dens /= dens.std(); 
def D(xy):      # noise hutan, dirapatkan di sekeliling kawasan dan dilonggarkan di danau air terjun
    d = height(xy[:, 0], xy[:, 1], dens)
    for axx, ayy, arr in area_xyr: d = d + .95 * (1 - sm(np.hypot(xy[:, 0] - axx, xy[:, 1] - ayy) - arr, 12, 62))
    return d - 1.5 * (1 - sm(np.hypot(xy[:, 0] - 500, xy[:, 1] - 408), 46, 92))
NC, NM, NS = [fbm(N, w, 3, q) for w, q in ((120, 23), (62, 24), (48, 25))]; at = lambda q, a: height(q[:, 0], q[:, 1], a)
def vary(kind, xy, r): l = np.array(IDX[kind]); return l[r.integers(0, len(l), len(xy))]
big, r = scatter(47, lambda q: np.clip(.25 + .4 * D(q), .12, .72), 5); big = big[clear_mask(big, 4.5) & (slope_at(big) < .6)]
bigt = vary('giant', big, r)
# hutan berkelompok: kerapatan mengikuti noise, sisanya padang terbuka dengan pohon tunggal
sml, r = scatter(5.4, lambda q: .035 + .93 * sm(D(q), -.62, .22), 6)
sml = sml[clear_mask(sml, .9) & (slope_at(sml) < 1.05)]
con = .85 * sm(at(sml, Z), 112, 150) + .75 * sm(slope_at(sml), .28, .7) + .34 * at(sml, NC); isc = con > .44; ism = ~isc & (at(sml, NM) > .92) & (r.random(len(sml)) < .86); fir = at(sml, NS) + .012 * (at(sml, Z) - 125) + r.normal(0, .35, len(sml)) > 0
kind = np.where(isc, np.where(fir, 1, 0), np.where(ism, 4, np.where(at(sml, NS) + r.normal(0, .8, len(sml)) > .35, 3, 2)))
typ = np.zeros(len(sml), int)
for k_, n_ in enumerate(('pine', 'fir', 'oak', 'ash', 'maple')): typ[kind == k_] = vary(n_, sml[kind == k_], r)
edge = 1 - sm(D(sml), -.35, .3); sc = np.clip(r.normal(1, .15, len(sml)), .66, 1.36) * (1 - .32 * edge * r.random(len(sml)))
# jarak antarpohon mengikuti lebar tajuk; pohon besar menang
trees = np.vstack([np.c_[big, r.uniform(.85, 1.2, len(big)), bigt], np.c_[sml, sc, typ]]); wd = CW[trees[:, 3].astype(int)] * trees[:, 2]; order = np.r_[np.arange(len(big)), len(big) + r.permutation(len(sml))]; trees, wd = trees[order], wd[order]
pairs = cKDTree(trees[:, :2]).query_pairs(16, output_type='ndarray'); pairs = pairs[np.lexsort((pairs[:, 1], pairs[:, 0]))]; far_ = np.hypot(*(trees[pairs[:, 0], :2] - trees[pairs[:, 1], :2]).T); kc = np.where(np.isin(trees[:, 3], IDX['pine'] + IDX['fir']), .56, .50); close = pairs[far_ < (wd[pairs[:, 0]] * kc[pairs[:, 0]] + wd[pairs[:, 1]] * kc[pairs[:, 1]]) * .95]
alive = np.ones(len(trees), bool)
for a, b in close:
    if alive[a]: alive[b] = False
trees = trees[alive]
# semak di tepi hutan
bu, r = scatter(4.2, lambda q: .32 * sm(D(q), -.85, -.4) * (1 - sm(D(q), -.1, .4)), 31); bu = bu[clear_mask(bu, .5) & (slope_at(bu) < .8)]; bu = bu[cKDTree(trees[:, :2]).query(bu)[0] > 1.5]
trees = np.vstack([trees, np.c_[bu, r.uniform(.6, 1.35, len(bu)), vary('bush', bu, r)]])
trees = trees[~((np.abs(trees[:, 0] - 1.4) < 11) & (trees[:, 1] > -768) & (trees[:, 1] < -725))]          # jalan masuk: dahan tidak menutupi kamera
CROWN = lambda t: np.pi * (CW[t[:, 3].astype(int)] * t[:, 2]) ** 2 * np.where(np.isin(t[:, 3], IDX['bush']), .4, .62)
rk, r = scatter(13, lambda q: np.clip(.13 + .75 * (tree.query(q)[0] < 42) + .35 * (slope_at(q) > .5), 0, .92), 7)
dr, ir = tree.query(rk); okr = clear_mask(rk, .4) | ((dr < riv[ir, 3] + 1) & (dr > riv[ir, 3] * .55) & (tpa.query(rk)[0] > 5) & (np.hypot(rk[:, 0] - 540, rk[:, 1] - 440) > 13)); rk = rk[okr]
rtyp = r.integers(0, 3, len(rk)); rs = r.lognormal(.25, .5, len(rk)).clip(.6, 4.2)
rocks = np.c_[rk, rs, rtyp]
def pack(a, seed):
    r = np.random.default_rng(seed); C = L['chunk']; n = 2 * H // C
    ci = np.clip(((a[:, 0] + H) // C).astype(int), 0, n - 1) + n * np.clip(((a[:, 1] + H) // C).astype(int), 0, n - 1); o = np.argsort(ci, kind='stable'); a = a[o]; ci = ci[o]
    b = np.zeros(len(a), np.dtype([('x', '<i2'), ('y', '<i2'), ('s', 'u1'), ('r', 'u1'), ('t', 'u1'), ('v', 'u1')]))
    b['x'], b['y'] = np.round(a[:, 0] * 40), np.round(a[:, 1] * 40); b['s'] = np.clip(a[:, 2] * 50, 1, 255); b['r'] = r.integers(0, 256, len(a)); b['t'] = a[:, 3]; b['v'] = r.integers(0, 256, len(a))
    return b.tobytes(), np.searchsorted(ci, np.arange(n * n + 1)).tolist()

# ------------------------------------------------------------------ splat 1 m & tutupan tanah
M = 1600; mx = (np.arange(M) + .5) * (2 * H / M) - H; MX, MY = np.meshgrid(mx, mx); mp = np.c_[MX.ravel(), MY.ravel()]
dp, ip = tpa.query(mp); isb = allp[ip, 4] > 0; pd_ = dp - allp[ip, 3] / 2
pathw = (1 - sm(pd_, -.5, 1.3)) * ~isb
for q_, (axx, ayy, arr) in enumerate(area_xyr[:4]):
    if axx == 0 and ayy == -700: arr = 26                     # lapangan gerbang: tanah hanya di sekitar plaza
    pathw = np.maximum(pathw, .94 * (1 - sm(np.hypot(mp[:, 0] - axx, mp[:, 1] - ayy), arr * .7, arr * .86)))
gc = gl(-GT['guildDepth'] / 2, 0); pathw = np.maximum(pathw, .94 * (1 - sm(np.hypot(mp[:, 0] - gc[0], mp[:, 1] - gc[1]), 9.5, 12)))
pathw = np.maximum(pathw, .75 * (1 - sm(np.hypot(mp[:, 0], mp[:, 1]), 112, 150)))
dr, ir = tree.query(mp); wet = 1 - sm(dr - riv[ir, 3], -1, 7)
rocky = sm(map_coordinates(slope, [(mp[:, 1] + H) / G, (mp[:, 0] + H) / G], order=1), .55, 1.1)
tt = cKDTree(trees[~np.isin(trees[:, 3], IDX['bush']), :2]); td, _ = tt.query(mp); shade = 1 - sm(td, 1.5, 9)
# rumput: 0 di jalan, tebing, tepi air, bangunan, akar, dan bawah hutan lebat; tajuk dihitung dari jumlah tajuk yang menaungi
crown = np.zeros((M, M)); np.add.at(crown, (np.clip(((trees[:, 1] + H) * M / (2 * H)).astype(int), 0, M - 1), np.clip(((trees[:, 0] + H) * M / (2 * H)).astype(int), 0, M - 1)), CROWN(trees)); crown = gaussian_filter(crown, 5.5).ravel()
lawn = sm(pd_, .1, 1.7) * (1 - .97 * sm(rocky, .25, .75)) * sm(dr - riv[ir, 3], 1.2, 5) * (1 - .96 * sm(crown, .62, 1.15)) * sm(np.hypot(mp[:, 0], mp[:, 1]), 140, 158)
for q_, (axx, ayy, arr) in enumerate(area_xyr[:4]): lawn *= sm(np.hypot(mp[:, 0] - axx, mp[:, 1] - ayy), *((0, 1) if axx == 0 and ayy == -700 else (arr * .74, arr * .92)))
for axx, ayy, arr in area_xyr[4:]: lawn *= sm(np.hypot(mp[:, 0] - axx, mp[:, 1] - ayy), min(arr, 15) * .8, min(arr, 15) * 1.05)
dk, ik = tpr.query(mp); lawn *= np.where(rp[ik, 4] - rp[ik, 3] < 2, sm(dk, rp[ik, 3] * .8, rp[ik, 3] + 1.2), 1)
def carve(cx, cy, yw, u0, u1, v0, v1, soft=.8):
    u = (mp[:, 0] - cx) * math.cos(yw) + (mp[:, 1] - cy) * math.sin(yw); v = -(mp[:, 0] - cx) * math.sin(yw) + (mp[:, 1] - cy) * math.cos(yw)
    return sm(np.maximum(np.maximum(u0 - u, u - u1), np.maximum(v0 - v, v - v1)), 0, soft)
gx_, gy_ = g0['x'], g0['y']
lawn *= carve(*GT['guild'], gya, -GT['guildDepth'] - .6, 4, -7.4, 7.4) * carve(gx_ - 2.4, gy_, 0, -16, 16, 5, 21.5) * carve(gx_ - 2.4 - 20, gy_ + 13.6, -.3, -7, 7, -3.6, 3.6) * carve(gx_ - 2.4 + 20, gy_ + 13.6, .3, -7, 7, -3.6, 3.6)
for cx, cy, r0 in [(gx_, gy_ - 4.5, 13.3), (*GT['portal'], 5.4), (gx_ - 29.6, gy_ + 15.8, 4), (gx_ + 24.8, gy_ + 15.8, 4)]: lawn *= sm(np.hypot(mp[:, 0] - cx, mp[:, 1] - cy), r0, r0 + .7)
FOOT = [('stall', 3.), ('house', 6.), ('watch', 4.4), ('planter', 2.1), ('bench', .8)]
for zone in P.values():
    for k_, l_ in zone.items():
        r0 = next((b for a, b in FOOT if k_.startswith(a)), 0)
        for q in l_ if r0 else []:
            if abs(q[2] - gz(q[0], q[1])) > 3: continue
            i0, i1, j0, j1 = [int(np.clip((c + H) * M / (2 * H) + e, 0, M)) for c, e in ((q[0], -r0 - 2), (q[0], r0 + 3), (q[1], -r0 - 2), (q[1], r0 + 3))]; b = np.ix_(range(j0, j1), range(i0, i1)); w_ = lawn.reshape(M, M); w_[b] *= sm(np.hypot(MX[b] - q[0], MY[b] - q[1]), r0, r0 + .8)
splat = (np.stack([pathw, rocky, wet, shade], 1).reshape(M, M, 4) * 255).astype(np.uint8)
gp = grid_pts; cov = clear_mask(gp, 1.1).astype(float) * (1 - sm(slope_at(gp), .7, 1.2))
cover = (gaussian_filter(cov.reshape(N, N), .7) * 255).astype(np.uint8)

# lubang terrain untuk poros Dark Elf
hole = np.hypot(X - sx_, Y - sy_) < DE['shaftR'] + .4
os.makedirs(OUT, exist_ok=True)
zmin, zmax = 40., 200.; q16 = np.round((Z - zmin) / (zmax - zmin) * 65535).clip(0, 65534).astype('<u2'); q16[hole] = 65535
open(f'{OUT}/height.bin', 'wb').write(q16.tobytes()); open(f'{OUT}/cover.bin', 'wb').write(cover.tobytes())
from PIL import Image
Image.fromarray(np.flipud(splat[..., :3])).save(f'{OUT}/splat.webp', lossless=True); Image.fromarray(np.flipud(splat[..., 3])).save(f'{OUT}/shade.webp', quality=80); Image.fromarray(np.flipud((lawn.reshape(M, M) * 255).astype(np.uint8))).save(f'{OUT}/lawn.webp', quality=82)
tb_, to = pack(trees, 1); rb_, ro_ = pack(rocks, 2); open(f'{OUT}/trees.bin', 'wb').write(tb_); open(f'{OUT}/rocks.bin', 'wb').write(rb_)
rd = lambda a, k=2: np.round(np.asarray(a, float), k).tolist()
W = dict(version=L['version'], half=H, grid=G, n=N, zmin=zmin, zmax=zmax, areaZ={k: round(v, 2) for k, v in flat.items()},
         paths=[dict(id=p['id'], w=p['w'], bridge=p['bridge'], pts=rd(p['pts'][::2] if p['bridge'] is None else p['pts'])) for p in paths],
         river=dict(split=nup, pts=rd(riv)), roots=[rd(r['p']) for r in roots], rootsBig=nbig,
         helix=[dict(pts=rd(h['pts'][:, :4], 3), landings=rd(h['land'], 4)) for h in helix], levels=levels, houses=houses,
         darkStair=rd(sp, 3), outposts=[dict(**o, z=round(gz(o['x'], o['y']), 2)) for o in L['outposts']],
         trees=dict(count=len(trees), chunks=to), rocks=dict(count=len(rocks), chunks=ro_))
json.dump(W, open(f'{OUT}/world.json', 'w'), separators=(',', ':')); json.dump(P, open(f'{OUT}/placements.json', 'w'), separators=(',', ':'))
np.savez_compressed(os.path.join(ROOT, 'tools/world/cache.npz'), Z=Z, riverd=river_d, pathd=path_d, trees=trees, slope=slope, rocks=rocks)
print('pohon', len(trees), {k: int(np.isin(trees[:, 3], v).sum()) for k, v in IDX.items()}, 'batu', len(rocks), 'rumah', len(houses), 'akar', len(roots), 'spiral m', [len(h['pts']) for h in helix])
print('area z', W['areaZ']); print('modul', {m: sum(len(v.get(m, [])) for v in P.values()) for m in sorted({k for v in P.values() for k in v})})
for p in paths: c = p['pts']; g = np.abs(np.diff(c[:, 2])) / 2; print(f"{p['id']:16s} {len(c)*2:5d} m  lereng maks {g.max():.2f}")

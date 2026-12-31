"""Peta ilustrasi 2048x2048 (utara di atas) dari data dunia yang sama dengan terrain. Keluaran: public/world/peta.webp"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); W = json.load(open(f'{ROOT}/public/world/world.json')); S = 2048; H = W['half']; k = S / (2 * H)
P = lambda x, y: ((np.asarray(x) + H) * k, (H - np.asarray(y)) * k)
q = np.fromfile(f'{ROOT}/public/world/height.bin', '<u2').reshape(W['n'], W['n']).astype(float); q[q == 65535] = np.nan; z = q / 65535 * (W['zmax'] - W['zmin']) + W['zmin']; z = np.where(np.isnan(z), 100, z)
Z = gaussian_filter(np.flipud(zoom(z, S / W['n'], order=1))[:S, :S], 1.6); gy, gx = np.gradient(Z * k * 2.2); L = np.array([-.55, -.6, .58]); n = np.stack([-gx, -gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); sh = np.clip((n * L).sum(-1) / .58, .35, 1.5)
t = np.clip((Z - 50) / 110, 0, 1)[..., None]; base = (np.array([22, 52, 40]) * (1 - t) + np.array([58, 84, 50]) * t) * sh[..., None]
c = np.abs(((Z / 6) % 1) - .5); g = np.hypot(gx, gy) / (k * 2.2) + 1e-3; line = np.clip(1 - (np.abs(((Z / 6 + .5) % 1) - .5) * 6 / g) / 1.1, 0, 1)[..., None] * .20; base = base * (1 - line) + np.array([201, 178, 122]) * line
im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)); A = 2; big = im.resize((S * A, S * A), Image.BICUBIC); d = ImageDraw.Draw(big, 'RGBA'); a = k * A
pt = lambda x, y: (float((x + H) * a), float((H - y) * a))
def stroke(pts, w, col): d.line([pt(p[0], p[1]) for p in pts], fill=col, width=max(1, int(w * a)), joint='curve')
r = W['river']['pts']
for pad, col in ((5, (14, 36, 34, 150)), (1.5, (190, 214, 190, 120)), (0, (38, 128, 134, 255))):
    for i in range(len(r) - 1):
        x, y = pt(r[i][0], r[i][1]); w = (r[i][3] + pad) * a; d.ellipse([x - w, y - w, x + w, y + w], fill=col if pad == 0 else col[:3] + (255,) if pad < 5 else (18, 44, 38, 255))
for i in range(0, len(r) - 8, 5):
    for o in (-.45, .1, .5): x0, y0 = r[i][0] + o * r[i][3], r[i][1]; x1, y1 = r[i + 4][0] + o * r[i + 4][3], r[i + 4][1]; d.line([pt(x0, y0), pt(x1, y1)], fill=(150, 214, 212, 60), width=3)
tr = np.fromfile(f'{ROOT}/public/world/trees.bin', np.dtype([('x', '<i2'), ('y', '<i2'), ('s', 'u1'), ('r', 'u1'), ('t', 'u1'), ('v', 'u1')])); o = np.argsort(-tr['y'].astype(int)); rng = np.random.default_rng(4)
TREE = json.load(open(f'{ROOT}/src/data/trees.json'))
for i in o:
    t_ = TREE[tr['t'][i]]; con_ = 'pine' in t_['id'] or 'fir' in t_['id']; x, y = pt(tr['x'][i] / 40, tr['y'][i] / 40); s = tr['s'][i] / 50 * t_['w'] * (.62 if con_ else .72) * a; v = tr['v'][i] / 255; c = np.array([44, 84, 42]) * (1 - v) + np.array([92, 122, 54]) * v
    if 'maple' in t_['id']: c = c * .7 + np.array([150, 128, 52]) * .3
    if con_: c = np.array([30, 72, 52]); d.polygon([(x - s * .8, y + s * .7), (x + s * .8, y + s * .7), (x, y - s * 1.5)], fill=(16, 38, 28, 150)); d.polygon([(x - s * .62, y + s * .5), (x + s * .62, y + s * .5), (x, y - s * 1.3)], fill=tuple(int(q_) for q_ in c)); continue
    d.ellipse([x - s, y - s * .75, x + s * 1.1, y + s * 1.05], fill=(12, 32, 24, 150)); d.ellipse([x - s, y - s, x + s, y + s * .85], fill=tuple(int(q_) for q_ in c)); d.ellipse([x - s * .7, y - s * .85, x + s * .25, y + s * .1], fill=tuple(int(min(255, q_ * 1.32 + 6)) for q_ in c) + (190,))
for w_, col in ((3.4, (26, 34, 24, 170)), (1.6, (120, 96, 60, 255)), (0, (226, 205, 158, 255))):
    for p in W['paths']: stroke(p['pts'], p['w'] * 1.15 + w_, col)
for R in W['roots']:
    for sc, col in ((1.0, (34, 28, 18, 230)), (.8, (112, 84, 50, 255)), (.34, (170, 136, 78, 255))):
        for i in range(len(R) - 1): x, y = pt(R[i][0], R[i][1]); w = max(R[i][3] * sc, .7) * a; d.ellipse([x - w, y - w, x + w, y + w], fill=col)
for p in W['paths']:                               # jalur yang melintas di atas air digambar ulang sebagai jembatan
    if p['bridge']: stroke(p['pts'][p['bridge'][0]:p['bridge'][1] + 1], p['w'] * 1.5 + 2, (70, 48, 28, 255)); stroke(p['pts'][p['bridge'][0]:p['bridge'][1] + 1], p['w'] * 1.5, (196, 160, 108, 255))
def disc(x, y, rad, col, out=None, w=0): X, Y = pt(x, y); w_ = rad * a; d.ellipse([X - w_, Y - w_, X + w_, Y + w_], fill=col, outline=out, width=int(w * a))
disc(0, 0, 138, (40, 31, 20, 255)); disc(0, 0, 133, (120, 90, 54, 255))
for i in range(90): b = i * 2 * np.pi / 90; d.line([pt(114 * np.cos(b), 114 * np.sin(b)), pt((130 + 3 * np.sin(i * 2.3)) * np.cos(b + .02), (130 + 3 * np.sin(i * 2.3)) * np.sin(b + .02))], fill=(64, 46, 27, 255), width=int(1.6 * a))
disc(0, 0, 113, (48, 38, 26, 255)); disc(0, 0, 110, (176, 146, 98, 255)); disc(0, 0, 17, (214, 190, 140, 255), (120, 90, 48, 255), 1.4)
for ang in (214.4, 327.0, 143.1): b = np.radians(ang); d.line([pt(104 * np.cos(b), 104 * np.sin(b)), pt(140 * np.cos(b), 140 * np.sin(b))], fill=(226, 205, 158, 255), width=int(15 * a))
for x, y, rad in ((-470, -250, 34), (-190, -130, 24), (200, -130, 14)): disc(x, y, rad, (190, 160, 112, 255), (110, 82, 48, 255), 1.6)
disc(-160, 120, 11.5, (30, 20, 44, 255), (128, 98, 190, 255), 2)
im = big.resize((S, S), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 60, 2)); f = np.asarray(im).astype(float); yy, xx = np.mgrid[0:S, 0:S] / S * 2 - 1; e = np.clip((np.maximum(np.abs(xx), np.abs(yy)) - .90) / .10, 0, 1)[..., None] ** 1.5; f = f * (1 - e * .8) + np.array([16, 38, 28]) * e * .8
Image.fromarray(f.clip(0, 255).astype(np.uint8)).save(f'{ROOT}/public/world/peta.webp', quality=84, method=6); print(os.path.getsize(f'{ROOT}/public/world/peta.webp') // 1024, 'KB')

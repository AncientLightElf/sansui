"""Mengolah set PBR (Poly Haven / ambientCG, CC0) dan atlas dedaunan ke public/assets/textures.
Sumber dibaca dari --src (hasil ekstrak paket npm, lihat docs/ASSETS.md)."""
import sys, os, math
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom

SRC = sys.argv[1]; OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/assets/textures')); os.makedirs(OUT, exist_ok=True)
E, M, Z = SRC + '/enviro/package/asset/', SRC + '/mav/package/', SRC + '/eztree/package/src/lib/assets/'
PH, AC = M + 'Textures/PolyHaven/', M + 'Textures/ambientCG/'
img = lambda f, s, m='RGB': np.asarray(Image.open(f).convert(m).resize((s, s), Image.LANCZOS), np.float32) / 255
def save(n, a, q=86, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=5, **k)
def grade(c, tint=(1, 1, 1), sat=1., gain=1., gamma=1.):
    l = c @ np.array([.3, .59, .11], np.float32); return np.clip((l[..., None] + (c - l[..., None]) * sat) * np.array(tint, np.float32) * gain, 0, 1) ** gamma
def tile_noise(n, wl, seed, octv=4, gain=.5):
    f = np.fft.fft2(np.random.default_rng(seed).standard_normal((n, n))); k = np.fft.fftfreq(n) * n; kx, ky = np.meshgrid(k, k); r = np.hypot(kx, ky); o = np.zeros((n, n))
    for i in range(octv):
        c = n / wl * 2 ** i; a = np.real(np.fft.ifft2(f * np.exp(-((r - c) / (c * .45)) ** 2))); o += gain ** i * a / a.std()
    return o / o.std()
def nrm(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    v = np.stack([-dx, dy, np.ones_like(h)], -1); return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5

def pbr(name, size, col, nor, rough, ao=None, height=None, metal=0., flip=False, g={}, inv=False, nq=88):
    save(name + '_c', grade(img(col, size), **g))
    n = img(nor, size)
    if flip: n = n * [1, -1, 1] + [0, 1, 0]
    save(name + '_n', n, nq)
    def ch(s, d):
        if s is None: return np.full((size, size), d, np.float32)
        if isinstance(s, (int, float)): return np.full((size, size), s, np.float32)
        f, c = s if isinstance(s, tuple) else (s, 'R'); im = Image.open(f); return np.asarray((im.getchannel(c) if c in im.getbands() else im.convert('L')).resize((size, size)), np.float32) / 255
    r = ch(rough, .9); r = 1 - r if inv else r
    save(name + '_orm', np.stack([ch(ao, 1.), r, ch(height, metal)], -1), 82)

def ph(n, s, name, **k): b = f'{PH}{n}/{n}'; pbr(name, s, b + '_diff_1k.jpg', b + '_nor_gl_1k.jpg', (b + '_mask_1k.png', 'A'), (b + '_mask_1k.png', 'G'), (b + '_mask_1k.png', 'B'), inv=True, **k)
def ac(n, s, name, **k): b = f'{AC}{n}/{n}'; pbr(name, s, b + '_1K-JPG_Color.jpg', b + '_1K-JPG_NormalGL.jpg', (b + '_MetallicSmoothness.png', 'A'), inv=True, **k)

def j_bark():
    b = E + 'bark_brown_02_2k_jpg/bark_brown_02_'; pbr('bark', 2048, b + 'diff_2k.jpg', b + 'nor_2k.jpg', b + 'rough_2k.jpg', b + 'ao_2k.jpg', None, g=dict(gain=1.18, sat=1.05, tint=(1.05, .99, .9)), nq=84)
def j_inner():
    b = Z + 'bark/willow_'; pbr('innerbark', 1024, b + 'color_1k.jpg', b + 'normal_1k.jpg', b + 'roughness_1k.jpg', b + 'ao_1k.jpg', None, g=dict(gain=1.0, tint=(1.12, .93, .72), sat=1.15))
def j_soil(): ph('brown_mud_leaves_01', 1024, 'soil', g=dict(gain=1.12, tint=(1.04, 1, .95), sat=.92))
def j_forest(): ph('forrest_ground_01', 1024, 'forest', g=dict(gain=.72, tint=(.92, 1.0, .72), sat=1.25))
def j_litter(): ph('leafy_grass', 1024, 'litter', g=dict(gain=.62, tint=(1.05, .92, .72), sat=1.05))
def j_rockf(): ph('rock_face_03', 1024, 'rock', g=dict(gain=.95, tint=(.9, 1.0, 1.12), sat=.38))
def j_turf():
    """Rumput rapat dilihat dari atas: helai digambar berlapis, yang paling atas paling terang. Albedo netral; warnanya diberikan shader."""
    from PIL import ImageDraw
    r = np.random.default_rng(77); n = 1024; k = 2; W = n * k; H_ = Image.new('F', (W, W), 0.); C = Image.new('F', (W, W), .16); dh, dc = ImageDraw.Draw(H_), ImageDraw.Draw(C); N_ = 15000; wl = tile_noise(64, 24, 5, 2)
    for i in range(N_):
        q = i / N_; x, y = r.uniform(0, W, 2); a = wl[int(y * 64 / W) % 64, int(x * 64 / W) % 64] * .9 + r.normal(0, .95); L = r.uniform(46, 120) * k; w = r.uniform(3.2, 6.4) * k; bend = r.normal(0, .55); P = []; px, py, th = x, y, a
        for j in range(6): t = j / 5; ww = w * (1 - t ** 1.6) / 2 + .2; P.append((px, py, ww, th, t)); px += math.cos(th) * L / 5; py += math.sin(th) * L / 5; th += bend / 5
        lum = (.22 + .5 * q) * r.uniform(.78, 1.22)
        for j in range(5):
            (x0, y0, w0, a0, t0), (x1, y1, w1, a1, t1) = P[j], P[j + 1]; t = (t0 + t1) / 2; poly = [(x0 - math.sin(a0) * w0, y0 + math.cos(a0) * w0), (x0 + math.sin(a0) * w0, y0 - math.cos(a0) * w0), (x1 + math.sin(a1) * w1, y1 - math.cos(a1) * w1), (x1 - math.sin(a1) * w1, y1 + math.cos(a1) * w1)]
            for ox in (-W, 0, W):
                for oy in (-W, 0, W):
                    if -200 < x + ox < W + 200 and -200 < y + oy < W + 200: pp = [(u + ox, v + oy) for u, v in poly]; dc.polygon(pp, fill=lum * (.45 + .75 * t)); dh.polygon(pp, fill=q * .7 + .3 * t)
    h = np.asarray(H_.resize((n, n), Image.LANCZOS)); c = np.asarray(C.resize((n, n), Image.LANCZOS)); c = np.clip(c / c.mean() * .5, 0, 1)
    save('turf_c', np.repeat(c[..., None], 3, 2)); save('turf_n', nrm(h, 5.), 88); save('turf_orm', np.stack([np.clip(.35 + h * .8, 0, 1), np.full_like(h, .9), h], -1), 82)
def maple_sprig(n):
    """Ranting maple digambar sendiri: daun menjari lima cuping dengan tulang daun, urutan belakang ke depan."""
    r = np.random.default_rng(12); W = n * 2; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    half = [(0, 0), (.10, .02), (.34, -.10), (.30, .04), (.44, .10), (.36, .17), (.40, .27), (.27, .27), (.52, .52), (.44, .53), (.47, .64), (.35, .60), (.30, .67), (.17, .52), (.20, .74), (.12, .73), (.11, .86), (.05, .84), (0, 1.0)]
    pts = np.array(half + [(-x, y) for x, y in half[-2:0:-1]]); twig = lambda t: (W * (.5 + .035 * math.sin(t * 4)), W * (1 - t * .80)); twc = (92, 66, 44, 255)
    for i in range(24): d.line([twig(i / 24), twig((i + 1) / 24)], fill=twc, width=int(W * (.011 - .008 * i / 24)) + 2)
    L = [(t, s) for t in (.20, .34, .48, .62, .76, .90) for s in (-1, 1)] + [(1.0, 0)]
    for t, s in sorted(L, key=lambda q: r.random()):
        bx, by = twig(min(t, 1)); ang = (math.pi / 2 - s * (1.0 - .35 * t) + r.normal(0, .14)); pet = W * (.10 - .05 * t) * (1 if s else .3); lx, ly = bx + math.cos(ang) * pet, by - math.sin(ang) * pet; d.line([(bx, by), (lx, ly)], fill=(128, 84, 52, 255), width=max(3, W // 420))
        sz = W * r.uniform(.205, .255) * (1.06 - .22 * t); a2 = ang + s * r.uniform(-.1, .35) - math.pi / 2; fs = r.uniform(.72, 1.); ca, sa = math.cos(a2), math.sin(a2); T = lambda q: (lx + (q[0] * fs * ca - q[1] * sa) * sz, ly - (q[0] * fs * sa + q[1] * ca) * sz)
        b = r.uniform(.78, 1.12); c0 = np.array([104, 126, 46]) * b * [1 + r.normal(0, .05), 1, 1]; d.polygon([T(q) for q in pts], fill=(*c0.astype(int), 255)); m = pts[pts[:, 0] >= 0]; d.polygon([T(q) for q in m], fill=(*(c0 * .86).astype(int), 255))
        for tip in [(0, 1.0), (.52, .52), (-.52, .52), (.34, -.10), (-.34, -.10)]:
            d.line([T((0, .02)), T((tip[0] * .93, tip[1] * .93))], fill=(*np.minimum(c0 * 1.36, 255).astype(int), 255), width=max(2, W // 620))
            for f in (.35, .55, .75):
                px, py = tip[0] * f, tip[1] * f + .02 * (1 - f); q = math.atan2(tip[1], tip[0])
                for sg in (-.65, .65): d.line([T((px, py)), T((px + math.cos(q + sg) * .13 * (1.1 - f), py + math.sin(q + sg) * .13 * (1.1 - f)))], fill=(*np.minimum(c0 * 1.18, 255).astype(int), 255), width=max(1, W // 1000))
    return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255
def j_foliage():
    """Atlas daun 2x2: oak, ash / maple, jarum. Warna diseragamkan ke hijau zaitun, piksel tepi diperluas agar mip tidak berpinggiran putih."""
    n = 1024; C = np.zeros((2 * n, 2 * n, 4), np.float32); Nn = np.zeros((2 * n, 2 * n, 3), np.float32)
    src = lambda f: np.asarray(Image.open(f'{Z}leaves/{f}_color.png').convert('RGBA').resize((n, n), Image.LANCZOS), np.float32) / 255
    for (cx, cy), a, tgt, sat in [((0, 0), src('oak'), (.345, .420, .190), .62), ((1, 0), src('ash'), (.325, .415, .195), .62), ((0, 1), maple_sprig(n), (.420, .455, .190), .9), ((1, 1), src('pine'), (.290, .365, .190), .55)]:
        rgb, al = a[..., :3].copy(), a[..., 3].copy(); al[:3] = al[:, :3] = al[:, -3:] = 0; solid = al > .75; ix = distance_transform_edt(~solid, return_distances=False, return_indices=True); rgb = rgb[ix[0], ix[1]]
        l = rgb @ np.array([.3, .59, .11], np.float32); rgb = l[..., None] + (rgb - l[..., None]) * sat; rgb *= np.array(tgt) / rgb[solid].mean(0); l = gaussian_filter(l, 1.2); h = l * .8 + gaussian_filter(solid.astype(np.float32), 5) * .5
        s_ = np.s_[cy * n:(cy + 1) * n, cx * n:(cx + 1) * n]; C[s_] = np.dstack([rgb, al]); Nn[s_] = nrm(h, 5.5)
    Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/foliage_c.webp', quality=84, method=5, exact=True, alpha_quality=88); save('foliage_n', np.asarray(Image.fromarray((np.clip(Nn, 0, 1) * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS), np.float32) / 255, 84)
def j_pinebark(): b = Z + 'bark/pine_'; pbr('pinebark', 1024, b + 'color_1k.jpg', b + 'normal_1k.jpg', b + 'roughness_1k.jpg', b + 'ao_1k.jpg', None, g=dict(gain=1.25, tint=(1.0, .98, .95), sat=.72))
def j_mrock(): ph('mossy_rock', 1024, 'mossrock', g=dict(gain=.82, sat=1.05))
def j_wood(): ac('Wood048', 1024, 'wood', g=dict(gain=.66, tint=(1.0, .82, .62), sat=.95))
def j_wood2(): b = E + 'Wood027_2K-JPG/Wood027_2K_'; pbr('darkwood', 1024, b + 'Color.jpg', b + 'Normal.jpg', b + 'Roughness.jpg', flip=True, g=dict(gain=1.35, sat=.8))
def j_plank(): b = E + 'WoodFloor041_2K-JPG/WoodFloor041_2K_'; pbr('planks', 1024, b + 'Color.jpg', b + 'Normal.jpg', b + 'Roughness.jpg', b + 'AmbientOcclusion.jpg', flip=True, g=dict(gain=1.25, tint=(1.06, .96, .82), sat=.9))
def j_shing(): b = E + 'brown_planks_04_2k_jpg/brown_planks_04_'; pbr('shingle', 1024, b + 'diff_2k.jpg', b + 'nor_2k.jpg', b + 'rough_2k.jpg', b + 'ao_2k.jpg', g=dict(gain=.62, tint=(.92, 1.0, .9), sat=.55))
def j_floor(): b = PH + 'large_floor_tiles_02/large_floor_tiles_02'; pbr('stone', 1024, b + '_diff_1k.jpg', b + '_nor_gl_1k.jpg', (b + '_MetallicSmoothness.png', 'A'), b + '_ao_1k.jpg', inv=True, g=dict(gain=1.3, tint=(1.1, 1.0, .88), sat=.6))
def j_gold(): ac('Metal032', 512, 'gold', metal=1., g=dict(gain=1.0, tint=(.95, .74, .42), sat=.6))
def j_cloth(): ac('Fabric019', 512, 'cloth', g=dict(gain=.95, sat=.2))
def j_rockscan():
    for i, n in enumerate(['Rock-Formation-Mossy', 'Rock-Mossy-01', 'Rock-Mossy-02']):
        save(f'rockscan{i}_c', grade(img(f'{M}Rocks/Mossy/T_{n}_Color.jpg', 1024), gain=.82, tint=(1, 1, .95))); save(f'rockscan{i}_n', img(f'{M}Rocks/Mossy/T_{n}_Normal.jpg', 1024), 84)
def j_moss():
    n = 1024; a = tile_noise(n, 90, 3, 5, .6); b = tile_noise(n, 9, 4, 3, .8); c = tile_noise(n, 3.5, 5, 1); h = a * .5 + b * .55 + c * .35
    t = np.clip(h * .2 + .5, 0, 1)[..., None]; col = np.array([.05, .075, .015]) * (1 - t) + np.array([.34, .40, .10]) * t
    hue = np.clip(tile_noise(n, 200, 6, 3) * .25 + .5, 0, 1)[..., None]; col = col * (np.array([.8, 1.02, .8]) * (1 - hue) + np.array([1.2, 1.0, .75]) * hue)
    save('moss_c', col); save('moss_n', nrm(h, .55)); save('moss_orm', np.stack([np.clip(.55 + h * .22, 0, 1), np.full((n, n), .95), np.clip(h * .2 + .5, 0, 1)], -1))
def j_water():
    n = 512; h = tile_noise(n, 90, 9, 4, .55); save('water_n', nrm(h, 2.2), 92)
    f = tile_noise(n, 60, 14, 5, .7); f = np.abs(f); foam = np.clip(1 - f * 1.7, 0, 1) ** 1.4; st = tile_noise(n, 40, 17, 4, .7)
    r = np.random.default_rng(3); s = gaussian_filter(r.standard_normal((n, n)), (46, 1.2), mode='wrap'); s2 = gaussian_filter(r.standard_normal((n, n)), (16, .7), mode='wrap'); s = s / s.std() * .6 + s2 / s2.std() * .5
    save('water_fx', np.stack([foam, np.clip(s * .28 + .5, 0, 1), np.clip(st * .22 + .5, 0, 1)], -1), 88)
    noi = np.stack([np.clip(tile_noise(512, w, 30 + i, 5) * .18 + .5, 0, 1) for i, w in enumerate((256, 128, 40))], -1); save('noise', noi, 95)

# ---------------------------------------------------------------- dedaunan
def bleed(rgba):
    a = rgba[..., 3]; idx = distance_transform_edt(a < .55, return_distances=False, return_indices=True); o = rgba.copy(); o[..., :3] = rgba[idx[0], idx[1], :3]; return o
def fgrade(im, gain=1., tint=(1, 1, 1), sat=1.): a = np.asarray(im.convert('RGBA'), np.float32) / 255; a = a.copy(); a[..., :3] = grade(a[..., :3], tint, sat, gain); return Image.fromarray((a * 255).astype(np.uint8))
def cluster(sprig, n, size, seed, count, sc, spread=.33, wrap=False, base=.38):
    r = np.random.default_rng(seed); W = Image.new('RGBA', (size, size), (0, 0, 0, 0)); H = np.zeros((size, size), np.float32)
    for i in range(count):
        t = i / count; s = int(size * sc * r.uniform(.75, 1.2)); sp = sprig[int(r.integers(len(sprig)))].resize((s, s), Image.LANCZOS)
        if wrap: x, y = r.uniform(0, size, 2); ang = r.uniform(0, 360)
        else:
            th = r.uniform(0, 2 * math.pi); q = spread * math.sqrt(r.uniform()) * size; x, y = size / 2 + q * math.cos(th), size / 2 + q * math.sin(th); ang = math.degrees(math.atan2(-(y - size / 2), x - size / 2)) - 90 + r.uniform(-45, 45)
        sp = sp.rotate(ang, expand=True, resample=Image.BICUBIC); a = np.asarray(sp, np.float32); f = base + (1 - base) * t ** .8; f *= r.uniform(.86, 1.12)
        sp = Image.fromarray(np.dstack([np.clip(a[..., :3] * f * r.uniform(.93, 1.07, 3), 0, 255), a[..., 3]]).astype(np.uint8))
        w, h = sp.size
        for ox in ((-size, 0, size) if wrap else (0,)):
            for oy in ((-size, 0, size) if wrap else (0,)):
                px, py = int(x - w / 2 + ox), int(y - h / 2 + oy)
                if px + w <= 0 or py + h <= 0 or px >= size or py >= size: continue
                W.paste(Image.alpha_composite(W.crop((px, py, px + w, py + h)), sp), (px, py)); al = np.asarray(sp.getchannel('A'), np.float32) / 255
                x0, y0, x1, y1 = max(px, 0), max(py, 0), min(px + w, size), min(py + h, size); A = al[y0 - py:y1 - py, x0 - px:x1 - px]; H[y0:y1, x0:x1] = H[y0:y1, x0:x1] * (1 - A) + (t * 1. + .1) * A
    return W, H
oak = lambda: fgrade(Image.open(Z + 'leaves/oak_color.png').convert('RGBA').resize((512, 512), Image.LANCZOS), .92, (1.02, 1.0, .72), 1.05)
ash = lambda: fgrade(Image.open(Z + 'leaves/ash_color.png').convert('RGBA').resize((512, 512), Image.LANCZOS), 1.0, (1.05, 1.02, .8), 1.05)
pine = lambda: fgrade(Image.open(Z + 'leaves/pine_color.png').convert('RGBA').resize((512, 512), Image.LANCZOS), .72, (.95, 1.0, .85), .95)
def j_leaf(): 
    A = np.zeros((2048, 2048, 4), np.float32)
    for (x, y, sp, sd, c, sc) in [(0, 0, [oak()], 1, 26, .4), (1024, 0, [oak(), ash()], 2, 26, .42), (0, 1024, [ash()], 3, 30, .46), (1024, 1024, [pine()], 4, 16, .5)]:
        im, _ = cluster(sp, 0, 1024, sd, c, sc, .27); A[y:y + 1024, x:x + 1024] = bleed(np.asarray(im, np.float32) / 255)
    save('leaves', A, 84, exact=True, alpha_quality=80)
def j_canopy():
    im, H = cluster([oak(), oak(), ash()], 0, 1024, 7, 520, .17, wrap=True, base=.22); a = np.asarray(im, np.float32) / 255; bg = np.array([.03, .045, .012]); c = a[..., :3] * a[..., 3:] + bg * (1 - a[..., 3:])
    save('canopy_c', c, 84); save('canopy_n', nrm(gaussian_filter(H, 1.2, mode='wrap'), 5.), 82)
def shade_leaf(d, pts, col, ss=1): d.polygon([tuple(p) for p in pts], fill=tuple(int(np.clip(c, 0, 1) * 255) for c in col) + (255,))
def frond(w, h, seed, n=30, tint=(1, 1, 1)):
    ss = 2; W, H_ = w * ss, h * ss; im = Image.new('RGBA', (W, H_), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed); tint = np.array(tint)
    for i in range(n, -1, -1):
        t = i / n; y = H_ * (.985 - .93 * t); ln = W * .485 * (math.sin(math.pi * min(1, (t * .86 + .14)) ** .8) ** .75) * (1 if t > .06 else .6)
        for sd in (-1, 1):
            m = 15; a0 = math.radians(18 + 26 * t) + r.uniform(-.05, .05); base = np.array([W / 2, y]); dr_ = np.array([sd * math.cos(a0), -math.sin(a0)]); pr = np.array([-dr_[1], dr_[0]])
            shade = r.uniform(.8, 1.12)
            for q in range(m, 0, -1):
                u = q / m; c = base + dr_ * ln * u * .96 + np.array([0, 1]) * ln * .10 * u * u; pl = H_ / n * .72 * (1 - u) ** .45 + 3
                for s2 in (-1, 1):
                    e = c + pr * s2 * pl * .62 + dr_ * pl * .42; wv = dr_ * pl * .27; g = (.55 + .45 * u) * shade * (1.08 if s2 * sd < 0 else .86)
                    shade_leaf(d, [c - wv, c + (e - c) * .55 - wv * .95, e, c + (e - c) * .5 + wv * .9, c + wv], np.array([.27, .46, .10]) * g * tint)
            d.line([tuple(base), tuple(base + dr_ * ln * .92 + np.array([0, 1]) * ln * .085)], fill=(116, 142, 52, 255), width=max(2, int(2.2 * ss)))
    d.line([(W / 2, H_), (W / 2, H_ * .06)], fill=(122, 128, 58, 255), width=int(4 * ss)); return im.resize((w, h), Image.LANCZOS)
def broad(w, h, seed):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = 1 - y / h; u = (x / w - .5) * 2; wd = .86 * np.sin(np.pi * np.clip((t - .16) / .82, 0, 1) ** .72) ** .8; a = (np.abs(u) < wd) | ((np.abs(u) < .035) & (t < .2)); a = gaussian_filter(a.astype(np.float32), .8)
    vein = np.abs(((t * 9 - np.abs(u) * 1.3 * 2.2) % 1) - .5); v = np.clip(1 - vein * 9, 0, 1) * (np.abs(u) < wd * .93); mid = np.exp(-(u / .025) ** 2); side = np.where(u > 0, 1.07, .86); n = zoom(np.random.default_rng(seed).standard_normal((h // 24, w // 24)), 24, order=1)[:h, :w]; n = np.pad(n, ((0, h - n.shape[0]), (0, w - n.shape[1])), 'edge')
    l = side * (.82 + .3 * (1 - np.abs(u))) * (1 + .06 * n); c = np.array([.20, .37, .09]) * l[..., None] + np.array([.18, .2, .07]) * (v * .35 + mid * .9)[..., None]; return Image.fromarray((np.clip(np.dstack([c, a]), 0, 1) * 255).astype(np.uint8))
def petals(sz, n, col, core, wide=.34, seed=0, inner=.1):
    ss = 3; S = sz * ss; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    for k in range(3, 0, -1):
        for i in range(n):
            a = 2 * math.pi * i / n + r.uniform(-.06, .06); L_ = S * .47 * (.72 + .28 * k / 3) * r.uniform(.94, 1.0); dv = np.array([math.cos(a), math.sin(a)]); pv = np.array([-dv[1], dv[0]]); ps = []
            for t in np.linspace(0, 1, 14): ps.append(S / 2 + dv * L_ * t + pv * L_ * wide * (k / 3) * math.sin(math.pi * t ** .7) ** .8)
            for t in np.linspace(1, 0, 14): ps.append(S / 2 + dv * L_ * t - pv * L_ * wide * (k / 3) * math.sin(math.pi * t ** .7) ** .8)
            shade_leaf(d, ps, np.array(col) * (.8 + .1 * (3 - k)) * r.uniform(.95, 1.04))
    q = S * inner; d.ellipse([S / 2 - q, S / 2 - q, S / 2 + q, S / 2 + q], fill=tuple(int(c * 255) for c in core) + (255,)); return im.resize((sz, sz), Image.LANCZOS)
def j_plants():
    A = Image.new('RGBA', (2048, 2048), (0, 0, 0, 0)); A.paste(frond(500, 1016, 1), (6, 4)); A.paste(frond(500, 1016, 2, 38, (1.12, 1.03, .85)), (518, 4)); A.paste(broad(490, 1010, 3), (1035, 6))
    b = fgrade(Image.open(M + 'Plants/Bush/T_Bush-Leaves_Color.png'), 1.35, (1.05, 1.05, .8)); q = b.size[0] // 2; A.paste(b.crop((0, 0, q, q)).resize((500, 500)), (1542, 6)); A.paste(b.crop((q, q, 2 * q - q // 6, 2 * q)).resize((500, 500)), (1542, 518))
    g = fgrade(Image.open(M + 'Plants/Grass/T_Grass_Color.png'), 1.25, (.98, 1.02, .8), 1.05); s = g.size[0]; c = s // 3; rh = s / 4
    for i in range(3):
        cr = g.crop((i * c, int(rh * 3), (i + 1) * c, s)); bb = cr.getbbox(); cr = cr.crop(bb); A.paste(cr.resize((496, 488), Image.LANCZOS), (8 + i * 512, 1024 + 20))
    t = fgrade(Image.open(M + 'Plants/Grass/T_Grass-Tall_Color.png'), 1.2); s = t.size[0]; cr = t.crop((0, 0, int(s * .42), s // 2)); cr = cr.crop(cr.getbbox()); A.paste(cr.resize((496, 500), Image.LANCZOS), (1544, 1034))
    A.paste(petals(440, 6, (.97, .97, .93), (.93, .76, .2), .3, 1), (36, 1572)); A.paste(petals(440, 5, (.62, .48, .86), (.92, .85, .5), .4, 2), (548, 1572))
    r = np.random.default_rng(8); w = Image.new('RGBA', (500, 500), (0, 0, 0, 0)); fl = petals(90, 5, (.60, .45, .80), (.85, .8, .9), .42, 3)
    for i in range(130): t_ = r.uniform(); sp = 120 * (1 - t_) ** .8; f = fl.rotate(r.uniform(0, 360)).resize((int(34 + 40 * (1 - t_)),) * 2); w.alpha_composite(fgrade(f, r.uniform(.75, 1.15)), (int(np.clip(250 + r.uniform(-1, 1) * sp - 30, 0, 420)), int(np.clip(440 * t_, 0, 425))))
    A.paste(w, (1030, 1542)); iv, _ = cluster([ash()], 0, 500, 12, 13, .6, .2); A.paste(iv, (1542, 1542))
    save('plants', bleed(np.asarray(A, np.float32) / 255), 84, exact=True, alpha_quality=82)
def j_ivy():
    sp = ash(); W, H_ = 512, 1024; r = np.random.default_rng(5); im = Image.new('RGBA', (W, H_), (0, 0, 0, 0)); d = ImageDraw.Draw(im); xs = np.linspace(60, W - 60, 6)
    for x in xs: d.line([(x + 10 * math.sin(2 * math.pi * y / H_ * 2 + x), y) for y in range(0, H_ + 1, 16)], fill=(70, 62, 30, 255), width=5)
    for i in range(170):
        x = xs[r.integers(6)] + r.normal(0, 20); y = r.uniform(0, H_); s = int(r.uniform(90, 150)); f = fgrade(sp.resize((s, s)).rotate(180 + r.uniform(-60, 60), expand=True), .45 + .6 * i / 170); 
        for oy in (-H_, 0, H_):
            px, py = int(np.clip(x - f.size[0] / 2, 0, W - f.size[0])), int(y - f.size[1] / 2 + oy)
            if py + f.size[1] <= 0 or py >= H_: continue
            im.paste(Image.alpha_composite(im.crop((px, py, px + f.size[0], py + f.size[1])), f), (px, py))
    save('ivy', bleed(np.asarray(im, np.float32) / 255), 84, exact=True, alpha_quality=80)

def tree_strokes(d, x, y, a, l, w, k, col, r, sym=True):
    if k == 0 or l < 4: return
    x2, y2 = x + math.cos(a) * l, y - math.sin(a) * l; d.line([(x, y), (x2, y2)], fill=col, width=max(int(w), 1)); d.ellipse([x2 - w / 2, y2 - w / 2, x2 + w / 2, y2 + w / 2], fill=col)
    for s in (-1, 1): tree_strokes(d, x2, y2, a + s * (.42 + .05 * k), l * .74, w * .72, k - 1, col, r)
def j_decor():
    # panji: hijau dan ungu, emblem pohon emas; satu atlas 1024x1024 (kiri hijau, kanan ungu)
    im = Image.new('RGB', (1024, 1024)); cl = grade(img(AC + 'Fabric019/Fabric019_1K-JPG_Color.jpg', 512), sat=.1); f = np.tile(cl, (2, 2, 1)); n = tile_noise(1024, 300, 2, 3)[..., None] * .04 + 1
    base = np.where((np.arange(1024) < 512)[None, :, None], np.array([.075, .19, .12]), np.array([.19, .075, .27])); im = Image.fromarray((np.clip(f * base * 1.15 * n, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); gc = (188, 150, 78)
    for ox in (0, 512):
        for m, w in ((26, 9), (44, 3)): d.line([(ox + m, 0), (ox + m, 830 - m), (ox + 256, 1000 - m), (ox + 512 - m, 830 - m), (ox + 512 - m, 0)], fill=gc, width=w, joint='curve')
        d.line([(ox + 256, 690), (ox + 256, 520)], fill=gc, width=13); tree_strokes(d, ox + 256, 520, math.pi / 2, 78, 11, 6, gc, None)
        for s in (-1, 1): d.arc([ox + 256 - 130, 560, ox + 256 + 130, 780], 90 if s < 0 else 20, 160 if s < 0 else 90, fill=gc, width=7)
    save('banner', np.asarray(im, np.float32) / 255)
    # kaca patri: sel voronoi di antara cabang
    n = 1024; r = np.random.default_rng(4); from scipy.spatial import cKDTree
    pts = r.uniform(0, n, (420, 2)); yy, xx = np.mgrid[0:n, 0:n]; dd, ii = cKDTree(pts).query(np.c_[xx.ravel(), yy.ravel()], k=2); e = (dd[:, 1] - dd[:, 0]).reshape(n, n); pal = np.array([[.30, .62, .42], [.52, .76, .52], [.22, .52, .50], [.80, .82, .55], [.62, .80, .78], [.88, .74, .36], [.16, .42, .30]]); 
    cd = np.hypot(pts[:, 0] - n / 2, (pts[:, 1] - n * .42)) / n; pick = np.clip((cd * 8 + r.normal(0, 1.5, len(pts))).astype(int), 0, 6); order = np.array([5, 3, 1, 0, 2, 4, 6]); c = pal[order[pick]][ii[:, 0].reshape(n, n)] * r.uniform(.8, 1.15, len(pts))[ii[:, 0].reshape(n, n)][..., None]; c = c * np.clip((e - 2) / 3, .05, 1)[..., None]
    im = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); d.line([(512, 1024), (512, 640)], fill=(60, 40, 20), width=34); tree_strokes(d, 512, 660, math.pi / 2, 170, 26, 7, (62, 42, 22), None); save('glass', np.asarray(im, np.float32) / 255)
    # inlay emas lantai aula: R=masker emas
    ss = 2; S = 1024 * ss; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); C = S / 2
    for q, w in ((.96, 10), (.92, 4), (.60, 8), (.57, 3), (.26, 7)): d.ellipse([C - C * q, C - C * q, C + C * q, C + C * q], outline=255, width=w * ss // 2)
    for i in range(12):
        a = 2 * math.pi * i / 12
        for sg in (-1, 1): d.line([(C + math.cos(a + sg * .26 * math.sin(math.pi * t)) * C * (.26 + .34 * t), C + math.sin(a + sg * .26 * math.sin(math.pi * t)) * C * (.26 + .34 * t)) for t in np.linspace(0, 1, 30)], fill=255, width=3 * ss)
        for sg in (-1, 1): d.line([(C + math.cos(a + sg * .24 * math.sin(math.pi * t) ** .7) * C * (.6 + .32 * t), C + math.sin(a + sg * .24 * math.sin(math.pi * t) ** .7) * C * (.6 + .32 * t)) for t in np.linspace(0, 1, 30)], fill=255, width=4 * ss)
        d.line([(C + math.cos(a) * C * .62, C + math.sin(a) * C * .62), (C + math.cos(a) * C * .88, C + math.sin(a) * C * .88)], fill=255, width=2 * ss)
        for t in (.68, .74, .8):
            for sg in (-1, 1): d.line([(C + math.cos(a + sg * .12 * u) * C * (t + .05 * u), C + math.sin(a + sg * .12 * u) * C * (t + .05 * u)) for u in np.linspace(0, 1, 8)], fill=255, width=2 * ss)
    save('inlay', np.repeat(np.asarray(im.resize((1024, 1024), Image.LANCZOS), np.float32)[..., None] / 255, 3, 2), 90)
def j_cloud():
    n = 512; A = np.zeros((n, n * 2, 4), np.float32); yy, xx = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    for k in range(2):
        f = tile_noise(n, 170, 50 + k, 6, .62); env = 1 - np.hypot(xx * 1.05, yy * (1.7 if k else 1.45)); d_ = np.clip(env * 1.5 + f * .24 - .25, 0, 1); a = d_ ** 1.3; up = np.clip(.62 - yy * .3 + f * .07, 0, 1); A[:, k * n:(k + 1) * n] = np.dstack([up, up, up * .5 + .5, np.clip(a, 0, 1)])
    save('cloud', A, 85, alpha_quality=85)
def j_sky():
    raw = open(M + 'HDRIs/kloofendal_48d_partly_cloudy_puresky_2k.hdr', 'rb').read(); i = raw.index(b'\n\n') + 2; j = raw.index(b'\n', i); H_, W = 1024, 2048; b = np.frombuffer(raw[j + 1:], np.uint8); o = np.zeros((H_, W, 4), np.uint8); p = 0
    for y in range(H_):
        p += 4
        for c in range(4):
            x = 0
            while x < W:
                v = int(b[p]); p += 1
                if v > 128: o[y, x:x + v - 128, c] = b[p]; p += 1; x += v - 128
                else: o[y, x:x + v, c] = b[p:p + v]; p += v; x += v
    f = o[..., :3].astype(np.float32) * np.exp2(o[..., 3:].astype(np.float32) - 136); l = f.sum(-1); sy, sx = np.unravel_index(np.argmax(gaussian_filter(l, 3)), l.shape); print('matahari uv', sx / W, sy / H_, 'median', np.median(f[:512], (0, 1)))
    s = np.roll(f, W // 2 - sx, 1); s = s[:560]; t = np.clip(s / 1.6, 0, None); t = t / (1 + t * .25); save('sky', np.clip(t, 0, 1) ** (1 / 2.2), 92)

if __name__ == '__main__':
    jobs = [v for k, v in list(globals().items()) if k.startswith('j_') and (len(sys.argv) < 3 or k[2:] in sys.argv[2:])]
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(j) for j in jobs]: f.result()
    print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB', len(os.listdir(OUT)))

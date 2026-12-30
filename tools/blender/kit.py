"""Pustaka kecil: menyusun mesh berbasis numpy, memanggang AO vertex dengan Cycles, mengekspor GLB + .blend."""
import bpy, json, math, os, sys
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'art', 'raw'); BLEND = os.path.join(ROOT, 'art', 'blend'); os.makedirs(RAW, exist_ok=True); os.makedirs(BLEND, exist_ok=True)
L = json.load(open(os.path.join(ROOT, 'src/data/layout.json')))
W = json.load(open(os.path.join(ROOT, 'public/world/world.json')))
A = lambda *x: np.array(x, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
TEX = {'M_Bark': 3.2, 'M_InnerBark': 3., 'M_Wood': 1.6, 'M_DarkWood': 1.6, 'M_Planks': 2.6, 'M_Shingle': 1.7, 'M_Stone': 3., 'M_Gold': .8, 'M_Cloth': 1., 'M_Rock': 6., 'M_MossRock': 3., 'M_Moss': 2.4, 'M_Soil': 3.}
_h = np.fromfile(os.path.join(ROOT, 'public/world/height.bin'), '<u2').reshape(W['n'], W['n']).astype(float)
_h[_h == 65535] = (100 - W['zmin']) / (W['zmax'] - W['zmin']) * 65535
HM = _h / 65535 * (W['zmax'] - W['zmin']) + W['zmin']
def ground(x, y):
    fx = np.clip((np.asarray(x, float) + W['half']) / W['grid'], 0, W['n'] - 1.001); fy = np.clip((np.asarray(y, float) + W['half']) / W['grid'], 0, W['n'] - 1.001)
    i, j = fx.astype(int), fy.astype(int); u, v = fx - i, fy - j
    return HM[j, i] * (1 - u) * (1 - v) + HM[j, i + 1] * u * (1 - v) + HM[j + 1, i] * (1 - u) * v + HM[j + 1, i + 1] * u * v

_perm = np.random.default_rng(99).permutation(256); _perm = np.r_[_perm, _perm, _perm]; _val = np.random.default_rng(98).uniform(-1, 1, 256)
def noise3(p):
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); i &= 255; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                o = o + w * _val[_perm[_perm[_perm[(i[..., 0] + a) & 255] + ((i[..., 1] + b) & 255)] + ((i[..., 2] + c) & 255)]]
    return o
def fbm3(p, n=4, g=.5):
    o = 0; a = 1.; p = np.asarray(p, float)
    for k in range(n): o = o + a * noise3(p + k * 17.3); p = p * 2.03; a *= g
    return o
def spline(pts, n):
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for t in np.linspace(0, len(p) - 1, n):
        i = min(int(t), len(p) - 2); u = t - i; a, b, c, d = q[i:i + 4]
        o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(o)
def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])

class Mesh:
    def __init__(s): s.parts = []; s.M = np.eye(3); s.T = np.zeros(3)
    def at(s, x=0, y=0, z=0, yaw=0, pitch=0, scale=1.):
        cp, sp = math.cos(pitch), math.sin(pitch); s.M = rotz(yaw) @ np.array([[cp, 0, -sp], [0, 1, 0], [sp, 0, cp]]) * scale; s.T = A(x, y, z); return s
    def add(s, v, n, uv, f, mat, tint=(1, 1, 1)):
        v = np.asarray(v, float).reshape(-1, 3); n = np.asarray(n, float).reshape(-1, 3); c = np.broadcast_to(np.asarray(tint, float), (len(v), 3)); f = np.asarray(f, int).reshape(-1, 3)
        w = np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), n[f].sum(1)) < 0; f = np.where(w[:, None], f[:, ::-1], f)      # putaran sisi mengikuti normal
        s.parts.append((v @ s.M.T + s.T, unit(n @ s.M.T), np.asarray(uv, float).reshape(-1, 2), c.copy(), f, mat))
    def grid(s, P, uv, mat, tint=(1, 1, 1), flip=False, closed_u=False, N=None, mask=None):
        """P[i][j]: i melingkar/lintang, j memanjang."""
        P = np.asarray(P, float); m, n = P.shape[:2]
        if N is None:
            if closed_u: du = np.roll(P[:-1], -1, 0) - np.roll(P[:-1], 1, 0); du = np.concatenate([du, du[:1]])
            else: du = np.gradient(P, axis=0)
            N = np.cross(du, np.gradient(P, axis=1)); N = -N if flip else N
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij')
        if mask is not None: i, j = i[mask], j[mask]
        a = (i * n + j).ravel(); b, c, d = a + n, a + n + 1, a + 1
        f = np.concatenate([np.c_[a, b, c], np.c_[a, c, d]]); f = f[:, ::-1] if flip else f
        t = np.asarray(tint, float); t = t.reshape(-1, 3) if t.ndim > 1 else t
        s.add(P, N, uv, f, mat, t)
    def tube(s, P, r, mat='M_Wood', sides=8, tint=(1, 1, 1), caps=True, bump=0., uvs=None, flat=1., sq=None, lobes=0):
        P = np.asarray(P, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), (n,)); t = unit(np.gradient(P, axis=0))
        u0 = A(0, 0, 1) if abs(t[0, 2]) < .9 else A(1, 0, 0); U = [unit(np.cross(u0, t[0]))]
        for k in range(1, n): U.append(unit(U[-1] - t[k] * np.dot(U[-1], t[k])))
        U = np.array(U); Vv = np.cross(t, U); a = np.linspace(0, 2 * np.pi, sides + 1); c, q = np.cos(a), np.sin(a)
        R = np.broadcast_to(r, (sides + 1, n)).copy(); D = c[:, None, None] * U[None] + q[:, None, None] * Vv[None] * flat
        if bump: pp = P[None] + D * R[..., None]; b = fbm3(pp / (r.max() * 1.6 + .02), 3); b[-1] = b[0]; R = R * (1 + bump * b)
        if lobes: R = R * (1 + .16 * np.abs(np.sin(a[:, None] * lobes / 2 + np.arange(n)[None] * .05)))
        X = P[None] + D * R[..., None]; ts = uvs or TEX.get(mat, 1.); rep = max(1, round(2 * np.pi * r.max() / ts))
        L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; seg = np.r_[0, np.cumsum(np.diff(L_) * rep / (2 * np.pi * np.maximum((r[1:] + r[:-1]) / 2, r.max() * .3)))]
        uv = np.stack([np.broadcast_to((a / (2 * np.pi) * rep)[:, None], R.shape), np.broadcast_to(seg[None], R.shape)], -1)
        s.grid(X, uv, mat, tint, closed_u=True, flip=False)
        if caps:
            for k, sg in ((0, -1), (-1, 1)):
                if r[k] < .012: continue
                v = np.vstack([P[k], X[:-1, k]]); f = [[0, 1 + i, 1 + (i + 1) % sides] for i in range(sides)]; f = np.array(f); f = f[:, ::-1] if sg < 0 else f
                s.add(v, np.tile(t[k] * sg, (len(v), 1)), np.vstack([[0, 0], np.c_[c[:-1], q[:-1]] * r[k] / ts]), f, mat, tint)
    def beam(s, a, b, w=.12, h=None, mat='M_Wood', tint=(1, 1, 1), up=(0, 0, 1), ch=.18):
        h = h or w; a, b = np.asarray(a, float), np.asarray(b, float); t = unit(b - a); ln = np.linalg.norm(b - a); up = A(*up) if abs(np.dot(t, up)) < .95 else A(1, 0, 0)
        x = unit(np.cross(up, t)); y = np.cross(t, x); c = min(w, h) * ch; q = [(w / 2 - c, -h / 2), (w / 2, -h / 2 + c), (w / 2, h / 2 - c), (w / 2 - c, h / 2), (-w / 2 + c, h / 2), (-w / 2, h / 2 - c), (-w / 2, -h / 2 + c), (-w / 2 + c, -h / 2)]
        ts = TEX.get(mat, 1.); V, N, UV, F = [], [], [], []; per = 0
        for i in range(8):
            p, r_ = q[i], q[(i + 1) % 8]; e = math.dist(p, r_); n = x * (r_[1] - p[1]) - y * (r_[0] - p[0]); k = len(V)
            for o, l_ in ((a, 0), (b, ln)):
                V += [o + x * p[0] + y * p[1], o + x * r_[0] + y * r_[1]]; N += [n, n]; UV += [[l_ / ts, per / ts], [l_ / ts, (per + e) / ts]]
            F += [[k, k + 1, k + 3], [k, k + 3, k + 2]]; per += e
        for o, sg in ((a, -1), (b, 1)):
            k = len(V); V += [o + x * p[0] + y * p[1] for p in q]; N += [t * sg] * 8; UV += [[p[0] / ts, p[1] / ts] for p in q]; F += [[k, k + i, k + i + 1] if sg > 0 else [k, k + i + 1, k + i] for i in range(1, 7)]
        s.add(V, N, UV, F, mat, tint)
    def lathe(s, prof, mat, seg=24, tint=(1, 1, 1), a0=0, a1=2 * math.pi, wob=0., urep=None, flip=False, sxy=(1, 1)):
        p = np.asarray(prof, float); a = np.linspace(a0, a1, seg + 1); r = np.broadcast_to(p[None, :, 0], (seg + 1, len(p)))
        if wob: r = r * (1 + wob * np.sin(a[:, None] * 5 + 1) + wob * .6 * np.sin(a[:, None] * 9))
        P = np.stack([np.cos(a)[:, None] * r * sxy[0], np.sin(a)[:, None] * r * sxy[1], np.broadcast_to(p[None, :, 1], r.shape)], -1)
        ts = TEX.get(mat, 1.); l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; rep = urep or max(1, round((a1 - a0) * p[:, 0].max() / ts))
        uv = np.stack([np.broadcast_to(((a - a0) / (a1 - a0) * rep)[:, None], r.shape), np.broadcast_to(l_[None] / ts, r.shape)], -1); s.grid(P, uv, mat, tint, closed_u=abs(a1 - a0 - 2 * math.pi) < 1e-6, flip=flip)
    def disc(s, r0, r1, z, mat, seg=32, tint=(1, 1, 1), down=False, a0=0, a1=2 * math.pi, rings=1, uvmode='planar', c=(0, 0)):
        a = np.linspace(a0, a1, seg + 1); r = np.linspace(r0, r1, rings + 1); P = np.stack([c[0] + np.cos(a)[:, None] * r, c[1] + np.sin(a)[:, None] * r, np.full((seg + 1, rings + 1), float(z))], -1); ts = TEX.get(mat, 1.)
        uv = P[..., :2] / ts if uvmode == 'planar' else np.stack([P[..., 0] / r1 * .5 + .5, P[..., 1] / r1 * .5 + .5], -1)
        N = np.broadcast_to(A(0, 0, -1 if down else 1), P.shape); s.grid(P, uv, mat, tint, flip=not down, N=N)
    def quad(s, p, mat, uv=((0, 0), (1, 0), (1, 1), (0, 1)), tint=(1, 1, 1), n=None, two=False):
        p = np.asarray(p, float); n = np.cross(p[1] - p[0], p[3] - p[0]) if n is None else n; s.add(p, np.tile(n, (4, 1)) if np.ndim(n) == 1 else n, uv, [[0, 1, 2], [0, 2, 3]], mat, tint)
        if two: s.add(p, np.tile(-np.asarray(n), (4, 1)), uv, [[2, 1, 0], [3, 2, 0]], mat, tint)
    def deck(s, C, w, mat='M_Planks', th=.16, tint=(1, 1, 1), nrm=None):
        """Papan jalur mengikuti garis tengah C (n,3), lebar w (skalar/array)."""
        C = np.asarray(C, float); t = unit(np.gradient(C, axis=0) * [1, 1, 0]); nn = np.c_[-t[:, 1], t[:, 0], 0 * t[:, 0]] if nrm is None else nrm; w = np.broadcast_to(np.asarray(w, float), (len(C),))[:, None] / 2
        l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; ts = TEX[mat]; a, b = C - nn * w, C + nn * w; dn = A(0, 0, -th)
        # papan melintang: v tekstur searah jalur
        def strip(p, q, u0, u1, flip=False): s.grid(np.stack([p, q]), np.stack([np.stack([l_ / ts, np.full_like(l_, u0)], -1), np.stack([l_ / ts, np.full_like(l_, u1)], -1)]), mat, tint, flip=flip)
        W_ = float(w.mean() * 2); strip(a, b, 0, W_ / ts, flip=True); strip(b + dn, a + dn, 0, W_ / ts, flip=True); strip(a + dn, a, 0, th / ts, flip=True); strip(b, b + dn, 0, th / ts, flip=True)
    def merged(s):
        out = {}
        for p in s.parts: out.setdefault(p[5], []).append(p)
        V, N, UV, C, F, MI, mats, k = [], [], [], [], [], [], [], 0
        for m, ps in out.items():
            for p in ps: V.append(p[0]); N.append(p[1]); UV.append(p[2]); C.append(p[3]); F.append(p[4] + k); MI.append(np.full(len(p[4]), len(mats))); k += len(p[0])
            mats.append(m)
        return np.vstack(V), np.vstack(N), np.vstack(UV), np.vstack(C), np.vstack(F), np.concatenate(MI), mats

_mats = {}
MATS = json.load(open(os.path.join(ROOT, 'src/data/materials.json')))
def material(n):
    """Material .blend bertekstur (warna x vertex color, normal, ORM) sesuai src/data/materials.json."""
    if n in bpy.data.materials: return bpy.data.materials[n]
    d = MATS.get(n, {}); mt = bpy.data.materials.new(n); mt.use_nodes = True; nt = mt.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); lk = nt.links.new
    def tex(suffix, cs):
        f = os.path.join(ROOT, 'public/assets/textures', suffix + '.webp')
        if not os.path.exists(f): return None
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f, check_existing=True); t.image.colorspace_settings.name = cs; return t
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; a, b = [i for i in mx.inputs if i.type == 'RGBA'][:2]; out = [o for o in mx.outputs if o.type == 'RGBA'][0]; lk(at.outputs['Color'], b)
    t = tex(d.get('map', ''), 'sRGB') if d.get('map') else None
    if t: lk(t.outputs['Color'], a)
    else: a.default_value = (*d.get('color', [.8, .8, .8]), 1)
    lk(out, bs.inputs['Base Color'])
    if t and d.get('alpha'): lk(t.outputs['Alpha'], bs.inputs['Alpha'])
    if d.get('set'):
        q = tex(d['set'] + '_n', 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); lk(q.outputs['Color'], nm.inputs['Color']); lk(nm.outputs['Normal'], bs.inputs['Normal']); q = tex(d['set'] + '_orm', 'Non-Color'); sp = nt.nodes.new('ShaderNodeSeparateColor'); lk(q.outputs['Color'], sp.inputs['Color']); lk(sp.outputs['Green'], bs.inputs['Roughness'])
    if d.get('metal'): bs.inputs['Metallic'].default_value = d['metal']
    if d.get('emissive'): bs.inputs['Emission Color'].default_value = (*d['emissive'], 1); bs.inputs['Emission Strength'].default_value = d.get('emit', 3)
    return mt
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; w = bpy.data.worlds.new('W'); sc.world = w

def to_object(name, m, ao=0., aomul=1., col=False):
    V, N, UV, C, F, MI, mats = m.merged(); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist(), shade_flat=False)
    if col: ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
    for x in mats: me.materials.append(material(x))
    me.polygons.foreach_set('material_index', MI.astype(np.int32)); uvl = me.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv', UV[F.ravel()].astype(np.float32).ravel())
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.normals_split_custom_set_from_vertices(N.astype(np.float32).tolist())
    c = np.c_[np.clip(C, 0, 4), np.ones(len(C))]
    if ao > 0:
        for o in bpy.context.scene.objects: o.hide_render = o is not ob; o.select_set(o is ob)
        bpy.context.view_layer.objects.active = ob; sc = bpy.context.scene; sc.world.light_settings.distance = ao; sc.render.bake.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type='AO'); ca = me.color_attributes['Col']; q = np.zeros(len(V) * 4, np.float32); ca.data.foreach_get('color', q); q = q.reshape(-1, 4)[:, :3].mean(1)
        c[:, :3] *= (1 - aomul * (1 - np.clip(q * 1.08, 0, 1)))[:, None]
    ca.data.foreach_set('color', c.astype(np.float32).ravel()); return ob

def export(fname, objs):
    for o in bpy.context.scene.objects: o.hide_render = False; o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, fname + '.glb'), export_format='GLB', use_selection=True, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_animations=False, export_normals=True, export_tangents=False)
    tr = {o.name: len(o.data.polygons) for o in objs}; print('GLB', fname, tr, flush=True)
def save_blend(n): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND, n + '.blend'), compress=True)

def gothic(w, h, n=9):
    """Garis lengkung runcing: (y, z) dari kaki kiri ke kanan."""
    sp = h * .5; l = [(-w / 2, 0), (-w / 2, sp)]; k = []
    for t in np.linspace(0, 1, n): a = t * math.pi / 2; k.append((-w / 2 * math.cos(a) ** 1.25, sp + (h - sp) * math.sin(a) ** .92))
    l = l[:1] + k; return np.array(l + [(-y, z) for y, z in l[-2::-1]])
def gothic_top(y, w, h):
    y = np.clip(np.abs(y) / (w / 2), 0, 1); a = np.arccos(y ** (1 / 1.25)); return h * .5 + h * .5 * np.sin(a) ** .92

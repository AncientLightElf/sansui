"""Rig + klip untuk karakter statis tanpa mengubah desain. python rig_character.py <sumber.glb> <keluar.glb> <rig.json>
Bobot dihitung pada proksi voxel (tertutup) lalu dipindahkan ke mesh asli."""
import bpy, sys, json, math
import numpy as np
from mathutils import Vector, Quaternion, Matrix
src, out, conf = sys.argv[1:4]; C = json.load(open(conf))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
me = next(o for o in bpy.data.objects if o.type == 'MESH'); bpy.context.view_layer.objects.active = me; me.select_set(True)
mw = me.matrix_world.copy(); me.parent = None; me.matrix_world = mw; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)
me.name = 'tubuh'
# titik glTF (x, y, z) -> Blender (x, -z, y)
J = {k: Vector((p[0], -p[2], p[1])) for k, p in C['joints'].items()}
arm = bpy.data.objects.new('rangka', bpy.data.armatures.new('rangka')); bpy.context.scene.collection.objects.link(arm)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
for name, a, b, par in C['bones']:
    e = arm.data.edit_bones.new(name); e.head, e.tail = J[a], J[b]; e.use_deform = True
    if par: e.parent = arm.data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')
V = np.array([v.co for v in me.data.vertices])
# komponen pedang: titik yang jauh dari lengan dan dekat garis bilah
def seg(P, a, b):
    a, b = np.array(a), np.array(b); t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1), t
rigid = np.zeros(len(V), bool)
for r in C.get('rigid', []): d, _ = seg(V, J[r['from']], J[r['to']]); rigid |= d < r['radius']
px = me.copy(); px.data = me.data.copy(); bpy.context.scene.collection.objects.link(px)
bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); bpy.context.view_layer.objects.active = px
m = px.modifiers.new('v', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = C.get('voxel', .007); bpy.ops.object.modifier_apply(modifier='v')
# solver heat gagal pada model kecil: hitung pada salinan 10x, hanya komponen terbesar
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
parts = sorted(bpy.context.selected_objects, key=lambda o: -len(o.data.vertices)); px = parts[0]; print('komponen', [len(o.data.vertices) for o in parts[:6]])
for o in parts[1:]: bpy.data.objects.remove(o)
big = arm.copy(); big.data = arm.data.copy(); bpy.context.scene.collection.objects.link(big); bpy.ops.object.select_all(action='DESELECT')
for o in (px, big): o.scale = (10, 10, 10); o.select_set(True)
bpy.context.view_layer.objects.active = big; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names = [b[0] for b in C['bones']]; W = np.zeros((len(px.data.vertices), len(names)))
gi = {g.index: names.index(g.name) for g in px.vertex_groups if g.name in names}
for v in px.data.vertices:
    for g in v.groups:
        if g.group in gi: W[v.index, gi[g.group]] = g.weight
print('proksi', len(W), 'tanpa bobot', int((W.sum(1) < 1e-4).sum()))
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
PV = np.array([v.co for v in px.data.vertices]) / 10; ok = W.sum(1) > 1e-4; tr = cKDTree(PV[ok]); d, i = tr.query(V, k=6); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1)[:, None]; T = (W[ok][i] * w[..., None]).sum(1)
ix = names.index
# rok mengikuti pinggul, sebagian kecil mengikuti paha supaya tidak tertembus
for s in C.get('skirt', []):
    lo, hi = s['y']; z = V[:, 2]; legs = np.zeros(len(V), bool); near = np.minimum(*[seg(V, J[f'hip{q}'], J[f'knee{q}'])[0] for q in 'LR']); hem = np.clip((hi - z) / (hi - lo), 0, 1)
    # pada pita setinggi rok, lengan terpisah dari badan: pilih lewat konektivitas mesh, bukan jarak
    E = np.array([e.vertices[:] for e in me.data.edges]); _, iv = np.unique(np.round(V, 5), axis=0, return_inverse=True); iv = iv.ravel(); band = (z > s['tail']) & (z < s['armTop']); e = iv[E[band[E].all(1)]]; n_ = iv.max() + 1
    lb = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n_, n_)), directed=False)[1][iv]; body = np.bincount(lb[band]).argmax(); hand = np.zeros(len(V), bool)
    for q in np.unique(lb[band]):
        m_ = band & (lb == q)
        if q != body and np.abs(V[m_, 1].mean() - .04) > .10 and V[m_, 2].max() > -.02: hand |= m_
    hand &= ~rigid
    for q, sg in (('L', 1), ('R', -1)):          # lengan bawah dan jari: bobot dari ruas terdekat saja
        h_ = hand & (sg * (V[:, 1] - .04) > 0); dw, t_ = seg(V, J[f'elbow{q}'], J[f'hand{q}']); L1 = (J[f'wrist{q}'] - J[f'elbow{q}']).length; Lt = (J[f'hand{q}'] - J[f'elbow{q}']).length; k_ = np.clip((t_ * Lt - L1) / .03 + .5, 0, 1)
        T[h_] = 0; T[h_, ix('lenganB' + q)] = 1 - k_[h_]; T[h_, ix('tangan' + q)] = k_[h_]
    sel = ~hand & (z < hi) & (z > s['tail']) & (near > s['leg']) & ~rigid & ((z > lo) | (V[:, 0] < s['back']))
    side = np.clip(.5 + V[:, 1] / .10, 0, 1); f = .42 * hem * np.clip((V[:, 0] + .10) / .12, .35, 1); T[sel] = 0; T[sel, ix('pinggul')] = 1 - f[sel]; T[sel, ix('pahaL')] = f[sel] * side[sel]; T[sel, ix('pahaR')] = f[sel] * (1 - side[sel]); print('rok', int(sel.sum()))
T[rigid] = 0; T[rigid, ix(C['rigid'][0]['bone'])] = 1; T[T < .02] = 0; T /= T.sum(1)[:, None]
bpy.data.objects.remove(px); bpy.data.objects.remove(big)
me.vertex_groups.clear()
for k, n in enumerate(names):
    g = me.vertex_groups.new(name=n)
    for vi in np.nonzero(T[:, k])[0]: g.add([int(vi)], float(T[vi, k]), 'REPLACE')
me.parent = arm; mod = me.modifiers.new('a', 'ARMATURE'); mod.object = arm

# ---- klip: rotasi terhadap sumbu dunia karakter (depan +X, kiri +Y, atas +Z)
bpy.context.scene.render.fps = 30; pb = arm.pose.bones; rest = {n: arm.data.bones[n].matrix_local.to_quaternion() for n in names}
for b in pb: b.rotation_mode = 'QUATERNION'
AX = {'p': Vector((0, 1, 0)), 'r': Vector((1, 0, 0)), 'y': Vector((0, 0, 1))}
def pose(f, R, up=0., fwd=0.):
    for n in names:
        q = Quaternion()
        for ax, deg in R.get(n, {}).items(): q = Quaternion(AX[ax], math.radians(deg)) @ q
        pb[n].rotation_quaternion = rest[n].inverted() @ q @ rest[n]; pb[n].keyframe_insert('rotation_quaternion', frame=f)
    b = pb['pinggul']; b.location = rest['pinggul'].inverted() @ Vector((fwd, 0, up)); b.keyframe_insert('location', frame=f)
FK = C['neutral']                                   # pose dasar tiap klip: meluruskan kontrapos asli
def mix(*D):
    o = {}
    for d in D:
        for b, a in d.items():
            for k, v in a.items(): o.setdefault(b, {}); o[b][k] = o[b].get(k, 0) + v
    return o
def stride(t, hip, knee, arm_, lean, twist, elbow, phase_lift):
    s = 2 * math.pi * t; R = {}
    for q, o in (('L', 0), ('R', math.pi)):
        a = s + o; R['paha' + q] = {'p': -hip * math.sin(a) - lean * .4}; kb = knee * max(0, math.cos(a - phase_lift)) ** 1.4 + 6; R['betis' + q] = {'p': kb}
        R['kaki' + q] = {'p': -kb * .32 + hip * .35 * math.sin(a)}; R['lenganA' + q] = {'p': arm_ * math.sin(a)}; R['lenganB' + q] = {'p': -elbow - arm_ * .25 * (1 - math.sin(a))}
    c = math.sin(s); R['pinggul'] = {'y': -twist * c, 'p': lean * .35, 'r': 1.6 * math.cos(s)}; R['perut'] = {'p': lean * .3, 'y': twist * .8 * c, 'r': -1.6 * math.cos(s)}; R['dada'] = {'p': lean * .35, 'y': twist * .9 * c}; R['leher'] = {'p': -lean * .3}; R['kepala'] = {'p': -lean * .45, 'y': -twist * .5 * c}; return R
def clip(name, frames, fn):
    a = bpy.data.actions.new(name); arm.animation_data_create(); arm.animation_data.action = a
    for f in range(frames + 1): pose(f, *fn(f / frames))
    t = arm.animation_data.nla_tracks.new(); t.name = name; t.strips.new(name, 0, a); arm.animation_data.action = None
H = C['H']
def idle(t):
    b = math.sin(2 * math.pi * t); return {'dada': {'p': -1.1 * b}, 'perut': {'p': .5 * b}, 'kepala': {'p': .8 * b, 'y': 2.2 * math.sin(2 * math.pi * t + 1)}, 'lenganAL': {'r': .9 * b}, 'lenganAR': {'r': -.9 * b}, 'lenganBL': {'p': -1.5 * b}}, .0016 * b * H, 0
walk = lambda t: (mix(FK, stride(t, 28, 48, 17, 3, 5, 10, .25)), H * (-.010 + .009 * math.cos(4 * math.pi * t + math.pi)), 0)
run = lambda t: (mix(FK, stride(t, 43, 92, 34, 14, 9, 52, .55)), H * (-.012 + .020 * math.cos(4 * math.pi * t + .5)), 0)
def jump(t):
    k = min(1, t / .35); k = k * k * (3 - 2 * k); return mix(FK, {'pahaL': {'p': -46 * k}, 'betisL': {'p': 66 * k}, 'kakiL': {'p': 18 * k}, 'pahaR': {'p': 8 * k}, 'betisR': {'p': 34 * k}, 'kakiR': {'p': 26 * k}, 'dada': {'p': 7 * k}, 'lenganAL': {'p': -22 * k, 'r': 20 * k}, 'lenganAR': {'p': 16 * k, 'r': -14 * k}, 'lenganBL': {'p': -26 * k}, 'lenganBR': {'p': -14 * k}, 'kepala': {'p': -5 * k}}), 0, 0
clip('idle', 90, idle); clip('walk', 32, walk); clip('run', 20, run); clip('jump', 18, jump)
for n in names: pb[n].rotation_quaternion = (1, 0, 0, 0); pb[n].location = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_image_format='AUTO')
if len(sys.argv) > 4:                              # lembar periksa
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 6; s.render.resolution_x, s.render.resolution_y = 260, 420; w_ = bpy.data.worlds.new('w'); s.world = w_; w_.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = 1.6
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * 1.15
    for tr_ in arm.animation_data.nla_tracks: tr_.mute = True
    for name, fr, ang in [('idle', 0, 20), ('walk', 0, 90), ('walk', 8, 90), ('walk', 16, 90), ('walk', 24, 20), ('run', 0, 90), ('run', 5, 90), ('run', 10, 90), ('run', 15, 20), ('run', 5, 180), ('jump', 18, 90), ('jump', 18, 20)]:
        arm.animation_data.action = bpy.data.actions[name]; arm.animation_data.action_slot = arm.animation_data.action.slots[0]; s.frame_set(fr); a = math.radians(-ang); cam.location = Vector((math.cos(a), math.sin(a), 0)) * 4 * H; cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{sys.argv[4]}_{name}{fr}_{ang}.png'; bpy.ops.render.render(write_still=True)

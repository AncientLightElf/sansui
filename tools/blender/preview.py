"""Render pemeriksaan: python preview.py out.png nama[:lod] ... (dari art/raw)."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from mathutils import Vector
reset(); out = sys.argv[1]; x = 0; size = float(os.environ.get('GAP', 0)); tops = 0
for spec in sys.argv[2:]:
    n, _, lod = spec.partition(':'); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{n}.glb'); new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    for o in list(new):
        if not o.name.endswith('_LOD' + (lod or '0')): bpy.data.objects.remove(o); new.remove(o)
    for o in new:
        bb = np.array([o.matrix_world @ Vector(c) for c in o.bound_box]); w = bb[:, 1].max() - bb[:, 1].min(); o.location.y += x - bb[:, 1].min(); o.location.x -= (bb[:, 0].min() + bb[:, 0].max()) / 2; z0 = bb[:, 2].min(); o.location.z -= z0; bb[:, 2] -= z0; x += w * 1.08 + .3; tops = max(tops, bb[:, 2].max())
        ca = o.data.color_attributes; 
        if len(ca): ca[0].name = 'Col'
        for i, m in enumerate(o.data.materials): base = m.name.split('.')[0]; m.name = 'old' + m.name; o.data.materials[i] = material(base)
sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = 1400, 800; sc.cycles.samples = int(os.environ.get('SPP', 20)); sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'
sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.45, .55, .7, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .9
s = bpy.data.objects.new('S', bpy.data.lights.new('S', 'SUN')); s.data.energy = 4; s.data.angle = .02; s.rotation_euler = (.75, .35, 1.1); sc.collection.objects.link(s)
c = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 40; span = max(x, tops * 1.75); az = float(os.environ.get('AZ', 25)); el = float(os.environ.get('EL', 12)); d = span * float(os.environ.get('D', 1.25)); a, e = math.radians(az), math.radians(el)
t = Vector((0, x / 2, tops * float(os.environ.get('TZ', .45)))); c.location = t + Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e))) * d; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.clip_end = 9000; sc.render.filepath = out; bpy.ops.render.render(write_still=True)

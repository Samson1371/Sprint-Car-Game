"""Winged sprint car, one object per part in docs/CAR-CONTRACT.md.

blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_car.py -- [--low] [--out file.glb]

Coordinates are game coordinates (see mesh_kit.py). The design is our own, built from how these cars go together,
not from any one car. The car itself is in the car folder, one module per area. This file checks it, bakes the shade
in its corners, works out where the clay lands and saves it.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector as V  # noqa: E402

import loose_ends  # noqa: E402
import mesh_kit as mk  # noqa: E402
from car.base import LOW, OUT, argv, kit  # noqa: E402
# Importing a module builds its parts. The order here is the order of the parts in the file.
from car import chassis, engine, cockpit, tail, body, wings, bars, wheels, driver  # noqa: E402, F401
from car.mud import mud_bias  # noqa: E402

parts = list(kit.parts.values())
loose = loose_ends.report(parts, '--check' in argv)
if '--check' in argv:
    sys.exit(0)
if loose:
    sys.exit('A bar ends in open air. Nothing was exported.')
print('AO...')
ao = mk.bake_ao(parts, rays=28 if LOW else 40)

scene = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
root = bpy.data.objects.new('car', None)
scene.collection.objects.link(root)
mat = bpy.data.materials.new('car')
mat.use_nodes = True
objs, tris = {}, 0
for p in parts:
    a, nrm = ao[p.name]
    if p.name in ('driver', 'steering_wheel') or p.name.startswith('axle_front'):
        a = [1 - .45 * (1 - o) for o in a]       # tucked away, but the owner wants to see them
    if p.name == 'wing_top':                     # the sheet is thinner than the shadow test can tell apart
        a = [max(o, .62) for o in a]
    if p.name == 'frame':                        # the front shocks, up behind the nose wing
        a = [1 - .35 * (1 - o) if v.z > .90 and v.y > .36 and abs(v.x) > .15 else o for v, o in zip(p.verts, a)]
    cols = [(mud_bias(v, n.normalized() if n.length > 1e-9 else n, m[2], p.name), o, m[0], m[1]) for v, n, m, o in zip(p.verts, nrm, p.mat, a)]
    if p.name.startswith('tire'):
        par = (objs['wheel' + p.name[4:]], kit.parts['wheel' + p.name[4:]].pivot)
    else:
        par = (root, V((0, 0, 0)))
    objs[p.name] = mk.make_object(p, cols, nrm, mat, par, 0.2)
    tris += p.tri_count()
    print(f'{p.name:16s} tris {p.tri_count():6d}  pivot {tuple(round(c, 3) for c in p.pivot)}')
bpy.context.view_layer.update()

lo, hi = V((9, 9, 9)), V((-9, -9, -9))
for p in parts:
    a = V([min(v[i] for v in p.verts) for i in range(3)])
    b = V([max(v[i] for v in p.verts) for i in range(3)])
    if p.name.startswith(('tire', 'wing', 'wheel')):
        print(f'  {p.name:12s} x {a.x:.3f}..{b.x:.3f}  y {a.y:.3f}..{b.y:.3f}  z {a.z:.3f}..{b.z:.3f}')
    lo, hi = V(map(min, lo, a)), V(map(max, hi, b))
print('TOTAL tris', tris, 'bounds', tuple(round(c, 3) for c in lo), tuple(round(c, 3) for c in hi))

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
gltf_props = bpy.ops.export_scene.gltf.get_rna_type().properties
color_kwargs = (
    dict(export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False)
    if 'export_vertex_color' in gltf_props else dict(export_colors=True)
)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_yup=True, export_apply=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT',
                          export_animations=False, **color_kwargs)
if '--blend' in argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT).replace('.glb', '.blend'))

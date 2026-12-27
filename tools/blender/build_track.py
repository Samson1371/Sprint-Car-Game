"""The dirt oval at night: ground, wall, fence, stands, poles and pits, with the pole lights baked in by Cycles.

blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_track.py -- [--quick] [--samples n] [--count] [--tires]

Coordinates are game coordinates (see mesh_kit.py). +X runs down the front straight, +Z is toward the grandstand.
Cars run counterclockwise seen from above. t is the distance out from the inside edge of the track.
The track itself is in the track folder, one module per area. This file turns it into meshes and bakes the light.
"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector as V  # noqa: E402

import mesh_kit as mk  # noqa: E402
# Importing a module builds its share of the track. The order matters: the crowd and the pits draw from one run of random numbers.
from track import ground, parts, fence, stands, lights, infield, pits, mark  # noqa: E402, F401
from track.base import LAP, OUT, QUICK, SAMPLES, TIRES, argv, kit  # noqa: E402
from track.ground import M_CLAY, M_PROP, apron, clay, principled, scene, soil  # noqa: E402
from track.lights import POLES  # noqa: E402
from track.mark import p  # noqa: E402
from track.parts import crowd, crowd_more, glow, markers, mesh_part, props  # noqa: E402
from track.stands import near_camera, spots  # noqa: E402

objs = {}
for part in (props, crowd, crowd_more, glow, mesh_part) + ((markers,) if TIRES else ()):
    o = mk.make_object(part, [(0, 0, 0, 1)] * len(part.verts), None, M_PROP)
    me = o.data
    me.uv_layers.remove(me.uv_layers['Detail'])
    me.color_attributes.remove(me.color_attributes['Color'])
    col = me.color_attributes.new('Light', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = col
    if part in (crowd, crowd_more):
        me.set_sharp_from_angle(angle=math.radians(85))   # soft shoulders and heads
    objs[part.name] = o
    print(f'{part.name:8s} tris {part.tri_count()}')
print('fine people', sum(near_camera(V((x, y, z))) for x, y, z, _ in spots))
print('people', len(spots), 'poles', len(POLES), 'lap', round(LAP, 1), 'm')
print('clay tris', len(clay.data.polygons) * 2, 'car at', tuple(round(c, 2) for c in p))
if '--count' in argv:
    sys.exit(0)
objs['fence'].visible_shadow = False
objs['glow'].hide_render = True

scene.render.engine = 'CYCLES'
cy = scene.cycles
cy.device = 'CPU'
cy.samples = SAMPLES
cy.use_adaptive_sampling = False
cy.max_bounces = 2
cy.diffuse_bounces = 2
cy.sample_clamp_indirect = 4
scene.world = bpy.data.worlds.new('night')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.35, .45, .75, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .012
bk = scene.render.bake
bk.use_pass_direct, bk.use_pass_indirect, bk.use_pass_color = True, True, False

t0 = time.time()


def select(*os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:
        o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]


SCALE = 6.0                                # irradiance that maps to 1.0
bk.target = 'VERTEX_COLORS'
for name in ('marker_tires',) if TIRES else ('props', 'crowd', 'crowd_more', 'fence'):
    select(objs[name])
    if name == 'fence':
        objs[name].data.materials[0] = principled('fence', (.4, .4, .4))
    # The stands get the glow of a whole lit track and a press box, more than two bounces can carry.
    sky = scene.world.node_tree.nodes['Background'].inputs
    sky[0].default_value = (.80, .66, .48, 1) if name.startswith('crowd') else (.35, .45, .75, 1)
    sky[1].default_value = .060 if name.startswith('crowd') else .012
    bpy.ops.object.bake(type='DIFFUSE')
    me = objs[name].data
    a = np.empty(len(me.loops) * 4, np.float32)
    me.color_attributes['Light'].data.foreach_get('color', a)
    a = a.reshape(-1, 4)
    lum = a[:, :3].max(1)
    print(name, 'light mean', lum.mean().round(3), 'p99', np.percentile(lum, 99).round(3), 'max', lum.max().round(3), round(time.time() - t0), 's')
    if getattr(kit.parts[name], 'tints', None):
        tint = np.ones((len(me.vertices), 3), np.float32)
        tint[list(kit.parts[name].tints)] = list(kit.parts[name].tints.values())
        corner = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', corner)
        a[:, :3] *= tint[corner]
    a[:, :3] = np.sqrt(np.clip(a[:, :3] / SCALE, 0, 1))
    a[:, 3] = 1
    if hasattr(kit.parts[name], 'beats'):
        corner = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', corner)
        a[:, 3] = np.array(kit.parts[name].beats, np.float32)[corner]
    me.color_attributes['Light'].data.foreach_set('color', a.ravel())
if TIRES:
    select(objs['marker_tires'])
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(OUT, 'tires-raw.glb')), export_format='GLB', export_yup=True, use_selection=True,
                              export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
    print('done', round(time.time() - t0), 's')
    sys.exit(0)
me = objs['glow'].data
me.color_attributes['Light'].data.foreach_set('color', [1.0] * (len(me.loops) * 4))

W, H = (1024, 820) if QUICK else (2560, 2048)
img = bpy.data.images.new('light', W, H, float_buffer=True, alpha=False)
img.colorspace_settings.name = 'Non-Color'
for mat in (M_CLAY,):
    nt = mat.node_tree
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = img
    uvn = nt.nodes.new('ShaderNodeUVMap')
    uvn.uv_map = 'Light'
    nt.links.new(uvn.outputs[0], n.inputs[0])
    nt.nodes.active = n
for o in (clay, soil, apron):
    o.data.uv_layers.active = o.data.uv_layers['Light']
bk.target = 'IMAGE_TEXTURES'
bk.margin = 3
bk.use_clear = False
objs['fence'].visible_shadow = False
for o in (clay, soil, apron):
    select(o)
    bpy.ops.object.bake(type='DIFFUSE', margin=3, use_clear=False)
    print(o.name, 'baked', round(time.time() - t0), 's')
px = np.empty(W * H * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)[:, :, :3]
lum = px.max(2)
print('ground light mean', lum.mean().round(3), 'p99', np.percentile(lum, 99).round(3), 'max', lum.max().round(3))
enc = (np.sqrt(np.clip(px / SCALE, 0, 1)) * 255 + .5).astype(np.uint8)[::-1]
os.makedirs(OUT, exist_ok=True)
enc.tofile(os.path.join(OUT, 'light.raw'))
json.dump({'w': W, 'h': H}, open(os.path.join(OUT, 'light.json'), 'w'))
for o in (clay, soil, apron):
    o.data.uv_layers.active = o.data.uv_layers['UVMap']

for o in list(scene.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o, do_unlink=True)
objs['glow'].hide_render = False
bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(OUT, 'track-raw.glb')), export_format='GLB', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
print('done', round(time.time() - t0), 's')

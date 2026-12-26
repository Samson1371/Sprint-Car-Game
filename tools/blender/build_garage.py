"""The race shop: a one-car tin building with a bench, tools, tires and tube lights, with the light baked in by Cycles.

blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_garage.py -- [--samples n]

Game coordinates (see mesh_kit.py). The car stands on the origin with its nose toward +Z.
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector as V  # noqa: E402
import mesh_kit as mk  # noqa: E402
from mesh_kit import lerp  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAMPLES = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 64
OUT = os.path.join(HERE, '..', '..', 'scratch', 'art')
rnd = random.Random(9)

atlas = json.load(open(os.path.join(HERE, 'world-atlas.json')))
sw = atlas['swatches']
swatch = {}
for i, name in enumerate(sw['list']):
    cx, cy = sw['origin'][0] + (i % sw['cols'] + .5) * sw['cell'], sw['origin'][1] + (i // sw['cols'] + .5) * sw['cell']
    swatch[name] = {'uv': (cx / mk.ATLAS, 1 - cy / mk.ATLAS), 'r': 1, 'm': 0}
kit = mk.Kit(False, swatch, atlas['rects'])
kit.lathe_segs = 20
ry = (lambda a: Matrix.Rotation(a, 3, 'Y'))
rx = (lambda a: Matrix.Rotation(a, 3, 'X'))
rz = (lambda a: Matrix.Rotation(a, 3, 'Z'))

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.context.scene
X, Z, TALL = 5.4, 5.8, 4.3                 # half width, half length, eaves
shop = kit.part('shop', (0, 0, 0))
floor = kit.part('floor', (0, 0, 0))
glow = kit.part('glow', (0, 0, 0))


def quad(part, pts, uvs):
    part._f([part._v(p, (1, 0, 1)) for p in pts], uvs, True)


def wall(part, o, du, dv, w, h, rect, tile_w, tile_h, step=.45):
    """A flat face cut fine enough to hold baked light. o is the lower left corner as you look at it."""
    nu, nv = max(1, round(w / step)), max(1, round(h / step))
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = i * w / nu, (i + 1) * w / nu, j * h / nv, (j + 1) * h / nv
            # whole tiles only, so no face straddles the edge of its picture
            fu, fv = math.floor((a + b) / 2 / tile_w), math.floor((c + d) / 2 / tile_h)
            uv = [kit.rect_uv(rect, x / tile_w - fu, 1 - (y / tile_h - fv)) for x, y in ((a, c), (b, c), (b, d), (a, d))]
            quad(part, [o + du * x + dv * y for x, y in ((a, c), (b, c), (b, d), (a, d))], uv)


UP = V((0, 1, 0))
wall(floor, V((-X, 0, Z)), V((1, 0, 0)), V((0, 0, -1)), 2 * X, 2 * Z, 'concrete', 2.7, 2.9, .30)
# walls: plywood to chest height, tin above
for o, du, w in ((V((-X, 0, -Z)), V((1, 0, 0)), 2 * X), (V((X, 0, Z)), V((-1, 0, 0)), 2 * X), (V((-X, 0, Z)), V((0, 0, -1)), 2 * Z), (V((X, 0, -Z)), V((0, 0, 1)), 2 * Z)):
    n = du.cross(UP)
    wall(shop, o, du, UP, w, 1.35, 'plank', 1.35, 1.35)
    wall(shop, o + UP * 1.35, du, UP, w, TALL - 1.35, 'corrugated', 1.8, 1.475)
    shop.box(o + du * (w / 2) + UP * 1.37 + n * .03, (abs(du.x) * w + .06, .07, abs(du.z) * w + .06), 'cream')
    for k in range(int(w // 1.8) + 1):
        if o.z < 0 and du.x > 0 and abs(o.x + k * 1.8 + (w % 1.8) / 2) < 2:
            continue                       # the roll-up door is here
        shop.box(o + du * (k * 1.8 + (w % 1.8) / 2) + UP * (TALL + 1.40) * .5 + n * .05, (.09, TALL - 1.40, .09), 'pole')
# roof: rafters under dark tin
wall(shop, V((-X, TALL, -Z)), V((1, 0, 0)), V((0, 0, 1)), 2 * X, 2 * Z, 'roofing', 2.7, 2.9, .9)
for k in range(7):
    z = lerp(-Z + .4, Z - .4, k / 6)
    shop.box((0, TALL - .12, z), (2 * X, .24, .07), 'pole')

# tube lights on chains, two tubes each
LAMPS = [(x, z) for x in (-2.15, 2.15) for z in (-3.0, 0.2, 3.4)]
for x, z in LAMPS:
    shop.box((x, 3.62, z), (.30, .07, 2.5), 'white', bevel=.02)
    for dz in (-1.0, 1.0):
        shop.tube([(x, 3.65, z + dz), (x, TALL, z + dz)], .006, 'black', sides=4, segs=0)
    for dx in (-.075, .075):
        glow.tube([(x + dx, 3.565, z - 1.2), (x + dx, 3.565, z + 1.2)], .019, 'lamp', sides=8, segs=0)

# --- wall behind the car (-X): bench, pegboard, chest, sign
bx = -X + .42
shop.box((bx, .90, -1.4), (.80, .07, 3.8), 'cream', bevel=.008)
for z in (-3.2, -1.4, .4):
    for dx in (-.32, .32):
        shop.box((bx + dx, .43, z), (.09, .87, .09), 'pole')
shop.box((bx, .28, -1.4), (.70, .04, 3.6), 'pole')
for i in range(3):
    wall(shop, V((-X + .06, 1.62, .45 - i * 1.25)), V((0, 0, -1)), UP, 1.2, 1.0, 'tools', 1.2, 1.0, .4)
# vise, coffee cans, a carburettor-sized lump of parts, rags, a radio
shop.box((bx + .22, 1.00, .15), (.12, .12, .24), 'blue', bevel=.02)
shop.box((bx + .36, 1.05, .15), (.06, .09, .18), 'steel', bevel=.01)
shop.tube([(bx + .30, .99, .15), (bx + .52, .99, .15)], .014, 'chrome', segs=0)
for z, c, r, h in ((-.35, 'red', .055, .15), (-.52, 'blue', .05, .13), (-.70, 'galv', .06, .17), (-2.9, 'yellow', .07, .20), (-3.08, 'grey', .05, .24)):
    shop.lathe([(0, 0), (r, 0), (r, h), (r * .92, h), (r * .92, h * .9), (0, h * .9)], (bx - .12, .935, z), (0, 1, 0), c, segs=14)
shop.box((bx - .08, 1.05, -1.25), (.20, .24, .40), 'black', bevel=.02)
shop.lathe([(.07, 0), (.075, .01), (0, .012)], (bx + .02, 1.05, -1.36), (1, 0, 0), 'grey', segs=14)
shop.lathe([(.07, 0), (.075, .01), (0, .012)], (bx + .02, 1.05, -1.14), (1, 0, 0), 'grey', segs=14)
shop.box((bx + .05, .96, -1.95), (.36, .035, .30), 'maroon', ry(.4))
shop.box((bx + .02, .975, -2.30), (.26, .05, .34), 'orange', ry(-.2))
for i, (w, c) in enumerate(((.42, 'grey'), (.38, 'cream'), (.44, 'steel'))):
    shop.box((bx, .30 + .17, -2.9 + i * 1.1), (.5, .32, w), c, bevel=.01)
# rolling tool chest
for i, (y, h) in enumerate(((.20, .26), (.48, .22), (.71, .18), (.90, .14), (1.05, .12), (1.18, .10))):
    shop.box((-X + .42, y + h / 2 - .02, 1.75), (.62, h - .015, 1.05), 'red', bevel=.012)
    shop.box((-X + .745, y + h - .055, 1.75), (.03, .025, .86), 'chrome')
shop.box((-X + .42, .13, 1.75), (.60, .06, 1.0), 'black')
shop.box((-X + .42, 1.29, 1.75), (.64, .03, 1.08), 'black')
for dz in (-.42, .42):
    shop.lathe([(0, -.03), (.065, -.03), (.065, .03), (0, .03)], (-X + .66, .065, 1.75 + dz), (0, 0, 1), 'rubber', segs=12)
# long painted sign above the bench
wall(shop, V((-X + .07, 2.85, 2.6)), V((0, 0, -1)), UP, 5.2, .65, 'name', 5.2, .65, .5)


def tire(c, r, w, ax=(0, 1, 0)):
    shop.lathe([(r * .50, -w * .42), (r * .60, -w * .48), (r * .90, -w * .50), (r, -w * .36), (r, w * .36), (r * .90, w * .50), (r * .60, w * .48), (r * .50, w * .42)][::1],
               c, ax, 'rubber', segs=26)
    shop.lathe([(r * .50, w * .40), (r * .47, w * .2), (r * .46, -w * .1), (0, -w * .12)], c, ax, 'galv', segs=26)


# --- back wall (-Z): roll-up door, tires racked beside it
wall(shop, V((-1.75, 0, -Z + .07)), V((1, 0, 0)), UP, 3.5, 3.0, 'siding', 1.75, .75, .5)
for x in (-1.85, 1.85):
    shop.box((x, 1.55, -Z + .09), (.12, 3.1, .14), 'yellow')
shop.box((0, 3.18, -Z + .20), (3.9, .40, .40), 'galv', bevel=.03)
for i in range(3):
    tire((-4.35, .20 + i * .40, -4.75), .42, .39)
    tire((-3.35, .19 + i * .37, -4.95), .38, .37)
for i in range(4):
    tire((3.05, .11 + i * .205, -5.0), .344, .20)
tire((4.05, .42, -5.35), .42, .39, V((0, .10, 1)).normalized())
wall(shop, V((2.3, 1.75, -Z + .08)), V((1, 0, 0)), UP, 2.2, 1.1, 'board0', 2.2, 1.1, .55)
wall(shop, V((-4.5, 2.0, -Z + .08)), V((1, 0, 0)), UP, 2.0, .5, 'ad4', 2.0, .5, .5)

# --- left wall (+X): shelves, fuel jugs, compressor, a spare wing leaned up
for y in (.45, 1.05, 1.65, 2.25):
    shop.box((X - .30, y, -2.6), (.52, .035, 2.6), 'galv')
for z in (-3.88, -2.6, -1.32):
    for dx in (-.24, .24):
        shop.box((X - .30 + dx, 1.2, z), (.035, 2.4, .035), 'galv')
r9 = random.Random(3)
for y in (.47, 1.07, 1.67):
    z = -3.75
    while z < -1.65:
        w, h, dd = r9.uniform(.16, .42), r9.uniform(.14, .42), r9.uniform(.25, .42)
        shop.box((X - .30, y + h / 2, z + w / 2), (dd, h, w - .03), r9.choice(['red', 'cream', 'grey', 'blue', 'black', 'galv', 'straw', 'yellow', 'white', 'green']), bevel=.008)
        z += w + r9.uniform(0, .10)
for i, c in enumerate(('white', 'blue', 'red')):
    p = V((X - .42, 0, -.55 + i * .42))
    shop.box(p + V((0, .27, 0)), (.26, .54, .26), c, bevel=.05)
    shop.lathe([(.035, 0), (.035, .07), (.02, .08), (0, .08)], p + V((.05, .54, .05)), (0, 1, 0), 'black', segs=10)
shop.tube([(X - .55, .42, 2.0), (X - .55, .42, 3.3)], .24, 'red', sides=18, segs=0)
shop.box((X - .55, .82, 2.35), (.30, .30, .42), 'black', bevel=.03)
shop.lathe([(.0, -.04), (.19, -.04), (.20, 0), (.19, .04), (0, .04)], (X - .80, .84, 2.95), (1, 0, 0), 'grey', segs=18)
for z in (2.15, 3.15):
    shop.box((X - .55, .10, z), (.40, .20, .06), 'black')
wall(shop, V((X - .07, 1.9, .2)), V((0, 0, 1)), UP, 2.4, .60, 'ad9', 2.4, .60, .6)
wall(shop, V((X - .07, 2.75, -3.6)), V((0, 0, 1)), UP, 2.4, .60, 'ad2', 2.4, .60, .6)
# air hose on a hook
for k in range(5):
    ring = [V((X - .12 - k * .012, 1.55 + math.cos(a) * (.24 + k * .006), 4.3 + math.sin(a) * (.24 + k * .006))) for a in [2 * math.pi * i / 22 for i in range(22)]]
    shop.tube(ring, .011, 'orange', closed=True, sides=5)

# --- front wall (+Z), behind the camera most of the time
wall(shop, V((1.6, 1.2, Z - .07)), V((-1, 0, 0)), UP, 3.2, 1.6, 'board2', 3.2, 1.6, .53)
wall(shop, V((4.7, 0, Z - .08)), V((-1, 0, 0)), UP, 1.0, 2.1, 'plank', 1.0, 1.05, .5)

# --- on the floor: jack stands and a low jack, clear of where the camera travels
for x, z in ((-3.9, 3.9), (-4.25, 4.35), (-3.6, 4.5)):
    shop.lathe([(.16, 0), (.05, .30), (.035, .42), (.06, .44), (0, .44)], (x, 0, z), (0, 1, 0), 'yellow', segs=4)
shop.box((3.9, .10, 4.8), (.30, .12, .75), 'orange', bevel=.03)
shop.tube([(3.9, .16, 4.5), (3.75, .95, 4.05)], .018, 'orange', segs=0)
for dx in (-.16, .16):
    for dz in (-.3, .3):
        shop.lathe([(0, -.025), (.06, -.025), (.06, .025), (0, .025)], (3.9 + dx, .06, 4.8 + dz), (1, 0, 0), 'black', segs=12)

mat = bpy.data.materials.new('shop')
mat.use_nodes = True
b = mat.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.38, .35, .31, 1), 1
objs = {}
for part in (shop, floor, glow):
    o = mk.make_object(part, [(0, 0, 0, 1)] * len(part.verts), None, mat)
    me = o.data
    me.uv_layers.remove(me.uv_layers['Detail'])
    me.color_attributes.remove(me.color_attributes['Color'])
    me.color_attributes.active_color = me.color_attributes.new('Light', 'FLOAT_COLOR', 'CORNER')
    objs[part.name] = o
    print(f'{part.name:8s} tris {part.tri_count()}')
objs['glow'].hide_render = True
for x, z in LAMPS:
    ld = bpy.data.lights.new('tube', 'AREA')
    ld.shape, ld.size, ld.size_y, ld.energy, ld.color = 'RECTANGLE', .25, 2.4, 92, (1.0, .93, .80)
    lo = bpy.data.objects.new('tube', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(V((x, 3.53, z)))
scene.render.engine = 'CYCLES'
cy = scene.cycles
cy.device, cy.samples, cy.use_adaptive_sampling, cy.max_bounces, cy.diffuse_bounces, cy.sample_clamp_indirect = 'CPU', SAMPLES, False, 4, 4, 4
scene.world = bpy.data.worlds.new('dark')
bk = scene.render.bake
bk.use_pass_direct, bk.use_pass_indirect, bk.use_pass_color, bk.target = True, True, False, 'VERTEX_COLORS'
SCALE = 6.0
for name in ('shop', 'floor'):
    bpy.ops.object.select_all(action='DESELECT')
    objs[name].select_set(True)
    bpy.context.view_layer.objects.active = objs[name]
    bpy.ops.object.bake(type='DIFFUSE')
    me = objs[name].data
    a = np.empty(len(me.loops) * 4, np.float32)
    me.color_attributes['Light'].data.foreach_get('color', a)
    a = a.reshape(-1, 4)
    print(name, 'light mean', a[:, :3].max(1).mean().round(3), 'p99', np.percentile(a[:, :3].max(1), 99).round(3))
    a[:, :3] = np.sqrt(np.clip(a[:, :3] / SCALE, 0, 1))
    a[:, 3] = 1
    me.color_attributes['Light'].data.foreach_set('color', a.ravel())
me = objs['glow'].data
me.color_attributes['Light'].data.foreach_set('color', [1.0] * (len(me.loops) * 4))
for o in list(scene.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o, do_unlink=True)
objs['glow'].hide_render = False
bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(OUT, 'garage-raw.glb')), export_format='GLB', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)

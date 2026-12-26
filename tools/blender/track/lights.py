"""The light poles, with the lamps the game and the bake both read."""
import math

import bpy
import mesh_kit as mk
from mathutils import Matrix, Vector as V

from track.base import HALF, R_IN
from track.ground import scene
from track.parts import glow, props

# --- light poles. Each carries two rows of lamps on a crossarm.
POLES = []
for x in (-38, -8, 20, 44):
    POLES.append((V((x, 0, 65.5)), 23.0, V((x * .96 + 3, 1.0, R_IN + 6.0)), 1.55))
for ang in (52, 95, 138):
    a = math.radians(ang)
    n = V((math.sin(a), 0, math.cos(a)))
    POLES.append((V((HALF, 0, 0)) + n * (R_IN + 23.0), 15.5, V((HALF, 1.6, 0)) + n * (R_IN + 6.5), 1.0))
for x in (30, 0, -30):
    POLES.append((V((x, 0, -R_IN - 23.0)), 15.5, V((x, .8, -R_IN - 6.0)), 1.0))
for ang in (222, 265, 308):
    a = math.radians(ang)
    n = V((math.sin(a), 0, math.cos(a)))
    POLES.append((V((-HALF, 0, 0)) + n * (R_IN + 23.0), 15.5, V((-HALF, 1.6, 0)) + n * (R_IN + 6.5), 1.0))
for i, (p, h, aim, power) in enumerate(POLES):
    head = p + V((0, h, 0))
    props.tube([p, head + V((0, .5, 0))], .19, 'pole', sides=7, segs=0, r_end=.12)
    d = (aim - head).normalized()
    side = d.cross(V((0, 1, 0))).normalized()
    up = side.cross(d).normalized()
    R = Matrix((side, up, d)).transposed()
    for row in (0, 1):
        c = head + V((0, -.2 - row * .95, 0))
        props.box(c, (3.9, .13, .13), 'steel', R)
        for q in range(4):
            lp = c + side * ((q - 1.5) * .98) + d * .25 + up * .1
            props.lathe([(.10, -.18), (.30, .10), (.31, .14)], lp, d, 'black', segs=8)
            glow.lathe([(.29, .12), (0, .13)], lp, d, 'lamp', segs=10)
    e = bpy.data.objects.new(f'pole_{i}', None)
    scene.collection.objects.link(e)
    e.location = mk.to_blender(head + V((0, -.6, 0)))
    t = bpy.data.objects.new(f'aim_{i}', None)
    scene.collection.objects.link(t)
    t.location = mk.to_blender(aim)
    ld = bpy.data.lights.new(f'L{i}', 'SPOT')
    ld.energy = 62000 * power * (h / 15.5) ** 2 / 1.25
    ld.color = (1.0, .86, .68)
    ld.spot_size = math.radians(94 if h < 20 else 74)
    ld.spot_blend = .85
    ld.shadow_soft_size = .9
    lo = bpy.data.objects.new(f'L{i}', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(head + d * .9 + V((0, -.6, 0)))
    lo.rotation_euler = V(mk.to_blender(d)).to_track_quat('-Z', 'Y').to_euler()

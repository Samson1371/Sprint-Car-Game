"""Haulers, billboards, scoreboard, food stand and the people round them."""
import math

import bpy
import mesh_kit as mk
from mathutils import Vector as V
from mesh_kit import lerp
from people import person

from track.base import R_IN, WIDTH, kit, rnd, rx, ry
from track.ground import scene
from track.parts import crowd, glow, panel, props, quad
from track.stands import PX0, PX1, PY, PZ
from track.pickup import truck

# --- pits behind the back straight: haulers with their awnings lit
WARM = []
for i, x in enumerate((-46, -29, -11, 7, 25, 43)):
    z = -R_IN - WIDTH - 19 - (i % 2) * 2.0
    L = 12.0
    c = V((x, 2.35, z))
    props.box(c, (L, 2.9, 2.6), ('red', 'blue', 'white')[i % 3])
    panel(props, V((x - L / 2, 0, z + 1.32)), V((x + L / 2, 0, z + 1.32)), .9, 3.8, f'hauler{i % 3}', cols=5)
    for q in (-2.0, -1.0):
        props.lathe([(0, -.12), (.42, -.12), (.42, .12), (0, .12)], (x + q, .45, z + 1.15), (0, 0, 1), 'rubber', segs=12)
    # awning on two poles
    quad(props, [V((x - 5, 2.7, z + 4.6)), V((x + 4, 2.7, z + 4.6)), V((x + 4, 3.4, z + 1.35)), V((x - 5, 3.4, z + 1.35))],
         [kit.rect_uv('stripes', u, v) for u, v in ((0, 1), (1, 1), (1, 0), (0, 0))])
    for q in (-5, 4):
        props.tube([(x + q, 0, z + 4.6), (x + q, 2.7, z + 4.6)], .03, 'galv', sides=4, segs=0)
    glow.box((x - .5, 3.0, z + 1.6), (2.4, .07, .12), 'warm')
    WARM.append(V((x - .5, 2.8, z + 2.2)))
    props.box((x + 2.5, .5, z + 2.2), (1.2, 1.0, .6), 'red', bevel=.03)
    # The team's own trailer and bay take the first of these spots.
    if i % 2 == 0 and i:
        truck(V((x + 9.5, 0, z + 3.5)), .4 + i, (3, 0, 1)[i // 2])
# --- billboards on posts behind the back straight and in turns 3 and 4
for i, (x, z, a) in enumerate(((-21, -52, 0), (18, -52, 0), (92, -14, -math.pi / 2), (-92, 12, math.pi / 2))):
    R = ry(a)
    l, r_ = V((x, 0, z)) + R @ V((-4.6, 0, 0)), V((x, 0, z)) + R @ V((4.6, 0, 0))
    panel(props, l, r_, 2.6, 7.2, f'board{i}', cols=4, rows=2)
    for q in (-3.6, 0, 3.6):
        b0 = V((x, 0, z)) + R @ V((q, 0, -.2))
        props.tube([b0, b0 + V((0, 7.1, 0))], .11, 'pole', sides=5, segs=0)
# --- scoreboard
panel(props, V((-6.5, 0, -51)), V((6.5, 0, -51)), 3.4, 9.6, 'score', cols=5, rows=3)
panel(glow, V((-6.5, 0, -50.9)), V((6.5, 0, -50.9)), 3.4, 9.6, 'scorebulbs')
for x in (-5, 0, 5):
    props.tube([(x, 0, -51.3), (x, 9.4, -51.3)], .14, 'steel', sides=6, segs=0)
# --- food stand and ticket booth at the turn 1 end of the stand
FX, FZ = 36.0, 58.5
props.box((FX, 1.5, FZ + 2), (9, 3.0, 4), 'cream')
panel(props, V((FX + 4.5, 0, FZ - .02)), V((FX - 4.5, 0, FZ - .02)), 0, 1.05, 'siding', cols=3)
panel(glow, V((FX + 3.9, 0, FZ - .03)), V((FX - 3.9, 0, FZ - .03)), 1.1, 2.25, 'window', cols=2)
panel(props, V((FX + 4.5, 0, FZ - .06)), V((FX - 4.5, 0, FZ - .06)), 2.6, 3.75, 'concession', cols=3)
props.box((FX, 2.45, FZ - .7), (9.4, .06, 1.5), 'red', rx(.25))
WARM.append(V((FX, 2.0, FZ - 1.6)))
for i in range(9):                         # queue
    person(crowd, V((FX - 3.4 + i * .8 + rnd.uniform(-.2, .2), 0, FZ - 1.6 - rnd.random() * 1.8)), rnd.uniform(-.5, .5), False, 700 + i)
for i in range(14):                        # string of bulbs from the stand to the food stand
    t = i / 13
    glow.ball((lerp(24, 40.5, t), lerp(4.8, 4.2, t) - 1.0 * math.sin(math.pi * t), lerp(51, 57.5, t)), .06, 'warm', 5, 4)
for i in range(16):                        # people along the infield and pit fence
    x = rnd.uniform(-40, 40)
    person(crowd, V((x, 0, -R_IN - WIDTH - 11.5 - rnd.random())), rnd.uniform(-.4, .4), False, 800 + i)
for w in WARM:
    ld = bpy.data.lights.new('warm', 'POINT')
    ld.energy, ld.color, ld.shadow_soft_size = 260, (1.0, .72, .42), .3
    lo = bpy.data.objects.new('warm', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(w)
for x in (PX0 + 3, PX1 - 3):               # floodlit track name
    ld = bpy.data.lights.new('sign', 'POINT')
    ld.energy, ld.color, ld.shadow_soft_size = 160, (1.0, .84, .62), .2
    lo = bpy.data.objects.new('sign', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(V((x, PY + 3.4, PZ - 1.6)))

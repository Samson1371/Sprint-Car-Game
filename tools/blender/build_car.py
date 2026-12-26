"""Winged sprint car, one object per part in docs/CAR-CONTRACT.md.

blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_car.py -- [--low] [--out file.glb]

Coordinates in this file are game coordinates (see mesh_kit.py). The design is our own, built from how these
cars go together, not from any one car.
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from mathutils import Matrix, Vector as V, noise  # noqa: E402
import mesh_kit as mk  # noqa: E402
from mesh_kit import curve, lerp, smooth  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
LOW = '--low' in argv
OUT = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(HERE, '..', '..', 'scratch', 'art', 'car-raw.glb')

atlas = json.load(open(os.path.join(HERE, 'atlas.json')))
sw = atlas['swatches']
swatch = {}
for i, (name, (r, m, mud)) in enumerate(sw['list'].items()):
    cx = sw['origin'][0] + (i % sw['cols'] + 0.5) * sw['cell']
    cy = sw['origin'][1] + (i // sw['cols'] + 0.5) * sw['cell']
    swatch[name] = {'uv': (cx / mk.ATLAS, 1 - cy / mk.ATLAS), 'r': r, 'm': m, 'mud': mud}
kit = mk.Kit(LOW, swatch, atlas['rects'])
rx, ry, rz = (lambda a: Matrix.Rotation(a, 3, 'X')), (lambda a: Matrix.Rotation(a, 3, 'Y')), (lambda a: Matrix.Rotation(a, 3, 'Z'))


def both(fn):
    fn(1)
    fn(-1)


# ---------------------------------------------------------------- contract
FR_Y, RL_Y, RR_Y = 0.344, 0.38, 0.42
HUB = {'fl': (0.66, FR_Y, 1.10), 'fr': (-0.66, FR_Y, 1.10), 'rl': (0.73, RL_Y, -1.10), 'rr': (-0.855, RR_Y, -1.10)}
TIRE = {'fl': (0.344, 0.20), 'fr': (0.344, 0.20), 'rl': (0.38, 0.38), 'rr': (0.42, 0.41)}


def axle_y(x):
    return lerp(RR_Y, RL_Y, (x + 0.855) / 1.585)


# ---------------------------------------------------------------- frame
f = kit.part('frame', (0, 0, 0))
T, t2 = 0.019, 0.0135   # main and brace tube radius


def rail_y(z):   # upper rail height
    return curve([(-1.30, .60), (-0.85, .70), (0.08, .73), (0.95, .52), (1.30, .43)], z)


def rail_x(z):
    return curve([(-1.30, .24), (-0.85, .29), (0.10, .30), (0.95, .25), (1.30, .22)], z)


def low_y(z):
    return curve([(-1.30, .32), (-0.80, .205), (0.9, .165), (1.32, .20)], z)


TOP_A = math.radians(10)
TOP_C = (1.6992, -.47)           # top wing centre height and z, set so the highest point is 2.10 m
RAIL = -.185                     # slider rails, below the wing's chord line


def slider_y(z):
    return TOP_C[0] + RAIL / math.cos(TOP_A) - math.tan(TOP_A) * (z - TOP_C[1])


def frame_side(s):
    f.tube([(s * rail_x(z), low_y(z), z) for z in (-1.30, -0.80, 0.1, 0.9, 1.32)], T, bend=.12)
    f.tube([(s * rail_x(z), rail_y(z), z) for z in (-1.30, -0.85, 0.08, 0.95, 1.32)], T, bend=.12)
    # cage: front post, halo and rear post are one bent tube
    f.tube([(s * .30, rail_y(.08), .08), (s * .285, 1.02, -.03), (s * .25, 1.385, -.24), (s * .25, 1.40, -.80),
            (s * .285, rail_y(-.88), -.90)], T + .001, bend=.10)
    # rear brace and tank support
    f.tube([(s * .25, 1.33, -.80), (s * .24, .92, -1.16), (s * .24, rail_y(-1.28), -1.29)], t2, bend=.12)
    # engine down tube, cage to front torsion housing
    f.tube([(s * .286, 1.00, -.02), (s * .245, .80, .60), (s * .22, .56, 1.20)], t2, bend=.2)
    # uprights and diagonals
    for z in (-1.28, -.86, -.35, .10, .86, 1.28):
        f.tube([(s * rail_x(z), low_y(z), z), (s * rail_x(z), rail_y(z), z)], t2, segs=0)
    for a, b in ((-.86, -.35), (.10, -.35), (.86, .42), (1.28, .90), (-1.28, -.90)):
        f.tube([(s * rail_x(a), low_y(a), a), (s * rail_x(b), rail_y(b), b)], t2, segs=0)
    # cage side brace, shoulder bar
    f.tube([(s * .262, 1.18, -.845), (s * .30, .74, -.42)], t2, segs=0)
    # wing trees
    for z in (-.32, -.72):                                              # posts and slider blocks
        f.tube([(s * .25, 1.40, z), (s * .25, slider_y(z) - .02, z)], .0125, 'steel', segs=0)
        f.box((s * .25, slider_y(z) - .010, z), (.045, .034, .07), 'alu', rx(TOP_A), bevel=.005)
    f.tube([(s * .25, 1.40, -.56), (s * .25, slider_y(-.70) - .03, -.71)], .009, 'steel', segs=0)
    # gussets
    f.box((s * .252, 1.355, -.262), (.006, .06, .06), 'frame')
    f.box((s * .256, 1.35, -.80), (.006, .07, .06), 'frame')


both(frame_side)
for z, y in ((-.24, 1.392), (-.80, 1.402)):
    f.tube([(-.25, y, z), (.25, y, z)], T, segs=0)
f.tube([(-.24, 1.392, -.26), (.24, 1.402, -.78)], t2, segs=0)
f.tube([(-.272, 1.04, -.86), (.272, 1.04, -.86)], t2, segs=0)
for z in (-1.28, -.86, .10, .88, 1.30):
    f.tube([(-rail_x(z), low_y(z), z), (rail_x(z), low_y(z), z)], t2, segs=0)
for z in (-1.28, -.86, 1.30):
    f.tube([(-rail_x(z), rail_y(z), z), (rail_x(z), rail_y(z), z)], t2, segs=0)
f.tube([(-.285, .985, -.01), (-.2, 1.0, -.005), (.2, 1.0, -.005), (.285, .985, -.01)], t2, bend=.05)
# belly pan
f.sheet(lambda u, v: (lerp(-.285, .285, u), .185, lerp(-.95, .15, v)), 2, 3, .004, 'alu_dull', 'alu_dull')
# torsion tubes, arms, radius rods, shocks
for z, y, w in ((1.26, .47, .33), (1.33, .47, .33), (-.76, .47, .36), (-.70, .47, .36)):
    f.tube([(-w, y, z), (w, y, z)], .024, 'frame', segs=0)
    both(lambda s: f.tube([(s * w, y, z), (s * (w + .03), y, z)], .029, 'alu', segs=0))
both(lambda s: f.tube([(s * .355, .47, 1.33 if s > 0 else 1.26), (s * .40, .43, 1.18), (s * .42, .379, 1.12)], .013, 'alu'))
both(lambda s: f.tube([(s * .385, .47, -.76 if s > 0 else -.70), (s * .42, .40, -.96), (s * .43, axle_y(s * .43) - .05, -1.06)],
                      .015, 'alu'))


def rods(s):
    for y0, y1 in ((.41, .394), (.23, .294)):
        f.tube([(s * .30, y0, .46), (s * .455, y1, 1.08)], .0125, 'alu', segs=0)
    for y0, y1 in ((.50, .10), (.26, -.10)):
        f.tube([(s * .335, y0, -.42), (s * .455, axle_y(s * .455) + y1, -1.09)], .0125, 'alu', segs=0)
    # front shock
    f.tube([(s * .30, .62, 1.10), (s * .43, .47, 1.11)], .023, 'gold', segs=0)
    f.tube([(s * .43, .47, 1.11), (s * .475, .415, 1.115)], .009, 'chrome', segs=0)
    # rear shock
    f.tube([(s * .33, .83, -1.00), (s * .42, .60, -1.03)], .025, 'gold', segs=0)
    f.tube([(s * .42, .60, -1.03), (s * .46, axle_y(s * .46), -1.05)], .009, 'chrome', segs=0)
    f.tube([(s * .33, .835, -1.00), (s * .25, .835, -1.12)], t2, segs=0)


both(rods)
# Jacob's ladder, left rear
f.box((.40, .52, -1.13), (.012, .012, .16), 'alu', rx(.5))
f.tube([(.33, .60, -1.13), (.45, .56, -1.10), (.45, .44, -1.10), (.33, .60, -1.13)], .009, 'alu', segs=0)

# --- engine
block_z0, block_z1 = .20, .78
f.box((0, .36, .49), (.30, .24, .56), 'blockiron', bevel=.02)
f.box((0, .225, .49), (.26, .09, .52), 'alu_dull', bevel=.03)          # dry sump pan
for s in (1, -1):
    r = rz(-s * math.radians(45))
    f.box((s * .135, .515, .49), (.17, .16, .54), 'blockiron', r, bevel=.015)
    f.box((s * .185, .575, .49), (.175, .085, .555), 'head', r, bevel=.012)
    f.box((s * .232, .625, .49), (.135, .07, .545), 'valvecover', r, bevel=.024)
    n = 3 if LOW else 7                                                # ribs on the valve cover
    for k in range(n):
        f.box((s * .259, .652, lerp(.27, .71, k / (n - 1))), (.10, .012, .012), 'alu', r)
    for k in range(4):
        z = lerp(.285, .695, k / 3)
        # header primary: out of the head, down and back into the collector
        f.tube([(s * .235, .505, z), (s * .335, .49, z), (s * .405, .42 - .012 * k, z - .05),
                (s * (.425 + .012 * (k % 2)), .375 + .02 * (k // 2), .10), (s * .43, .37, -.03)], .0215, 'header', bend=.09,
               sides=6 if LOW else 10, fade=('header_blue', 'header_blue', 'header_straw', 'header', 'header'))
        f.box((s * .243, .502, z), (.012, .06, .07), 'steel', r)
        # spark plug lead
        f.tube([(s * .25, .56, z), (s * .31, .60, z - .02), (s * .27, .70, z - .07), (s * .13, .72, .24)], .0055, 'anod_red',
               bend=.05)
        # injector stack: tapered ram tube with a rolled lip
        x, zz = s * .062, lerp(.31, .67, k / 3)
        d = V((s * .16, 1, 0)).normalized()
        o = V((x, .66, zz))
        f.lathe([(.029, 0), (.030, .10), (.031, .26), (.036, .315), (.043, .335), (.041, .338), (.030, .30), (.027, .16), (0, .15)],
                o, d, 'alu', segs=9 if LOW else 18)
        f.tube([o + d * .11, o + d * .11 + V((s * .05, .015, 0))], .008, 'anod_blue', segs=0)
        f.tube([o + d * .11 + V((s * .05, .015, 0)), (s * .10, .735, .50)], .005, 'steel', bend=.03)
    # collector
    f.tube([(s * .43, .37, .0), (s * .435, .36, -.12), (s * .455, .345, -.40), (s * .475, .34, -.66)], .046, 'header', bend=.15,
           r_end=.054, caps=False, sides=8 if LOW else 16)
    f.tube([(s * .43, .37, .05), (s * .43, .37, -.02)], .05, 'header', segs=0, sides=8 if LOW else 16)
    f.tube([(s * .475, .34, -.655), (s * .455, .345, -.42)], .050, 'black', caps=False, sides=8 if LOW else 16)
f.box((0, .625, .49), (.19, .07, .50), 'head', bevel=.015)             # intake
# dry sump oil tank on the right, its lines and straps
f.lathe([(0, 0), (.030, 0), (.078, .045), (.078, .275), (.062, .31), (.034, .318), (.034, .345), (0, .347)], (-.392, .515, .215), (0, 1, 0), 'alu',
        segs=12 if LOW else 26)
for y in (.59, .75):
    f.lathe([(.0795, -.008), (.0805, -.008), (.0805, .008), (.0795, .008)], (-.392, y, .215), (0, 1, 0), 'black', segs=12 if LOW else 26)
f.tube([(-.32, .60, .215), (-.28, .60, .19)], .012, 'steel', segs=0)
f.tube([(-.392, .52, .215), (-.36, .44, .27), (-.24, .30, .40), (-.20, .33, .45)], .015, 'cable', bend=.06)
f.tube([(-.36, .80, .25), (-.33, .86, .34), (-.27, .74, .44), (-.24, .50, .52), (-.21, .33, .56)], .013, 'cable', bend=.07)
f.tube([(-.392, .86, .215), (-.392, .89, .20), (-.33, .90, .12), (-.29, .80, .10)], .009, 'cable', bend=.04)
f.tube([(-.10, .735, .25), (-.10, .735, .73)], .009, 'anod_blue', segs=0)
f.tube([(.10, .735, .25), (.10, .735, .73)], .009, 'anod_blue', segs=0)
f.lathe([(0, 0), (.035, 0), (.045, .02), (.045, .10), (.03, .125), (0, .125)], (0, .69, .20), (0, 1, 0), 'anod_red')   # magneto
# front drive: pulleys, belts, pumps
f.lathe([(0, 0), (.03, 0), (.075, .0), (.075, .03), (.03, .035), (0, .035)][::-1], (0, .34, .80), (0, 0, -1), 'black')
f.lathe([(.055, -.02), (.055, .02), (.02, .025), (0, .025)], (0, .52, .80), (0, 0, 1), 'alu')
f.lathe([(.05, -.02), (.05, .02), (.02, .025), (0, .025)], (.17, .36, .80), (0, 0, 1), 'alu')
f.tube([(-.07, .34, .80), (-.052, .52, .80), (.052, .57, .80), (.055, .50, .80), (.2, .40, .80), (.2, .32, .80), (0, .265, .80)],
       .009, 'black', closed=True)
f.tube([(-.20, .33, .60), (-.20, .33, .36)], .035, 'alu', segs=0)      # pump stack
f.tube([(.19, .30, .66), (.19, .30, .56)], .042, 'black', segs=0)      # oil filter
# radiator, shroud and hoses
R = rx(-.30)
f.box((0, .56, .985), (.46, .32, .05), 'alu', R, bevel=.006)
f.box((0, .56, .985), (.41, .28, .056), 'mesh', R)
f.tube([(.12, .66, .93), (.13, .70, .85), (.06, .60, .80), (.02, .55, .79)], .019, 'hose', bend=.05)
f.tube([(-.16, .44, .98), (-.18, .36, .90), (-.12, .34, .82)], .019, 'hose', bend=.05)
f.tube([(.20, .28, .60), (.32, .30, .40), (.31, .42, -.05)], .010, 'cable', bend=.10)
f.tube([(-.20, .30, .50), (-.31, .30, .30), (-.30, .34, -.20), (-.25, .40, -.90)], .009, 'cable', bend=.10)
f.tube([(-.10, .735, .25), (-.20, .72, .16), (-.27, .60, .02), (-.27, .42, -.80), (-.18, .50, -1.0)], .008, 'cable', bend=.08)
# firewall and dash
f.sheet(lambda u, v: (lerp(-.275, .275, u) * lerp(1, .97, v), lerp(.22, .94, v), .13), 2, 3, .004, 'alu_dull', 'alu_dull')
f.sheet(lambda u, v: (lerp(-.262, .262, u), lerp(.80, .965, v), lerp(.035, .055, v)), 2, 1, .004, 'black', 'black',
        back_uv=lambda u, v: kit.rect_uv('gauges', 1 - u, 1 - v) if False else kit.rect_uv('gauges', u, 1 - v))
for x in (-.12, 0.02, .15):
    f.lathe([(.040, 0), (.040, .022), (.034, .026), (.033, .018)], (x, .885, .042), (0, 0, -1), 'chrome', segs=10 if LOW else 24)
# drive line and seat
f.tube([(0, .36, .20), (0, .385, -.92)], .036, 'steel', segs=0)
seat = [(.56, .10), (.50, .17), (.40, .19)]


def seat_pt(u, v):
    a = lerp(-1.9, 1.9, u)
    y = lerp(.30, 1.10, v)
    w = curve([(.30, .185), (.55, .185), (.75, .20), (.95, .235), (1.10, .215)], y)
    d = curve([(.30, .22), (.7, .17), (1.10, .14)], y)
    zc = curve([(.30, -.60), (.60, -.68), (1.10, -.76)], y)
    k = 1.0 if abs(a) < 1.35 else 1.0 - (abs(a) - 1.35) * .10
    return (math.sin(a) * w * k, y, zc - math.cos(a) * d)


f.sheet(seat_pt, 8 if LOW else 16, 5 if LOW else 8, .012, 'seat', 'seat', flip=False)
for s in (1, -1):    # head surround
    f.sheet(lambda u, v: (s * lerp(.185, .205, u), lerp(1.10, 1.30, v), lerp(-.84, -.565, u)), 3, 2, .035, 'seat', 'seat')
f.box((0, 1.20, -.86), (.37, .20, .035), 'seat', bevel=.012)
# fire bottle
f.tube([(-.20, .27, -.20), (-.20, .27, -.42)], .042, 'anod_red', segs=0)
# rock screen
n = 3 if LOW else 6
for k in range(n):
    y = lerp(1.06, 1.33, k / (n - 1))
    z = lerp(-.045, -.215, (y - 1.02) / .365)
    f.tube([(-.268 + (y - 1.02) * .06, y, z), (.268 - (y - 1.02) * .06, y, z)], .0022, 'steel', segs=0)
f.tube([(.0, 1.0, -.01), (.0, 1.39, -.235)], .0055, 'steel', segs=0)
# steering box, pitman arm and the drag link that runs down the left side
f.box((.255, .70, -.02), (.09, .09, .13), 'mag', bevel=.012)
f.tube([(.24, .80, -.10), (.255, .73, -.03)], .010, 'steel', segs=0)
f.tube([(.30, .70, -.02), (.392, .70, -.02)], .015, 'steel', segs=0)
f.box((.392, .635, -.01), (.014, .17, .035), 'alu', bevel=.004)
f.tube([(.399, .565, .0), (.46, .43, .985)], .0125, 'alu', segs=0)
f.ball((.399, .565, .0), .018, 'steel', 6, 4)
f.ball((.46, .43, .985), .018, 'steel', 6, 4)
# wing slider ram
f.box((0, 1.425, -.80), (.05, .05, .03), 'alu', bevel=.004)
f.tube([(0, 1.445, -.80), (0, 1.455, -.52)], .020, 'alu', segs=0)
f.tube([(0, 1.4445, -.805), (0, 1.4455, -.785)], .024, 'black', segs=0)
f.tube([(0, 1.4545, -.535), (0, 1.4555, -.515)], .024, 'black', segs=0)
f.tube([(0, 1.455, -.52), (0, 1.468, -.24)], .009, 'chrome', segs=0)
f.tube([(.02, 1.447, -.77), (.10, 1.43, -.80), (.23, 1.37, -.82), (.27, 1.05, -.88), (.29, .80, -.70)], .006, 'cable', bend=.05)
f.tube([(.02, 1.455, -.55), (.12, 1.425, -.70), (.225, 1.36, -.835), (.262, 1.05, -.895), (.285, .80, -.72)], .006, 'cable', bend=.05)


# --- tail tank
def tank_ring(z):
    top = curve([(-1.80, .70), (-1.72, .80), (-1.50, .895), (-1.20, .955), (-.95, .99)], z)
    bot = curve([(-1.80, .585), (-1.72, .49), (-1.45, .445), (-1.20, .475), (-1.02, .50), (-.95, .46)], z)
    w = curve([(-1.80, .15), (-1.72, .225), (-1.45, .285), (-1.15, .292), (-.95, .27)], z)
    n = 14 if LOW else 28
    c, h = (top + bot) / 2, (top - bot) / 2
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        e = 2 / 3.6
        px = math.copysign(abs(sa) ** e, sa) * w
        py = math.copysign(abs(ca) ** e, ca) * h
        px *= 1 - .26 * smooth(-.1, 1, py / h)            # narrower on top
        out.append(V((px, c + py, z)))
    return out


def tank_uv(p, nn, c):
    vv = (1.02 - p.y) / .62
    if abs(nn.x) > .62:
        if c.x > 0:
            return kit.rect_uv('tank_l', (-.93 - p.z) / .89, vv)
        return kit.rect_uv('tank_r', 1 - (-.93 - p.z) / .89, vv)
    if nn.y > -.2:
        return kit.rect_uv('tank_top', .5 - p.x / .56, (-.93 - p.z) / .72 if nn.y > .5 else .82 + (.8 - p.y) * .5)
    return kit.swatch['paint_in']['uv']


zs = (-.95, -1.05, -1.2, -1.35, -1.5, -1.62, -1.72, -1.77, -1.80) if not LOW else (-.95, -1.15, -1.4, -1.6, -1.74, -1.80)
f.loft([tank_ring(z) for z in zs], 'paint', tank_uv)
f.lathe([(.045, 0), (.045, .02), (.036, .028), (0, .028)], (.11, .925, -1.28), (.12, 1, -.18), 'alu', segs=10 if LOW else 20)
f.tube([(-.12, .955, -1.02), (-.12, 1.03, -1.05), (-.12, 1.03, -1.12)], .009, 'steel', bend=.03)

# ---------------------------------------------------------------- hood
HX = .24
hood = kit.part('hood', (0, .52, 1.36))


def hood_top(z):
    return curve([(.02, .992), (.30, .925), (.70, .82), (1.05, .69), (1.28, .585), (1.38, .515), (1.42, .47)], z)


def hood_pt(u, v):
    z = lerp(.02, 1.42, v ** .85)
    y = hood_top(z)
    w = curve([(.02, .272), (.5, .250), (1.0, .232), (1.30, .215), (1.42, .17)], z)
    low = curve([(.02, .79), (.5, .715), (1.0, .50), (1.25, .375), (1.42, .335)], z)
    drop = max(.01, y - .035 - low)
    a = (u - .5) * 2                                  # -1 left edge .. +1 right edge
    k = abs(a)
    x = min(1, k / .62)
    yy = y - .035 * x * x if k < .62 else y - .035 - (k - .62) / .38 * drop
    xx = w * (.86 * x + .14 * smooth(.62, .80, k)) + (.02 * smooth(.8, 1, k))
    return (-math.copysign(xx, a), yy, z)


def hood_uv(u, v):
    return kit.rect_uv('hood', u, 1 - v)


def hood_keep(u, v):
    z = lerp(.02, 1.42, v ** .85)
    return not (.26 < z < .73 and abs(u - .5) < .165)


hood.sheet(hood_pt, 12 if LOW else 24, 14 if LOW else 30, .004, 'paint', 'paint_in', hood_uv, keep=hood_keep, flip=False)
# lip round the injector opening
both(lambda s: hood.tube([(s * .083, hood_top(z) + .008, z) for z in (.25, .48, .73)], .007, 'accent', bend=.2))
hood.tube([(-.083, hood_top(.25) + .008, .25), (.083, hood_top(.25) + .008, .25)], .007, 'accent', segs=0)
hood.tube([(-.083, hood_top(.73) + .008, .73), (.083, hood_top(.73) + .008, .73)], .007, 'accent', segs=0)
if not LOW:      # quarter-turn fasteners
    for s in (1, -1):
        for z in (.10, .55, .85, 1.15):
            v = ((z - .02) / 1.40) ** (1 / .85)
            p = V(hood_pt(.5 - s * .43, v))
            hood.lathe([(.011, 0), (.011, .004), (0, .005)], p + V((s * .002, 0, 0)), (s, .25, .1), 'bolt', segs=8)


# ---------------------------------------------------------------- side panels
def side_panel(s):
    p = kit.part('panel_left' if s > 0 else 'panel_right', (s * .325, .66, .14))
    tall = 0 if s > 0 else .05

    def pt(u, v):
        z = lerp(.14, -.92, u)
        top = curve([(-.92, 1.00), (-.70, .985), (-.42, .86 + tall), (-.15, .85 + tall), (.14, .955)], z)
        y = lerp(.41 + .05 * smooth(.75, 1, u), top, v)
        bulge = .040 * math.sin(math.pi * min(1, v * 1.1)) * math.sin(math.pi * u) ** .6
        flare = .035 * smooth(.80, 1, v) * math.sin(math.pi * u) ** .5
        return (s * (.320 + bulge + flare), y, z)

    def uv(u, v):
        # The picture keeps true proportions: v is height, not a share of the panel.
        y = pt(u, v)[1]
        return kit.rect_uv('panel_l' if s > 0 else 'panel_r', u if s > 0 else 1 - u, (1.0 - y) / .60)
    p.sheet(pt, 10 if LOW else 22, 5 if LOW else 10, .004, 'paint', 'paint_in', uv, flip=s < 0)
    p.tube([pt(u, 1) for u in [i / 10 for i in range(11)]], .006, 'accent', segs=0)
    p.tube([pt(u, 0) for u in [i / 6 for i in range(7)]], .005, 'accent', segs=0)
    if not LOW:
        for u, v in ((.05, .12), (.05, .85), (.35, .08), (.65, .08), (.95, .12), (.95, .88)):
            q = V(pt(u, v))
            p.lathe([(.011, 0), (.011, .005), (0, .006)], q, (s, 0, 0), 'bolt', segs=8)


both(side_panel)


# ---------------------------------------------------------------- wings
def wing_frame(center, attack):
    """Local wing axes: x left, y off the chord line, z forward. Positive attack drops the nose."""
    return Matrix.Translation(V(center)) @ Matrix.Rotation(attack, 4, 'X')


EDGE = .005
wt = kit.part('wing_top', (0, slider_y(TOP_C[1]), TOP_C[1]))
wt.xform = wing_frame((0, *TOP_C), TOP_A)
DENTS = 0 if LOW else 1


def dent(x, z, amp, seed):
    """Small dents and the slight oil-canning of thin sheet."""
    q = V((x * 3.1 + seed, z * 3.1, seed * 1.7))
    big = noise.noise(q) * .55
    ding = max(0, noise.noise(q * 2.7) - .38) * 2.2
    return -(big + ding) * amp


def foil(part, half_span, chord, thick, nose, dish, kick, rect, under, spans, wicker, dents):
    """Sheet-metal wing: rounded nose, top flat from `nose` metres back, square corners, belly underneath."""
    tn = nose / chord
    n = 9 if LOW else 18
    ts = [(i / n) ** 1.6 for i in range(n + 1)]
    look, _ = part._look('paint')
    lip = -thick * .42                                 # how far the leading edge sits below the flat top

    def top(t):
        if t < tn:
            return lip * (1 - math.sqrt(1 - (1 - t / tn) ** 2))
        k = (t - tn) / (1 - tn)
        return -dish * math.sin(math.pi * k) ** 1.5 + kick * k ** 3

    def bottom(t):
        end = top(1) - .006
        if t < .24:
            return lerp(lip, -thick, math.sqrt(1 - (1 - t / .24) ** 2))
        k = (t - .24) / .76
        return lerp(-thick, end, k * k * (3 - 2 * k))
    prof = [(chord * (.5 - t), top(t), t, 0) for t in reversed(ts)] + [(chord * (.5 - t), bottom(t), t, 1) for t in ts[1:]]
    rows = []
    for i in range(spans + 1):
        x = lerp(-half_span, half_span, i / spans)
        edge = min(1, (half_span - abs(x)) / (half_span * .15))
        rows.append([part._v((x, y + dents * edge * min(1, t * 6) * dent(x, zz, .006, 3 + 9 * sd), zz), look) for zz, y, t, sd in prof])
    for i in range(spans):
        u0, u1 = 1 - i / spans, 1 - (i + 1) / spans
        for j in range(len(prof) - 1):
            r = rect if j < n else under
            uv = [kit.rect_uv(r, u0, prof[j][2]), kit.rect_uv(r, u0, prof[j + 1][2]),
                  kit.rect_uv(r, u1, prof[j + 1][2]), kit.rect_uv(r, u1, prof[j][2])]
            part._f((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]), uv)
    # wicker bill: a strip of angle, standing straight up whatever the wing's angle
    y1 = top(1)
    part.box((0, y1 + wicker / 2 * math.cos(TOP_A), -chord / 2 + .002 - wicker / 2 * math.sin(TOP_A)), (half_span * 2, wicker, .003), 'alu', rx(-TOP_A))
    part.box((0, y1 + .0015, -chord / 2 + .012), (half_span * 2, .003, .022), 'alu')
    return top, bottom


foil(wt, .76, 1.52, .165, .14, .022, .05, 'foil_top', 'foil_under', 6 if LOW else 20, .038, DENTS)


def board(part, s, x, front, rear, top, bot, clip, rects, nz, ny, dents):
    """Side board: one flat sheet of aluminium, clipped lower front corner, edge trim. No ribs or vents."""
    def pt(u, v):
        z = lerp(front, rear, u)
        lo = bot + clip * (1 - smooth(0, .34, u)) ** 1.6
        hi = top - .05 * (1 - smooth(0, .10, u)) ** 2
        inside = min(1, min(u, 1 - u) * 9, min(v, 1 - v) * 6)
        return (s * (x + dents * inside * dent(z + s * 4, lerp(lo, hi, v), .007, 21)), lerp(lo, hi, v), z)

    def ov(u, v):
        return kit.rect_uv(rects[0], u if s > 0 else 1 - u, (top - pt(u, v)[1]) / (top - bot))

    def iv(u, v):
        return kit.rect_uv(rects[1], 1 - u if s > 0 else u, (top - pt(u, v)[1]) / (top - bot))
    part.sheet(pt, nz, ny, .003, 'paint', 'paint_in', ov, iv, flip=s < 0)
    m = 8 if LOW else 18
    loop = [pt(i / m, 0) for i in range(m + 1)] + [pt(1, 1)] + [pt(1 - i / m, 1) for i in range(1, m + 1)]
    part.tube(loop + [loop[0]], EDGE, 'alu', segs=0, caps=False, sides=4 if LOW else 6)


for s in (1, -1):
    board(wt, s, .764, .915, -.915, .24, -.52, .20, ('sb_l', 'sb_li') if s > 0 else ('sb_r', 'sb_ri'), 14 if LOW else 34,
          4 if LOW else 14, DENTS)
    # braces from foil to board
    for z in (.42, -.05, -.52):
        wt.tube([(s * .47, -.13, z), (s * .760, -.42, z)], .0085, 'steel', segs=0)
    # slider rails, hung off the belly on brackets
    wt.box((s * .25, RAIL + .014, -.06), (.026, .022, .92), 'alu', bevel=.004)
    for z in (.36, .10, -.18, -.46):
        wt.box((s * .25, RAIL + .045, z), (.006, .055, .05), 'alu')
wt.box((0, RAIL + .030, .235), (.05, .07, .02), 'alu', bevel=.003)      # where the cylinder's rod pins on

FW_C = (0, .725, 1.255)
wf = kit.part('wing_front', (0, .66, 1.255))
wf.xform = wing_frame(FW_C, math.radians(13))
foil(wf, .455, .61, .085, .08, .012, .02, 'fw_top', 'foil_under', 4 if LOW else 10, .030, DENTS * .5)
for s in (1, -1):
    # 0.66 m boards that stop 0.02 m past the wing's front edge
    board(wf, s, .459, .325, -.335, .11, -.19, .09, ('fsb_l', 'fsb_l') if s > 0 else ('fsb_r', 'fsb_r'), 7 if LOW else 14, 2 if LOW else 5,
          DENTS * .5)
    wf.tube([(s * .18, -.05, .10), (s * .18, -.20, .08)], .009, 'steel', segs=0)
    wf.tube([(s * .18, -.05, -.12), (s * .18, -.15, -.10)], .009, 'steel', segs=0)

# ---------------------------------------------------------------- bumpers and nerf bars
bf = kit.part('bumper_front', (0, .36, 1.36))
both(lambda s: bf.tube([(s * .21, .43, 1.30), (s * .20, .43, 1.60), (s * .20, .235, 1.60), (s * .22, .20, 1.31)], T, 'chrome', bend=.06))
bf.tube([(-.20, .43, 1.60), (.20, .43, 1.60)], T, 'chrome', segs=0)
bf.tube([(-.20, .25, 1.60), (.20, .25, 1.60)], T * .8, 'chrome', segs=0)
both(lambda s: bf.tube([(s * .07, .43, 1.60), (s * .07, .25, 1.60)], t2, 'chrome', segs=0))

br = kit.part('bumper_rear', (0, .52, -1.32))
br.tube([(.245, .60, -1.28), (.30, .60, -1.55), (.26, .60, -1.88), (-.26, .60, -1.88), (-.30, .60, -1.55), (-.245, .60, -1.28)], T,
        'chrome', bend=.10)
br.tube([(.245, .33, -1.28), (.27, .37, -1.55), (.24, .42, -1.88), (-.24, .42, -1.88), (-.27, .37, -1.55), (-.245, .33, -1.28)], T,
        'chrome', bend=.10)
both(lambda s: br.tube([(s * .16, .42, -1.88), (s * .16, .60, -1.88)], t2, 'chrome', segs=0))
br.box((0, .51, -1.888), (.20, .14, .006), 'black', bevel=.002)


def nerf(s):
    n = kit.part('nerf_left' if s > 0 else 'nerf_right', (s * .31, .27, .50))
    o = .60 if s > 0 else .68
    n.tube([(s * .30, .25, .50), (s * o, .27, .42), (s * o, .27, -.50), (s * .30, .25, -.60)], T, 'chrome', bend=.12)
    n.tube([(s * .31, .50, .20), (s * (o - .02), .43, .14), (s * (o - .02), .43, -.44), (s * .33, .50, -.54)], t2 + .002, 'chrome',
           bend=.10)
    for z in (.02, -.32):
        n.tube([(s * o, .27, z), (s * (o - .02), .43, z)], t2, 'chrome', segs=0)


both(nerf)

# ---------------------------------------------------------------- axles
af = kit.part('axle_front', (0, FR_Y, 1.10))
af.tube([(-.51, FR_Y, 1.10), (.51, FR_Y, 1.10)], .031, 'steel', segs=0)
for s in (1, -1):
    af.tube([(s * .515, .269, 1.10), (s * .505, .419, 1.095)], .018, 'alu', segs=0)
    af.box((s * .54, FR_Y, 1.10), (.05, .10, .075), 'alu', bevel=.012)
    af.tube([(s * .55, FR_Y, 1.10), (s * .62, FR_Y, 1.10)], .022, 'steel', segs=0)
    af.tube([(s * .515, .294, 1.09), (s * .50, .294, .97)], .013, 'alu', segs=0)
    af.box((s * .455, FR_Y, 1.10), (.022, .15, .06), 'alu', bevel=.006)
af.tube([(-.50, .289, .965), (.50, .289, .965)], .0125, 'alu', segs=0)
af.tube([(.515, .394, 1.09), (.46, .43, .985)], .013, 'alu', segs=0)
af.lathe([(.055, -.006), (.135, -.006), (.135, .006), (.055, .006), (.055, -.006)], (.505, FR_Y, 1.10), (1, 0, 0), 'steel')
af.box((.505, .444, 1.06), (.05, .07, .09), 'gold', rx(.5), bevel=.01)

ar = kit.part('axle_rear', (0, axle_y(0), -1.10))
ar.tube([(-.80, axle_y(-.80), -1.10), (.70, axle_y(.70), -1.10)], .030, 'steel', segs=0)
# quick-change centre section
ar.lathe([(0, -.13), (.05, -.13), (.06, -.10), (.125, -.055), (.135, 0), (.125, .055), (.06, .10), (.05, .13), (0, .13)],
         (0, axle_y(0), -1.10), (1, 0, 0), 'mag', segs=14 if LOW else 28)
ar.box((0, axle_y(0) - .02, -1.245), (.15, .20, .05), 'mag', bevel=.02)
ar.lathe([(.078, 0), (.078, .016), (.06, .022), (0, .022)], (0, axle_y(0) - .02, -1.268), (0, 0, -1), 'alu', segs=12 if LOW else 26)
for k in range(0 if LOW else 6):
    a = k * math.pi / 3
    ar.lathe([(.008, 0), (.008, .010), (0, .012)], (.068 * math.cos(a), axle_y(0) - .02 + .068 * math.sin(a), -1.284), (0, 0, -1),
             'bolt', segs=6)
ar.tube([(0, axle_y(0), -.97), (0, .388, -.90)], .055, 'mag', segs=0, r_end=.04)
for s in (1, -1):
    ar.lathe([(.034, -.035), (.062, -.03), (.066, 0), (.062, .03), (.034, .035)], (s * .455, axle_y(s * .455), -1.10), (1, 0, 0), 'alu')
    ar.box((s * .455, axle_y(s * .455), -1.10), (.02, .24, .05), 'alu', bevel=.006)
ar.lathe([(.05, -.006), (.14, -.006), (.14, .006), (.05, .006), (.05, -.006)], (-.30, axle_y(-.3), -1.10), (1, 0, 0), 'steel')
ar.box((-.30, axle_y(-.3) + .10, -1.02), (.06, .08, .09), 'anod_red', rx(-.6), bevel=.01)


# ---------------------------------------------------------------- wheels and tires
def wheel(key):
    s = 1 if key.endswith('l') else -1
    rear = key.startswith('r')
    R, W = TIRE[key]
    hub = HUB[key]
    w = kit.part('wheel_' + key, hub)
    rw = W * (.90 if rear else .82) / 2          # half rim width
    rr = .1905                                   # 15 inch wheel
    dish = {'rr': -.02, 'rl': .02, 'fl': .03, 'fr': .03}[key]     # where the centre sits, + is outboard
    ax = (s, 0, 0)
    # barrel: outer lip, down the outer dish, and the back half
    w.lathe([(rr - .016, dish), (rr - .014, rw * .75), (rr + .006, rw - .012), (rr + .012, rw), (rr + .015, rw - .006),
             (rr + .008, rw - .022), (rr, rw * .5), (rr, -rw * .5), (rr + .008, -rw + .022), (rr + .015, -rw + .006),
             (rr + .012, -rw), (rr + .004, -rw + .012), (rr - .016, -rw * .6), (rr - .016, dish)][::-1], hub, ax, 'wheel')
    # spun centre
    w.lathe([(rr - .014, dish + .004), (rr - .045, dish + .020), (.10, dish + .034), (.062, dish + .050), (.052, dish + .052), (0, dish + .052)],
            hub, ax, 'wheel')
    w.lathe([(0, dish - .012), (.10, dish - .010), (rr - .014, dish - .006)], hub, ax, 'wheel')
    # hub and drive flange
    w.lathe([(.050, dish + .045), (.050, dish + .085), (.040, dish + .095), (.026, dish + .097), (.024, dish + .125), (.012, dish + .13), (0, dish + .13)],
            hub, ax, 'alu', segs=6)
    w.lathe([(0, -W * .30), (.055, -W * .30), (.055, dish)], hub, ax, 'alu', segs=14)
    nb = 6
    for k in range(nb):
        a = 2 * math.pi * k / nb
        c = V(hub) + V((s * (dish + .034), .082 * math.cos(a), .082 * math.sin(a)))
        w.lathe([(.009, -.01), (.009, .014), (0, .016)], c, ax, 'bolt', segs=6)
    if rear or key == 'fr':
        # beadlock ring and its bolts
        o = rw + .001
        w.lathe([(rr + .028, o - .010), (rr + .028, o + .010), (rr + .022, o + .014), (rr + .002, o + .014), (rr - .004, o + .008),
                 (rr - .004, o - .008)], hub, ax, 'beadlock')
        nb = 10 if LOW else 20
        for k in range(nb):
            a = 2 * math.pi * k / nb
            c = V(hub) + V((s * (o + .013), (rr + .012) * math.cos(a), (rr + .012) * math.sin(a)))
            w.lathe([(.008, 0), (.008, .006), (0, .007)], c, ax, 'bolt', segs=5 if LOW else 6)
    if key in ('rr', 'fr'):
        # mud cover, strapped into the outer dish
        o = rw - .012
        w.lathe([(rr - .008, o - .012), (rr - .010, o), (rr - .06, o + .012), (.06, o + .018), (0, o + .018)], hub, ax, 'paint',
                disc_rect='cover_rear' if rear else 'cover_front', disc_r=rr, mirror_u=s > 0)
        for k in range(3):
            a = 2 * math.pi * k / 3 + .3
            c = V(hub) + V((s * (o + .010), (rr - .035) * math.cos(a), (rr - .035) * math.sin(a)))
            w.lathe([(.013, 0), (.013, .008), (0, .010)], c, ax, 'bolt', segs=8)
    tire(key, s, rear, R, W, hub, ax, rw, rr)


def tire(key, s, rear, R, W, hub, ax, rw, rr):
    t = kit.part('tire_' + key, hub)
    h = W / 2
    g = .016 if rear else .010                   # groove depth
    b = R - g
    side = R - rr
    prof = [(rr + .016, -rw + .012), (rr + .030, -rw + .001), (rr + side * .35, -h * .985), (rr + side * .60, -h), (b - .030, -h * .975),
            (b - .008, -h * .90), (b, -h * .72), (b + .002, -h * .3), (b + .002, h * .3), (b, h * .72), (b - .008, h * .90), (b - .030, h * .975),
            (rr + side * .60, h), (rr + side * .35, h * .985), (rr + .030, rw - .001), (rr + .016, rw - .012)]
    t.lathe(prof, hub, ax, 'rubber', segs=30 if LOW else 56)
    if not LOW:
        for o in (-1, 1):                        # sidewall rings
            t.lathe([(rr + side * .40, o * h * .985), (rr + side * .42, o * (h + .0005)), (rr + side * .47, o * (h + .0005)), (rr + side * .49, o * h * .992)][::o],
                    hub, ax, 'rubber', segs=56)
    # tread blocks
    cols = {'rr': 6, 'rl': 5, 'fl': 4, 'fr': 4}[key]
    n = {'rr': 40, 'rl': 36, 'fl': 38, 'fr': 38}[key]
    if LOW:
        n = int(n * .72)
    gap_a, gap_x = (.24, .17) if rear else (.24, .20)
    look, uv = t._look('tread')
    A = V(ax)
    up, sd = V((0, 1, 0)), A.cross(V((0, 1, 0)))
    if key.startswith('r'):
        pass

    def crown(x):                                # block height falls off over the shoulder
        k = abs(x) / h
        return R - .001 - .020 * smooth(.66, 1.0, k) - .003 * k * k
    cw = 2 * h * .97 / cols
    for c in range(cols):
        x0 = -h * .97 + c * cw + cw * gap_x / 2
        x1 = x0 + cw * (1 - gap_x)
        for k in range(n):
            a0 = 2 * math.pi * (k + (0, .34, .12, .52, .20, .43)[c] + gap_a / 2) / n
            a1 = a0 + 2 * math.pi / n * (1 - gap_a)
            sk = (.10 if rear else .06) * (1 if c < cols / 2 else -1)   # blocks lean toward the middle
            top, bot = [], []
            for x, a, i, j in ((x0, a0, 0, 0), (x0, a1, 0, 1), (x1, a1, 1, 1), (x1, a0, 1, 0)):
                a += sk * (x - x0) / cw * 2 * math.pi / n
                d = up * math.cos(a) + sd * math.sin(a)
                rad = crown(x)
                ins = .05
                top.append(t._v(V(hub) + A * lerp(x, (x0 + x1) / 2, ins) + d * rad, look))
                bot.append(t._v(V(hub) + A * x + d * (rad - g - .006), (look[0], look[1], look[2] * 1.4)))
            t._f((top[0], top[1], top[2], top[3]), [uv] * 4, True)
            for i in range(4):
                j = (i + 1) % 4
                t._f((bot[i], bot[j], top[j], top[i]), [uv] * 4, True)


for key in ('fl', 'fr', 'rl', 'rr'):
    wheel(key)

# ---------------------------------------------------------------- steering wheel
SW_C = V((0, .905, -.14))
sw_ax = V((0, .40, -1)).normalized()
st = kit.part('steering_wheel', SW_C)
sx, sy = V((1, 0, 0)), sw_ax.cross(V((1, 0, 0)))
ring = [SW_C + sw_ax * .035 + (sx * math.cos(a) + sy * math.sin(a)) * .165 for a in [2 * math.pi * i / (16 if LOW else 32) for i in range(16 if LOW else 32)]]
st.tube(ring, .0145, 'black', closed=True, sides=6 if LOW else 10)
for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):
    d = sx * math.cos(a) + sy * math.sin(a)
    st.tube([SW_C + d * .03, SW_C + d * .10 + sw_ax * .012, SW_C + d * .160 + sw_ax * .034], .010, 'alu', bend=.05)
st.lathe([(.045, -.01), (.045, .012), (.034, .03), (0, .032)], SW_C, sw_ax, 'black')
st.tube([SW_C, SW_C - sw_ax * .16], .013, 'steel', segs=0)

# ---------------------------------------------------------------- driver
SEAT = (0, .36, -.62)
d = kit.part('driver', SEAT)


def torso_ring(y, w, dp, z):
    n = 12 if LOW else 20
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        sa, ca = math.sin(a), math.cos(a)
        out.append(V((math.copysign(abs(sa) ** .85, sa) * w, y, z + math.copysign(abs(ca) ** .9, ca) * dp)))
    return out


def chest_uv(p, nn, c):
    if nn.z > .35:
        return kit.rect_uv('chest', .5 + p.x / .44, (1.06 - p.y) / .60)
    return kit.swatch['suit']['uv']


d.loft([torso_ring(*r) for r in ((.42, .155, .105, -.63), (.52, .165, .115, -.64), (.66, .165, .110, -.66), (.80, .178, .118, -.68),
                                 (.92, .192, .115, -.70), (.99, .165, .098, -.71), (1.035, .10, .080, -.705), (1.07, .062, .062, -.695))],
       'suit', chest_uv)
for s in (1, -1):
    d.limb([(s * .165, .955, -.70), (s * .245, .87, -.62), (s * .262, .775, -.47), (s * .225, .83, -.31), (s * .165, .905, -.205)],
           [.070, .062, .052, .046, .038], 'suit', 11)
    # glove wrapped on the rim
    d.limb([(s * .172, .895, -.225), (s * .165, .925, -.185)], [.043, .046], 'glove', 10)
    d.ball((s * .160, .932, -.172), (.043, .046, .042), 'glove', 10, 7)
    for k in range(3 if LOW else 4):
        d.limb([(s * .158 + (k - 1.5) * .0, .895 + k * .022, -.150 + k * .002), (s * .152, .897 + k * .022, -.128), (s * .132, .900 + k * .022, -.150)],
               [.011, .0115, .010], 'glove', 6)
    d.limb([(s * .10, .44, -.60), (s * .135, .52, -.40), (s * .13, .57, -.22), (s * .11, .44, .0), (s * .10, .31, .08)],
           [.088, .080, .062, .050, .042], 'suit', 10)
    d.box((s * .10, .30, .095), (.075, .15, .05), 'shoe', bevel=.015)
    # shoulder belts and head restraint straps
    d.tube([(s * .085, 1.035, -.78), (s * .085, 1.052, -.705), (s * .08, .985, -.60), (s * .062, .82, -.555), (s * .035, .66, -.542)], .004, 'belt', bend=.05,
           segs=1)
    d.sheet(lambda u, v: (s * (.055 + .055 * u - .020 * v * 1.4), lerp(1.055, .64, v),
                          curve([(0, -.690), (.12, -.622), (.25, -.590), (.55, -.556), (1, -.542)], v)), 1, 6 if LOW else 10, .006,
            'belt', 'belt', flip=s < 0)
d.tube([(-.16, .56, -.555), (0, .62, -.530), (.16, .56, -.555)], .012, 'belt', bend=.1)
d.box((0, .635, -.528), (.055, .055, .015), 'steel', bevel=.006)
# helmet
HC = V((0, 1.185, -.655))


def helmet_warp(dv, p):
    y = dv.y
    x, z = p.x, p.z
    if y < .10 and dv.z > .1:                        # chin bar
        z += .030 * smooth(.10, .9, dv.z) * smooth(.10, -.45, y)
        x *= 1 - .10 * smooth(.2, .9, dv.z) * smooth(0, -.6, y)
    if y < -.55:                                     # flat neck opening
        return (x * 1.10, max(p.y, -.112), z * 1.05 + .008)
    if y > .3 and dv.z < 0:
        z *= 1.05
    return (x, p.y, z)


nu, nv = (20, 12) if LOW else (40, 24)


def in_visor(u, v):
    return abs(u - .5) < .23 and .385 < v < .555


d.ball(HC, (.122, .138, .146), 'paint', nu, nv, start=math.pi, uvfn=lambda u, v: kit.rect_uv('helmet', u, v), warp=helmet_warp,
       keep=lambda u, v: not in_visor(u, v))


def visor_pt(u, v):
    a = lerp(-.245, .245, u) * 2 * math.pi
    th = math.pi * lerp(.375, .57, v)
    dv = V((math.sin(th) * math.sin(a), math.cos(th), math.sin(th) * math.cos(a)))
    p = V((dv.x * .1245, dv.y * .139, dv.z * .1500))
    q = helmet_warp(dv, p)
    return HC + V(q)


d.sheet(visor_pt, 10 if LOW else 22, 3 if LOW else 6, .003, 'visor', 'visor', flip=True)
for s in (1, -1):
    d.lathe([(.017, 0), (.017, .006), (.010, .010), (0, .010)], HC + V((s * .121, .010, .012)), (s, 0, 0), 'black', segs=8 if LOW else 14)
    d.tube([HC + V((s * .118, -.05, -.02)), HC + V((s * .14, -.12, -.06)), HC + V((s * .09, -.17, -.10))], .006, 'black', bend=.03)
# head-and-neck collar, fresh air hose
d.sheet(lambda u, v: (math.sin(lerp(-2.0, 2.0, u)) * (.125 + .02 * v), lerp(1.02, 1.085, v), -.715 - math.cos(lerp(-2.0, 2.0, u)) * .10),
        8 if LOW else 14, 1, .012, 'black', 'black')
d.tube([HC + V((-.06, .06, -.128)), HC + V((-.09, .02, -.17)), HC + V((-.16, -.10, -.17)), (-.22, .90, -.80)], .016, 'black', bend=.06)

# ---------------------------------------------------------------- finish
parts = list(kit.parts.values())
print('AO...')
ao = mk.bake_ao(parts, rays=28 if LOW else 40)


def mud_bias(p, n, mult, part):
    """How much clay sticks here, 0..1. Front and right side get the most, tops of wings the least."""
    if part.startswith('tire'):
        return min(1.0, .62 * mult)
    low = 1 - smooth(.15, .95, p.y)
    front = max(0, n.z) * .55
    right = max(0, -n.x) * .42 + (.12 if p.x < -.1 else 0)
    under = max(0, -n.y) * .20
    behind_front_tire = .45 * math.exp(-((p.z - .55) / .35) ** 2) * smooth(.12, .34, abs(p.x)) * (1 - smooth(.45, .85, p.y))
    ahead_of_rear = .50 * math.exp(-((p.z + .85) / .30) ** 2) * smooth(.12, .30, abs(p.x)) * (1 - smooth(.5, .95, p.y))
    v = .10 + .42 * low + front * (.45 + .55 * low) + right * (.4 + .6 * low) + under + behind_front_tire + ahead_of_rear
    if part.startswith('wing_top'):
        v = .10 + front * .5 + max(0, -n.x) * .16 + .10 * (1 - smooth(1.1, 1.6, p.y))
    if part.startswith('wheel'):
        v = .42 + (.15 if p.x < 0 else 0)
    if part in ('driver', 'steering_wheel'):
        v = .10 + front * .35
    return max(0.0, min(1.0, v * mult))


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
    cols = [(mud_bias(v, n, m[2], p.name), o, m[0], m[1]) for v, n, m, o in zip(p.verts, nrm, p.mat, a)]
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
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_yup=True, export_apply=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE',
                          export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_animations=False)
if '--blend' in argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT).replace('.glb', '.blend'))

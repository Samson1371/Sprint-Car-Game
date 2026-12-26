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
import loose_ends  # noqa: E402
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


TOP_A = math.radians(22)
TOP_C = (1.8300, -.45)           # top wing centre height and z, set so the highest point is 2.40 m
RAIL = -.185                     # slider rails, below the wing's chord line
RAM = -.222                      # slider cylinder, between the rails and lined up with them


def slider_y(z):
    return TOP_C[0] + RAIL / math.cos(TOP_A) - math.tan(TOP_A) * (z - TOP_C[1])


def from_wing(x, y, z):
    """A point given on the top wing's own axes, in car coordinates."""
    c, sn = math.cos(TOP_A), math.sin(TOP_A)
    return V((x, TOP_C[0] + y * c - z * sn, TOP_C[1] + y * sn + z * c))


def rear_brace(s):
    return [(s * .25, 1.33, -.80), (s * .24, .92, -1.16), (s * .24, rail_y(-1.28), -1.29)]


def frame_side(s):
    f.tube([(s * rail_x(z), low_y(z), z) for z in (-1.30, -0.80, 0.1, 0.9, 1.32)], T, bend=.12)
    f.tube([(s * rail_x(z), rail_y(z), z) for z in (-1.30, -0.85, 0.08, 0.95, 1.32)], T, bend=.12)
    # cage: front post, halo and rear post are one bent tube
    f.tube([(s * .30, rail_y(.08), .08), (s * .285, 1.02, -.03), (s * .25, 1.385, -.24), (s * .25, 1.40, -.80),
            (s * .285, rail_y(-.88), -.90)], T + .001, bend=.10)
    # rear brace and tank support
    f.tube(rear_brace(s), t2, bend=.12)
    # engine down tube, cage to front torsion housing
    f.tube([(s * .286, 1.00, -.02), (s * .245, .80, .60), (s * .22, .56, 1.20)], t2, bend=.2)
    # uprights and diagonals
    for z in (-1.28, -.86, -.35, .10, .49, .86, 1.28):
        f.tube([(s * rail_x(z), low_y(z), z), (s * rail_x(z), rail_y(z), z)], t2, segs=0)
    for a, b in ((-.86, -.35), (.10, -.35), (.86, .42), (1.28, .90), (-1.28, -.90)):
        f.tube([(s * rail_x(a), low_y(a), a), (s * rail_x(b), rail_y(b), b)], t2, segs=0)
    # cage side brace, shoulder bar
    f.tube([(s * .262, 1.18, -.845), (s * .30, .74, -.42)], t2, segs=0)
    # wing trees
    for z in (-.32, -.72):                                              # posts and slider blocks
        f.tube([(s * .25, 1.40, z), (s * .25, slider_y(z) - .02, z)], .0125, 'steel', segs=0)
        f.box((s * .25, slider_y(z) - .010, z), (.045, .034, .07), 'alu', rx(TOP_A), bevel=.005)
    f.tube([(s * .25, 1.40, -.36), (s * .25, slider_y(-.72) - .045, -.72)], .009, 'steel', segs=0)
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
# foam padding on the cage beside and behind the helmet, held on with ties
both(lambda s: f.tube([(s * .250, 1.392, -.34), (s * .250, 1.398, -.75)], .032, 'seat', segs=0))
f.tube([(-.17, 1.402, -.80), (.17, 1.402, -.80)], .030, 'seat', segs=0)
if not LOW:
    for z in (-.40, -.545, -.69):
        both(lambda s: f.tube([(s * .250, 1.395, z - .003), (s * .250, 1.395, z + .003)], .0332, 'black', segs=0))
# belly pan
f.sheet(lambda u, v: (lerp(-1, 1, u) * rail_x(lerp(-.95, .15, v)), low_y(lerp(-.95, .15, v)) - .018, lerp(-.95, .15, v)), 2, 6, .004, 'alu_dull', 'alu_dull')
# torsion tubes, arms, radius rods, shocks
for z, y, w in ((1.26, .47, .33), (1.33, .47, .33), (-.76, .47, .36), (-.70, .47, .36)):
    f.tube([(-w, y, z), (w, y, z)], .024, 'frame', segs=0)
    both(lambda s: f.tube([(s * w, y, z), (s * (w + .03), y, z)], .029, 'alu', segs=0))
both(lambda s: f.tube([(s * .355, .47, 1.33 if s > 0 else 1.26), (s * .40, .43, 1.18), (s * .42, .379, 1.12)], .013, 'alu'))
both(lambda s: f.tube([(s * .385, .47, -.76 if s > 0 else -.70), (s * .42, .40, -.96), (s * .43, axle_y(s * .43) - .05, -1.06)],
                      .015, 'alu'))


def rods(s):
    for y0, y1 in ((.41, .394), (.23, .294)):
        f.tube([(s * rail_x(.49), y0, .49), (s * .455, y1, 1.08)], .0125, 'alu', segs=0)
    for y0, y1 in ((.50, .10), (.26, -.10)):
        f.tube([(s * rail_x(-.35), y0, -.35), (s * .455, axle_y(s * .455) + y1, -1.09)], .0125, 'alu', segs=0)
    # front shock
    top, low = V((s * .265, .690, 1.215)), V((s * .455, .372, 1.150))
    f.tube([top.lerp(low, .07), top.lerp(low, .60)], .0215, 'gold', segs=0)
    for a, b, r, m in ((.03, .10, .0245, 'alu'), (.555, .615, .0245, 'alu'), (.615, .635, .013, 'black'), (.925, .965, .015, 'alu')):
        f.tube([top.lerp(low, a), top.lerp(low, b)], r, m, segs=0)
    # gas canister behind the body, its hose and the adjuster knob
    away = V((-s * .012, .004, -.046))
    f.tube([top.lerp(low, .12) + away, top.lerp(low, .46) + away], .0155, 'alu', segs=0)
    f.tube([top.lerp(low, .10) + away, top.lerp(low, .13) + away], .0165, 'black', segs=0)
    f.tube([top.lerp(low, .10) + away, top + away * .7 + V((0, .018, 0)), top.lerp(low, .05)], .0055, 'cable', bend=.02)
    f.tube([top.lerp(low, .955), top.lerp(low, .955) + V((0, 0, .030))], .0085, 'anod_red', segs=0)
    for a in (.20, .42):
        f.tube([top.lerp(low, a) + away * .5, top.lerp(low, a + .025) + away * .5], .026, 'black', segs=0)
    f.tube([top.lerp(low, .60), low], .0095, 'chrome', segs=0)
    for q in (top, low):
        f.tube([q - V((0, 0, .022)), q + V((0, 0, .022))], .017, 'alu', segs=0)
    f.tube([(s * rail_x(1.28), rail_y(1.28), 1.28), top + V((0, .012, 0))], .0125, 'frame', segs=0)       # shock mount
    f.tube([top + V((0, .012, 0)), (s * .243, .60, 1.02)], .0125, 'frame', segs=0)
    # rear shock
    f.tube([(s * .33, .83, -1.00), (s * .42, .60, -1.03)], .0215, 'gold', segs=0)
    f.tube([(s * .331, .827, -1.00), (s * .339, .807, -1.003)], .0245, 'alu', segs=0)
    f.tube([(s * .413, .618, -1.028), (s * .421, .597, -1.030)], .0245, 'alu', segs=0)
    f.tube([(s * .340, .800, -1.050), (s * .385, .685, -1.065)], .0155, 'alu', segs=0)
    f.tube([(s * .42, .60, -1.03), (s * .46, axle_y(s * .46), -1.05)], .009, 'chrome', segs=0)
    body, foot, away = V((s * .33, .83, -1.00)), V((s * .42, .60, -1.03)), V((0, 0, -.0225))
    for a in (.14, .46):                                                # clamps that hold the gas canister to the body
        f.tube([body.lerp(foot, a) + away, body.lerp(foot, a + .07) + away], .030, 'black', segs=0)
    f.tube([(s * .33, .835, -1.00), (s * .278, .835, -.881)], t2, segs=0)       # its mount, off the cage's back post


both(rods)
# Jacob's ladder, left rear
f.box((.40, .52, -1.13), (.012, .012, .16), 'alu', rx(.5))
f.tube([(rail_x(-1.13), rail_y(-1.13), -1.13), (.45, .56, -1.10), (.45, .44, -1.10), (rail_x(-1.13), rail_y(-1.13), -1.13)], .009, 'alu', segs=0)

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
        f.tube([(s * .25, .56, z), (s * .31, .60, z - .02), (s * .27, .70, z - .07), (s * .13, .72, .24), (s * .035, .78, .215)], .0055, 'anod_red',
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
f.tube([(-.32, .60, .215), (-.262, .60, .13)], .012, 'steel', segs=0)
f.tube([(-.392, .52, .215), (-.36, .44, .27), (-.24, .30, .40), (-.20, .33, .45)], .015, 'cable', bend=.06)
f.tube([(-.36, .80, .25), (-.33, .86, .34), (-.27, .74, .44), (-.24, .50, .52), (-.21, .33, .56)], .013, 'cable', bend=.07)
f.tube([(-.392, .86, .215), (-.392, .89, .20), (-.33, .90, .12), (-rail_x(.10), rail_y(.10), .10)], .009, 'cable', bend=.04)
f.tube([(-.10, .735, .29), (-.10, .735, .69)], .009, 'anod_blue', segs=0)
f.tube([(.10, .735, .29), (.10, .735, .69)], .009, 'anod_blue', segs=0)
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
f.tube([(-.16, .44, .98), (-.18, .36, .90), (-.12, .34, .76)], .019, 'hose', bend=.05)
f.tube([(.20, .28, .60), (.32, .30, .40), (.31, .40, -.05), (rail_x(-.35), .40, -.35)], .010, 'cable', bend=.10)
f.tube([(-.20, .30, .50), (-.31, .30, .30), (-.30, .34, -.20), (-.25, .40, -.90), (-.19, .52, -1.03)], .009, 'cable', bend=.10)
f.tube([(-.10, .735, .30), (-.20, .72, .16), (-.27, .60, .02), (-.27, .42, -.80), (-.18, .50, -1.0)], .008, 'cable', bend=.08)
# firewall and dash
def firewall_pt(u, v):    # narrower where the hood wraps over it
    y = lerp(.22, .935 - .075 * smooth(.5, 1, abs(u - .5) * 2), v)
    return (lerp(-1, 1, u) * lerp(.275, .226, smooth(.66, .76, y)), y, .13)


f.sheet(firewall_pt, 6 if LOW else 12, 6 if LOW else 10, .004, 'alu_dull', 'alu_dull')
def dash_pt(u, v):        # its top corners are cut round to sit inside the hood
    x = lerp(-.236, .236, u)
    y = lerp(.80, .960 - .095 * smooth(.45, 1, abs(x) / .236), v)
    return (x, y, lerp(.035, .055, (y - .80) / .165))


f.sheet(dash_pt, 6 if LOW else 14, 2, .004, 'black', 'black',
        back_uv=lambda u, v: kit.rect_uv('gauges', .5 - dash_pt(u, v)[0] / .524, 1 - (dash_pt(u, v)[1] - .80) / .165))
for x in (.126, -.026, -.157):
    f.lathe([(.040, 0), (.040, .022), (.034, .026), (.033, .018)], (x, .885, .042), (0, 0, -1), 'chrome', segs=10 if LOW else 24)
# dash switches under the gauges, brake balance knob, and the gear lever by the driver's left knee
for k, x in enumerate((-.09, -.055, .055, .09)):
    f.lathe([(.008, 0), (.008, .004), (0, .005)], (x, .826, .036), (0, 0, -1), 'chrome', segs=8)
    f.tube([(x, .826, .034), (x, .836 if k % 2 else .818, .016)], .0032, 'chrome', segs=0, free=True)
f.lathe([(.012, 0), (.012, .016), (0, .018)], (-.20, .826, .036), (0, 0, -1), 'anod_red', segs=8 if LOW else 14)
f.tube([(.205, .160, -.14), (.215, .52, -.20), (.205, .665, -.245)], .0075, 'steel', bend=.06)
f.ball((.205, .675, -.248), .019, 'black', 8 if LOW else 12, 6 if LOW else 8)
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
    f.sheet(lambda u, v: (s * lerp(.180, .192, u), lerp(1.08, lerp(1.27, 1.15, smooth(.1, 1, u)), v), lerp(-.84, -.70, u)), 4, 2, .032, 'seat', 'seat')
f.box((0, 1.20, -.86), (.37, .20, .035), 'seat', bevel=.012)
# fire bottle
f.tube([(-.20, .202, -.20), (-.20, .206, -.42)], .042, 'anod_red', segs=0)
# rock screen: thin upright wires on two cross bars
n = 7 if LOW else 13
for k in range(n):
    x = lerp(-.235, .235, k / (n - 1))
    f.tube([(x, 1.00, -.012), (x * .97, 1.385, -.235)], .0016 if LOW else .0012, 'steel', segs=0, sides=3 if LOW else 5)
for y in (1.12, 1.26):
    z = lerp(-.005, -.235, (y - 1.0) / .39)
    f.tube([(-.268 + (y - 1.02) * .06, y, z), (.268 - (y - 1.02) * .06, y, z)], .0032, 'steel', segs=0)
# steering box, pitman arm and the drag link that runs down the left side
f.box((.255, .70, -.02), (.09, .09, .13), 'mag', bevel=.012)
f.tube([(0, .846, .012), (.255, .73, -.03)], .010, 'steel', segs=0)        # cross shaft from the column
f.ball((0, .846, .012), .017, 'steel', 8, 6)
f.tube([(.30, .70, -.02), (.392, .70, -.02)], .015, 'steel', segs=0)
f.box((.392, .635, -.01), (.014, .17, .035), 'alu', bevel=.004)
f.tube([(.399, .565, .0), (.46, .43, .985)], .0125, 'alu', segs=0)
f.ball((.399, .565, .0), .018, 'steel', 6, 4)
f.ball((.46, .43, .985), .018, 'steel', 6, 4)
# wing slider ram
# It pushes from a bar across the two rear posts to a bracket under the wing.
ram_z = -.205
bar = from_wing(0, RAM, ram_z)
f.tube([(-.25, bar.y, bar.z), (.25, bar.y, bar.z)], .0125, 'steel', segs=0)
f.box(bar, (.036, .040, .044), 'alu', rx(TOP_A), bevel=.004)
f.tube([from_wing(0, RAM, ram_z + .015), from_wing(0, RAM, .06)], .020, 'alu', segs=0)
for z in (ram_z + .035, .05):
    f.tube([from_wing(0, RAM, z - .010), from_wing(0, RAM, z + .010)], .024, 'black', segs=0)
f.tube([from_wing(0, RAM, .05), from_wing(0, RAM, .235)], .009, 'chrome', segs=0)
for k, z in enumerate((ram_z + .035, .05)):         # its two hoses, down the left rear post and the cage
    d = .012 * k
    f.tube([from_wing(.018, RAM, z), from_wing(.055, RAM - .012, z - .02), (.20, bar.y - .022 - d, bar.z - .012), (.232 - d, 1.56, -.752 - d), (.226 - d, 1.37, -.830 - d),
            (.268 - d / 2, 1.05, -.885 - d), (.288, .80, -.70 - d), (rail_x(-.70 - d), rail_y(-.70 - d), -.70 - d)], .006, 'cable', bend=.05)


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
    ring = [q.y for q in tank_ring(c.z)]
    # Side or top goes by height round the ring, so the paint changes along one straight row of faces.
    level = (2 * c.y - max(ring) - min(ring)) / (max(ring) - min(ring))
    if abs(level) < .77 and nn.z > -.8:
        if c.x > 0:
            return kit.rect_uv('tank_l', (-.93 - p.z) / .89, vv)
        return kit.rect_uv('tank_r', 1 - (-.93 - p.z) / .89, vv)
    if nn.y > -.2:
        return kit.rect_uv('tank_top', .5 - p.x / .56, (-.93 - p.z) / .72 if nn.y > .5 else .82 + (.8 - p.y) * .5)
    return kit.swatch['paint_in']['uv']


zs = (-.95, -1.05, -1.2, -1.35, -1.5, -1.62, -1.72, -1.77, -1.80) if not LOW else (-.95, -1.15, -1.4, -1.6, -1.74, -1.80)
f.loft([tank_ring(z) for z in zs], 'paint', tank_uv)
f.lathe([(.045, 0), (.045, .02), (.036, .028), (0, .028)], (.11, .925, -1.28), (.12, 1, -.18), 'alu', segs=10 if LOW else 20)
f.tube([(-.12, .955, -1.02), (-.12, 1.03, -1.05), (-.12, 1.03, -1.12)], .009, 'steel', bend=.03, free=True)      # tank vent



def in_tank(p):
    ring, hit = tank_ring(p.z), False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a.y > p.y) != (b.y > p.y) and p.x < a.x + (b.x - a.x) * (p.y - a.y) / (b.y - a.y):
            hit = not hit
    return hit


def brace_flange(s):
    """A bolted collar where the cage's rear brace goes down into the tail tank."""
    bar = mk.fillet_path(rear_brace(s), .12, 8)
    at, a, b = next((a.lerp(b, k / 40), a, b) for a, b in zip(bar, bar[1:]) for k in range(41) if in_tank(a.lerp(b, k / 40)))
    f.lathe([(.012, -.006), (.036, -.006), (.036, .008), (.022, .014), (.022, .026), (.012, .026)], at, a - b, 'black', segs=8 if LOW else 18)


both(brace_flange)

# ---------------------------------------------------------------- hood
HX = .24
hood = kit.part('hood', (0, .52, 1.36))


def hood_top(z):
    return curve([(.02, .992), (.30, .925), (.70, .82), (1.05, .69), (1.28, .585), (1.38, .515), (1.42, .47)], z)


def hood_pt(u, v):
    z = lerp(.02, 1.42, v ** .85)
    y = hood_top(z)
    w = curve([(.02, .272), (.5, .250), (1.0, .232), (1.30, .215), (1.42, .17)], z)
    low = curve([(.02, .79), (.5, .715), (.95, .56), (1.20, .475), (1.42, .425)], z)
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
    # headrest panel: a thin pointed sheet from the top of the side panel up the cage's back post
    def fin(u, v):
        front, back = lerp(-.60, -.835, v ** .8), lerp(-.925, -.880, v)
        z = lerp(front, back, u)
        base = curve([(-.92, .995), (-.70, .980), (-.42, .86 + tall)], z)
        return (s * (lerp(.338, .276, v) + .006 * math.sin(math.pi * u) * (1 - v)), lerp(base, lerp(1.315, 1.345, u), v), z)

    def fin_uv(u, v):
        return kit.rect_uv('panel_l' if s > 0 else 'panel_r', lerp(.80, .97, u) if s > 0 else 1 - lerp(.80, .97, u), lerp(.62, .10, v))
    p.sheet(fin, 3 if LOW else 6, 4 if LOW else 8, .003, 'paint', 'paint_in', fin_uv, flip=s < 0)
    loop = [fin(0, i / 8) for i in range(9)] + [fin(1, 1 - i / 4) for i in range(5)]
    p.tube(loop, .0045, 'accent', segs=0, sides=4 if LOW else 6)
    if not LOW:
        for u, v in ((.16, .10), (.90, .10), (.88, .52), (.80, .92)):
            p.lathe([(.008, 0), (.008, .004), (0, .005)], fin(u, v), (s, 0, 0), 'bolt', segs=8)


both(side_panel)


# ---------------------------------------------------------------- wings
def wing_frame(center, attack):
    """Local wing axes: x left, y off the chord line, z forward. Positive attack drops the nose."""
    return Matrix.Translation(V(center)) @ Matrix.Rotation(attack, 4, 'X')


EDGE = .005
wt = kit.part('wing_top', (0, 1.630, -.45))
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


wt_skin, wt_belly = foil(wt, .76, 1.52, .165, .14, .022, .05, 'foil_top', 'foil_under', 6 if LOW else 20, .038, DENTS)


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
    # four braces a side above the wing, from the top skin out to just under the board's top edge
    for z, foot_z in ((.825, .690), (.366, .366), (-.275, -.275), (-.825, -.680)):
        t = .5 - foot_z / 1.52
        foot = V((s * .56, wt_skin(t) + DENTS * min(1, t * 6) * dent(s * .56, foot_z, .006, 3), foot_z))
        head = V((s * .757, .196, z))
        way = (head - foot).normalized()
        wt.tube([foot + way * .003, head], .009, 'alu', segs=0)
        wt.box(foot + V((-s * .012, .0015, 0)), (.066, .004, .034), 'alu')
        wt.box(head + V((s * .004, -.012, 0)), (.004, .060, .034), 'alu')
        if not LOW:
            for q in (-.036, .013):                                     # rivets
                wt.lathe([(.0045, 0), (.0045, .002), (0, .004)], foot + V((s * q, .003, 0)), (0, 1, 0), 'bolt', segs=6)
            for q in (-.034, .012):
                wt.lathe([(.0045, 0), (.0045, .002), (0, .004)], head + V((s * .002, q, 0)), (-s, 0, 0), 'bolt', segs=6)
    # rods below, from belly to board
    for z in (.42, -.05, -.52):
        foot = V((s * .47, wt_belly(.5 - z / 1.52) + .006, z))
        wt.tube([foot, (s * .760, -.42, z)], .0085, 'steel', segs=0)
        wt.box(foot + V((s * .010, -.009, 0)), (.050, .004, .034), 'alu')
    # slider rails, hung off the belly on brackets
    wt.box((s * .25, RAIL + .014, -.06), (.026, .022, .92), 'alu', bevel=.004)
    for z in (.36, .10, -.18, -.46):
        wt.box((s * .25, RAIL + .045, z), (.006, .055, .05), 'alu')
wt.box((0, RAM + .034, .235), (.05, .096, .02), 'alu', bevel=.003)      # where the cylinder's rod pins on

FW_C = (0, .725, 1.255)
wf = kit.part('wing_front', (0, .66, 1.255))
wf.xform = wing_frame(FW_C, math.radians(13))
_, fw_belly = foil(wf, .455, .61, .085, .08, .012, .02, 'fw_top', 'foil_under', 4 if LOW else 10, .030, DENTS * .5)
for s in (1, -1):
    # 0.66 m boards. With the edge trim they stop 0.021 m past the wing's front edge
    board(wf, s, .459, .314, -.346, .11, -.19, .09, ('fsb_l', 'fsb_l') if s > 0 else ('fsb_r', 'fsb_r'), 7 if LOW else 14, 2 if LOW else 5,
          DENTS * .5)
    # mounts: the front pair clamps to the torsion tube, the rear pair to the shock mount
    for back, foot in ((.10, V((s * .262, .470, 1.33))), (-.13, V((s * .253, .650, 1.115)))):
        foot = wf.xform.inverted() @ foot
        wf.tube([(foot.x, fw_belly(.5 - back / .61) + .012, back), foot], .009, 'steel', segs=0)
        wf.box(foot, (.030, .058 if back > 0 else .036, .058 if back > 0 else .036), 'alu', bevel=.005)

# ---------------------------------------------------------------- bumpers and nerf bars
BAR, STAY = .0130, .0098      # thin bent stainless tube
bf = kit.part('bumper_front', (0, .36, 1.36))
bf.tube([(.21, .43, 1.30), (.205, .43, 1.606), (-.205, .43, 1.606), (-.21, .43, 1.30)], BAR, 'chrome', bend=.09)
bf.tube([(.22, .20, 1.31), (.205, .245, 1.606), (-.205, .245, 1.606), (-.22, .20, 1.31)], BAR, 'chrome', bend=.09)
both(lambda s: bf.tube([(s * .10, .43, 1.606), (s * .10, .245, 1.606)], STAY, 'chrome', segs=0))

br = kit.part('bumper_rear', (0, .52, -1.32))
br.tube([(.270, .374, -1.49), (.306, .60, -1.54), (.265, .60, -1.886), (-.265, .60, -1.886), (-.306, .60, -1.54), (-.270, .374, -1.49)], BAR,
        'chrome', bend=.08)                                           # the top hoop stands on the lower bar, clear of the tank
br.tube([(.245, .33, -1.28), (.27, .37, -1.50), (.24, .42, -1.886), (-.24, .42, -1.886), (-.27, .37, -1.50), (-.245, .33, -1.28)], BAR,
        'chrome', bend=.12)
both(lambda s: br.tube([(s * .17, .42, -1.886), (s * .17, .60, -1.886)], STAY, 'chrome', segs=0))


def nerf(s):
    # One bent bar: out from the lower rail, back and up in front of the rear tire, and in to an upright. Two stays.
    n = kit.part('nerf_left' if s > 0 else 'nerf_right', (s * .31, .27, .50))
    o = .606 if s > 0 else .686
    n.tube([(s * rail_x(.50), low_y(.50), .50), (s * (o - .03), .275, .16), (s * o, .36, -.46), (s * rail_x(-.35), .53, -.35)], BAR,
           'chrome', bend=.13)
    stay = (s * (o - .012), .325, -.21)
    n.tube([(s * rail_x(-.40), low_y(-.40), -.40), stay], STAY, 'chrome', segs=0)
    n.tube([(s * rail_x(.10), .60, .10), stay], STAY, 'chrome', segs=0)
    for y, z in ((.500, -.372), (.565, .063)):                          # collars where the two bars pass through the side panel
        n.lathe([(.012, -.004), (.027, -.004), (.027, .004), (.012, .007)], (s * .344 if z < 0 else s * .338, y, z), (s, 0, 0), 'alu',
                segs=8 if LOW else 16)


both(nerf)

# ---------------------------------------------------------------- axles
af = kit.part('axle_front', (0, FR_Y, 1.10))
af.tube([(-.51, FR_Y, 1.10), (.51, FR_Y, 1.10)], .0335, 'chrome', segs=0, sides=8 if LOW else 18)
for s in (1, -1):
    af.tube([(s * .515, .262, 1.10), (s * .505, .426, 1.095)], .020, 'alu', segs=0)                     # kingpin
    af.box((s * .54, FR_Y, 1.10), (.05, .10, .075), 'alu', bevel=.012)
    af.tube([(s * .55, FR_Y, 1.10), (s * .62, FR_Y, 1.10)], .022, 'steel', segs=0)
    af.box((s * .455, FR_Y, 1.10), (.024, .16, .085), 'alu', bevel=.006)                                  # radius rod and shock bracket
    af.tube([(s * .455, .372, 1.125), (s * .455, .372, 1.165)], .012, 'bolt', segs=0)
    # steering arm: a flat plate reaching forward from the kingpin to the tie rod
    af.tube([(s * .512, .276, 1.11), (s * .492, .272, 1.255)], .0165, 'alu', segs=0)
    af.ball((s * .490, .272, 1.262), .021, 'chrome', 8, 6)
    af.tube([(s * .490, .272, 1.262), (s * .425, .272, 1.262)], .0115, 'steel', segs=0)
af.tube([(-.43, .272, 1.262), (.43, .272, 1.262)], .0165, 'alu', segs=0)                             # tie rod
af.tube([(.515, .400, 1.09), (.46, .43, .985)], .014, 'alu', segs=0)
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
    rw = W * (.868 if rear else .77) / 2          # half rim width
    rr = .1905                                   # 15 inch wheel
    dish = {'rr': -.045, 'rl': -.035, 'fl': -.028, 'fr': -.028}[key]     # where the centre sits, + is outboard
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
    # outer ring and its bolts, all the way round the rim
    o = rw + .001
    w.lathe([(rr + .028, o - .010), (rr + .028, o + .010), (rr + .022, o + .014), (rr + .002, o + .014), (rr - .004, o + .008),
             (rr - .004, o - .008)], hub, ax, 'beadlock')
    nb = (12 if rear else 10) if LOW else (24 if rear else 20)
    for k in range(nb):
        a = 2 * math.pi * k / nb
        c = V(hub) + V((s * (o + .013), (rr + .012) * math.cos(a), (rr + .012) * math.sin(a)))
        w.lathe([(.0092, 0), (.0092, .007), (.004, .009), (0, .009)], c, ax, 'bolt', segs=5 if LOW else 6)
    tire(key, s, rear, R, W, hub, ax, rw, rr)


def tire(key, s, rear, R, W, hub, ax, rw, rr):
    """A smooth carcass. The worn, shallow tread is in the tire picture; the squat and wrinkles are added when it is drawn."""
    t = kit.part('tire_' + key, hub)
    h = W / 2
    side = R - rr
    crown = .011 if rear else .005               # how much lower the tread's edge is than its middle
    # (radius, offset), inner bead to outer bead. A round-shouldered balloon, widest half way up the sidewall.
    half = [(rr + .016, rw - .012), (rr + .030, rw + .001), (rr + side * .26, h * .955), (rr + side * .42, h * .993), (rr + side * .56, h),
            (rr + side * .72, h * .982), (rr + side * .85, h * .938), (R - crown - side * .055, h * .885), (R - crown, h * .815), (R - crown * .30, h * .45), (R, 0)]
    edge = 8                                     # the ring where tread meets sidewall
    if LOW:
        keep = (0, 1, 2, 4, 5, 6, 8, 10)
        half, edge = [half[i] for i in keep], keep.index(edge)
    prof = [(r, -o) for r, o in half] + [(r, o) for r, o in half[:-1]][::-1]
    # v across the picture: bead to shoulder is the sidewall band, shoulder to shoulder the tread band
    lo = .215 if rear else .285
    run = [0]
    for (r0, o0), (r1, o1) in zip(prof, prof[1:]):
        run.append(run[-1] + math.hypot(r1 - r0, o1 - o0))
    a, b, total = run[edge], run[-1 - edge], run[-1]

    def across(d):
        v = d / a * lo if d < a else lo + (d - a) / (b - a) * (1 - 2 * lo) if d < b else 1 - (total - d) / (total - b) * lo
        return min(.997, max(.003, v)) * .5 + (.5 if rear else 0)
    segs = 60 if LOW else 108
    if not rear:
        segs = 40 if LOW else 72
    A, up = V(ax), V((0, 1, 0))
    sd = A.cross(up)
    look = (.9, 1.0 if s < 0 else 0.0, 1.0)      # the metalness slot says which side of the car, so the tread leans the right way
    rings = []
    for (r, o) in prof:
        rings.append([t._v(V(hub) + A * o + (up * math.cos(2 * math.pi * i / segs) + sd * math.sin(2 * math.pi * i / segs)) * r, look) for i in range(segs)])
    for p in range(len(prof) - 1):
        # glTF counts v from the top of the picture, Blender from the bottom
        v0, v1 = across(run[p]), across(run[p + 1])
        for i in range(segs):
            i2 = (i + 1) % segs
            u0, u1 = i / segs, (i + 1) / segs
            t._f((rings[p][i], rings[p][i2], rings[p + 1][i2], rings[p + 1][i]), [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


for key in ('fl', 'fr', 'rl', 'rr'):
    wheel(key)

# ---------------------------------------------------------------- steering wheel
SW_C = V((0, .905, -.14))
sw_ax = V((0, .40, -1)).normalized()
st = kit.part('steering_wheel', SW_C)
sx, sy = V((1, 0, 0)), sw_ax.cross(V((1, 0, 0)))
ring = [SW_C + sw_ax * .035 + (sx * math.cos(a) + sy * math.sin(a)) * .165 for a in [2 * math.pi * i / 32 for i in range(32)]]
st.tube(ring, .0122, 'seat', closed=True, sides=8 if LOW else 12)
for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):
    d = sx * math.cos(a) + sy * math.sin(a)
    # flat spokes: two thin rails side by side
    flat = d.cross(sw_ax) * .0085
    for q in (flat, -flat):
        st.tube([SW_C + q + d * .03, SW_C + q * .9 + d * .10 + sw_ax * .012, SW_C + q * .8 + d * .160 + sw_ax * .034], .0072, 'alu', bend=.05)
st.lathe([(.052, -.004), (.052, .010), (.044, .030), (.018, .036), (0, .036)], SW_C, sw_ax, 'seat', segs=10 if LOW else 24)
# quick-release: the collar the driver pulls to take the wheel off
st.lathe([(.010, -.053), (.030, -.050), (.030, -.036), (.024, -.032), (.024, -.004)], SW_C, sw_ax, 'anod_red', segs=10 if LOW else 20)
for s in (1, -1):    # wing slider buttons, by the thumbs
    q = SW_C + sx * (s * .092) - sy * .052 + sw_ax * .020
    st.tube([q - sw_ax * .010, q + sw_ax * .004], .012, 'black', segs=0)
    st.tube([q + sw_ax * .003, q + sw_ax * .010], .0075, 'anod_red' if s > 0 else 'anod_blue', segs=0)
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
                                 (.90, .200, .120, -.695), (.965, .188, .108, -.70), (1.015, .135, .088, -.70), (1.05, .066, .066, -.685), (1.09, .060, .060, -.67))],
       'suit', chest_uv)
for s in (1, -1):
    # shoulder and upper arm, then the forearm with a cuff, elbows out
    d.limb([(s * .150, .945, -.700), (s * .222, .915, -.655), (s * .268, .835, -.560), (s * .278, .800, -.465)], [.070, .073, .060, .054], 'suit', 12, folds=.05)
    d.limb([(s * .282, .808, -.500), (s * .270, .822, -.420), (s * .222, .880, -.300), (s * .182, .918, -.232)], [.053, .054, .047, .041], 'suit', 12, folds=.06)
    d.limb([(s * .190, .911, -.244), (s * .174, .926, -.218)], [.044, .043], 'suit2', 12)
    d.limb([(s * .238, .905, -.640), (s * .254, .875, -.605)], [.0785, .0755], 'suit2', 12)
    # glove wrapped on the rim: back of the hand, four fingers over the top, thumb inside
    d.limb([(s * .176, .924, -.222), (s * .166, .945, -.188), (s * .160, .955, -.165)], [.040, .045, .036], 'glove', 10)
    for k in range(4):
        y = .905 + k * .021
        d.limb([(s * (.176 - k * .003), y + .018, -.172), (s * (.170 - k * .003), y + .014, -.128), (s * (.150 - k * .003), y + .002, -.120), (s * (.138 - k * .003), y - .002, -.146)],
               [.0125, .0125, .0118, .010], 'glove', 7)
    d.limb([(s * .155, .930, -.200), (s * .132, .945, -.182), (s * .124, .962, -.160)], [.017, .015, .011], 'glove', 7)
    d.limb([(s * .10, .44, -.60), (s * .135, .52, -.40), (s * .13, .57, -.22), (s * .11, .44, .0), (s * .10, .31, .08)],
           [.088, .080, .062, .050, .042], 'suit', 10, folds=.05)
    d.box((s * .10, .30, .095), (.075, .15, .05), 'shoe', bevel=.015)
    # arm restraint: a cuff round the forearm and a strap down to the buckle
    d.limb([(s * .238, .862, -.338), (s * .224, .879, -.304)], [.0525, .0510], 'belt', 12)
    d.sheet(lambda u, v, s=s: (s * lerp(.205, .022, v) + (u - .5) * .006, curve([(0, .838), (.35, .700), (1, .640)], v) + (u - .5) * .024,
                               curve([(0, -.330), (.5, -.455), (1, -.512)], v)), 1, 8, .003, 'belt', 'belt')
    # shoulder belts: wide webbing from behind the seat, over the collar, down to the buckle
    def strap(u, v, s=s):
        y = lerp(1.050, .640, v)
        z = curve([(0, -.745), (.05, -.690), (.13, -.628), (.25, -.588), (.55, -.553), (1, -.536)], v)
        return (s * (lerp(.088, .030, v ** 1.2) + (u - .5) * .058), y + .012 * math.sin(min(1, v * 5) * math.pi), z)
    d.sheet(strap, 2, 8 if LOW else 16, .005, 'belt', 'belt', flip=s < 0)
    d.box(V(strap(.5, .46)) + V((0, 0, .008)), (.066, .036, .010), 'chrome', rx(-.08), bevel=.003)
    # lap and leg belts
    d.sheet(lambda u, v: (s * lerp(.195, .028, v), lerp(.545, .632, v) + (u - .5) * .050, curve([(0, -.625), (.3, -.548), (.7, -.528), (1, -.528)], v)), 1, 6, .005, 'belt', 'belt', flip=s > 0)
    d.tube([(s * .10, .47, -.55), (s * .05, .56, -.515), (s * .012, .628, -.528)], .010, 'belt', bend=.05)
d.lathe([(.036, 0), (.036, .012), (.026, .018), (0, .019)], (0, .635, -.528), (0, .1, 1), 'chrome', segs=10 if LOW else 20)
d.box((0, .635, -.506), (.052, .013, .006), 'anod_red', bevel=.002)
# helmet
HC = V((0, 1.200, -.640))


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
# tear-offs: a stack of clear films on the visor, their tabs folded out at the left post, and the black strip across the top
d.sheet(lambda u, v: HC + (V(visor_pt(u, v * .17)) - HC) * 1.012, 10 if LOW else 22, 1, .001, 'black', 'black', flip=True)
for k in range(3):
    q = HC + (V(visor_pt(.985, .46 + .07 * k)) - HC) * 1.02
    d.box(q + V((.004, 0, -.006 - .003 * k)), (.003, .016, .030), 'head', rz(.12 * (k - 1)), bevel=.001)
for s in (1, -1):
    d.lathe([(.017, 0), (.017, .006), (.010, .010), (0, .010)], HC + V((s * .121, .010, .012)), (s, 0, 0), 'black', segs=8 if LOW else 14)
    d.tube([HC + V((s * .118, -.05, -.02)), HC + V((s * .14, -.12, -.06)), HC + V((s * .09, -.17, -.10))], .006, 'black', bend=.03)
# dark head sock at the neck and a thick foam collar round it
d.lathe([(.064, 0), (.067, .03), (.066, .085)], (0, 1.022, -.682), (0, 1, .10), 'black', segs=12 if LOW else 22)
d.tube([(.098 * math.sin(a), 1.043 + .012 * math.cos(a), -.676 + .092 * math.cos(a)) for a in [2 * math.pi * i / 16 for i in range(16)]], .030, 'seat',
       closed=True, sides=7 if LOW else 12)
# head-and-neck collar, fresh air hose
d.sheet(lambda u, v: (math.sin(lerp(-2.0, 2.0, u)) * (.125 + .02 * v), lerp(1.02, 1.085, v), -.715 - math.cos(lerp(-2.0, 2.0, u)) * .10),
        8 if LOW else 14, 1, .012, 'black', 'black')
d.tube([HC + V((-.06, .06, -.128)), HC + V((-.09, .02, -.17)), HC + V((-.16, -.10, -.17)), (-.22, .90, -.80)], .016, 'black', bend=.06)

# ---------------------------------------------------------------- finish
parts = list(kit.parts.values())
loose = loose_ends.report(parts, '--check' in argv)
if '--check' in argv:
    sys.exit(0)
if loose:
    sys.exit('A bar ends in open air. Nothing was exported.')
print('AO...')
ao = mk.bake_ao(parts, rays=28 if LOW else 40)


def mud_bias(p, n, mult, part):
    """How much clay lands here, 0..1. The tires throw it back and up: thick behind each wheel and low on the panels,
    thin on the wings, next to nothing up high."""
    if part.startswith('tire'):
        return .9
    side = smooth(.10, .30, abs(p.x))
    low = 1 - smooth(.16, .72, p.y)
    high = 1 - smooth(.62, 1.15, p.y)
    # behind the front tires: a plume that climbs as it goes back, and thins out
    back = .95 - p.z
    front_plume = 0
    if back > -.05:
        climb = .34 + .26 * back
        front_plume = math.exp(-((p.y - climb) / (.20 + .10 * back)) ** 2) * math.exp(-max(0, back) / .85) * smooth(-.05, .15, back) * side
    # behind the rear tires, which throw the most
    back = -1.25 - p.z
    rear_plume = 0
    if back > -.12:
        rear_plume = math.exp(-((p.y - .45) / .30) ** 2) * smooth(-.12, .10, back) * (.45 + .55 * side)
    v = .06 + .50 * low + .88 * front_plume * high + .66 * rear_plume + .10 * max(0, -n.y) * high
    if p.z > 1.0:                                # nothing throws clay on its own nose
        v = .10 + .22 * low
    if part.startswith('wing_top'):
        v = .035 + .11 * (1 - smooth(1.15, 1.45, p.y)) * smooth(.6, -.9, p.z)
    if part == 'wing_front':
        v = .10 + .10 * (1 - smooth(.55, .72, p.y))
    if part.startswith('wheel'):
        v = .09 + (.04 if part.startswith('wheel_r') else 0)
    if part.startswith('axle_front'):
        v = .16 + .10 * max(0, -n.y)
    if part == 'steering_wheel':
        v = .07
    if part == 'driver':
        v = .20 + .12 * smooth(.70, .95, p.y) * smooth(-.70, -.50, p.z)
    if part.startswith(('bumper', 'nerf')):
        v *= .62
    if part == 'frame' and p.z > .92:
        v = .15
    return max(0.0, min(1.0, v * (.6 + .4 * mult)))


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
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_yup=True, export_apply=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE',
                          export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_animations=False)
if '--blend' in argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT).replace('.glb', '.blend'))

"""The V8: block, headers, injection, magneto, dry sump, pumps, radiator and hoses."""
import math

from mathutils import Vector as V
from mesh_kit import lerp

from car.base import LOW, f, rail_x, rail_y, rx, rz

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
        f.tube([(s * .25, .56, z), (s * .31, .60, z - .02), (s * .27, .70, z - .07), (s * .13, .72, .24),
                (s * .035, .78, .215)], .0055, 'anod_red',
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

"""The tube frame, cage, padding, torsion bars, arms, radius rods and shocks."""
from mathutils import Vector as V
from mesh_kit import lerp

from car.base import CARRIER, LOW, T, TOP_A, axle_y, both, f, low_y, rail_x, rail_y, rear_brace, rx, slider_y, t2, upper_rail


def frame_side(s):
    f.tube([(s * rail_x(z), low_y(z), z) for z in (-1.30, -0.80, 0.1, 0.9, 1.32)], T, bend=.12)
    f.tube(upper_rail(s), T, bend=.12)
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
f.sheet(lambda u, v: (lerp(-1, 1, u) * rail_x(lerp(-.95, .15, v)), low_y(lerp(-.95, .15, v)) - .018, lerp(-.95, .15, v)),
        2, 6, .004, 'alu_dull', 'alu_dull')
# torsion tubes, arms, radius rods, shocks
for z, y, w in ((1.26, .47, .33), (1.33, .47, .33), (-.76, .47, .36), (-.70, .47, .36)):
    f.tube([(-w, y, z), (w, y, z)], .024, 'frame', segs=0)
    both(lambda s: f.tube([(s * w, y, z), (s * (w + .03), y, z)], .029, 'alu', segs=0))
both(lambda s: f.tube([(s * .355, .47, 1.33 if s > 0 else 1.26), (s * .40, .43, 1.18), (s * .42, .379, 1.12)], .013, 'alu'))
for s, bend, end in ((1, .383, .388), (-1, .42, .43)):                   # the left arm runs straight back, inside the tire
    f.tube([(s * (.375 if s > 0 else .385), .47, -.76 if s > 0 else -.70), (s * bend, .40, -.96), (s * end, axle_y(s * end) - .05, -1.06)], .015, 'alu')


def rods(s):
    for y0, y1 in ((.41, .394), (.23, .294)):
        f.tube([(s * rail_x(.49), y0, .49), (s * .455, y1, 1.08)], .0125, 'alu', segs=0)
    for y0, y1 in ((.50, .10), (.26, -.10)):
        f.tube([(s * rail_x(-.35), y0, -.35), (s * CARRIER[s], axle_y(s * CARRIER[s]) + y1, -1.09)], .0125, 'alu', segs=0)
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
    end = CARRIER[s] + .005
    body, foot, away = V((s * .33, .83, -1.00)), V((s * (end - .04), .60, -1.03)), V((0, 0, -.0225))
    f.tube([body, foot], .0215, 'gold', segs=0)
    for a, b in ((.01, .10), (.92, 1.01)):
        f.tube([body.lerp(foot, a), body.lerp(foot, b)], .0245, 'alu', segs=0)
    f.tube([body.lerp(foot, .13) + away * 2.1, body.lerp(foot, .63) + away * 2.1], .0155, 'alu', segs=0, free=True)
    f.tube([foot, (s * end, axle_y(s * end), -1.05)], .009, 'chrome', segs=0)
    for a in (.14, .46):                                                # clamps that hold the gas canister to the body
        f.tube([body.lerp(foot, a) + away, body.lerp(foot, a + .07) + away], .030, 'black', segs=0)
    f.tube([(s * .33, .835, -1.00), (s * .278, .835, -.881)], t2, segs=0)       # its mount, off the cage's back post


both(rods)
# Jacob's ladder, left rear
f.box((.355, .52, -1.13), (.012, .012, .16), 'alu', rx(.5))
f.tube([(rail_x(-1.13), rail_y(-1.13), -1.13), (CARRIER[1], .56, -1.10), (CARRIER[1], .44, -1.10),
        (rail_x(-1.13), rail_y(-1.13), -1.13)], .009, 'alu', segs=0)

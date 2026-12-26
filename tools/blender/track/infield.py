"""Marker tires, push trucks and barrels on the infield."""
import math

from mathutils import Vector as V

from track.base import HALF, R_IN, ry
from track.parts import glow, props

# --- infield: marker tires half buried on the inside of the turns, push trucks, a water barrel or two
for c, a0 in ((HALF, 0), (-HALF, math.pi)):
    for i in range(9):
        a = a0 + math.radians(18 + i * 18)
        p = V((c + math.sin(a) * (R_IN - 1.7), 0, math.cos(a) * (R_IN - 1.7)))
        ax = V((math.cos(a), 0, -math.sin(a)))
        rad = .78
        props.lathe([(rad * .56, -.24), (rad * .9, -.26), (rad, -.17), (rad, .17), (rad * .9, .26), (rad * .56, .24), (rad * .56, -.24)],
                    p + V((0, .16, 0)),
                    V((math.sin(a), 0, math.cos(a))), 'white' if i % 2 else 'rubber', segs=16)


def truck(p, face, col):
    R = ry(face)

    def b(c, size, mat, bev=.08):
        props.box(p + R @ V(c), size, mat, R, bevel=bev)
    b((0, .82, 0), (1.95, .62, 5.3), col, .14)
    b((0, 1.42, .35), (1.72, .66, 1.75), 'glass', .2)
    b((0, 1.76, .32), (1.62, .08, 1.45), col, .03)
    b((0, 1.16, -1.62), (1.70, .10, 1.95), 'black', .02)
    b((0, .62, 2.75), (1.95, .30, .20), 'chrome', .04)
    b((0, .72, 3.05), (1.5, .55, .12), 'black', .03)       # push bumper
    for sx in (-1, 1):
        for z in (-1.65, 1.65):
            props.lathe([(0, -.14), (.24, -.14), (.40, -.12), (.42, 0), (.40, .12), (.24, .14), (0, .14)],
                        p + R @ V((sx * .86, .42, z)), R @ V((1, 0, 0)), 'rubber', segs=12)
        glow.lathe([(.12, 0), (0, .01)], p + R @ V((sx * .72, .92, 2.67)), R @ V((0, 0, 1)), 'warm', segs=8)


truck(V((22, 0, 19)), 1.25, 'white')
truck(V((-28, 0, 20.5)), 1.9, 'red')
truck(V((52, 0, 7)), .4, 'yellow')
truck(V((-48, 0, -9)), -2.6, 'blue')
for x, z in ((14, 21.5), (15.1, 21.8), (-20, -20), (-6, 21)):
    props.lathe([(.29, 0), (.29, .88), (0, .88)], (x, 0, z), (0, 1, 0), 'blue', segs=10)

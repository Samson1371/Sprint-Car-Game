"""Marker tires, push trucks and barrels on the infield."""
import math

from mathutils import Vector as V

from track.base import HALF, R_IN, height
from track.parts import props
from track.pickup import truck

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


GRASS = height(0, -7)                      # the infield lies a little below the inside edge of the clay
truck(V((22, GRASS, 19)), 1.25, 0)
truck(V((-28, GRASS, 20.5)), 1.9, 1)
truck(V((52, GRASS, 7)), .4, 2)
truck(V((-48, GRASS, -9)), -2.6, 3)
for x, z in ((14, 21.5), (15.1, 21.8), (-20, -20), (-6, 21)):
    # an oil drum: rolled hoops, a rim standing round the lid, and clay caked on the bottom
    hoops = [q for y in (.30, .59) for q in ((.275, y - .03), (.29, y - .012), (.29, y + .012), (.275, y + .03))]
    props.lathe([(.283, .10), (.275, .12), *hoops, (.275, .85), (.288, .865), (.288, .885), (.268, .885), (.268, .862), (0, .862)], (x, GRASS, z), (0, 1, 0), 'blue', segs=14)
    props.lathe([(.290, 0), (.292, .06), (.283, .10)], (x, GRASS, z), (0, 1, 0), 'dirt', segs=14)
    props.lathe([(.035, .862), (.035, .88), (0, .88)], (x + .17, GRASS, z), (0, 1, 0), 'galv', segs=8)

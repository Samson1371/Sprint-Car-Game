"""Marker tires, push trucks and barrels on the infield."""
import math

from mathutils import Vector as V

from track.base import HALF, R_IN, height
from track.parts import markers, props
from track.pickup import truck

# A tractor tire's outline, radius and distance from its middle: hollow inside, bead lip, a rib on the round sidewall,
# round shoulder, and a groove on each side of the tread.
HALF_TIRE = [(.56, .150), (.432, .190), (.428, .215), (.448, .234), (.506, .250), (.514, .238), (.600, .260), (.675, .248), (.732, .216),
             (.766, .160), (.778, .098), (.758, .090), (.758, .062), (.780, .054)]
BURIED = math.radians(125)                 # the bottom is under the ground, so it isn't drawn
STEPS = 34


def marker_tire(centre, axis, mat):
    look, uv = markers._look(mat)
    up, outline = V((0, 1, 0)), HALF_TIRE + [(r, -o) for r, o in reversed(HALF_TIRE)]
    side = axis.cross(up)
    rings = []
    for k in range(STEPS + 1):
        a = BURIED * (2 * k / STEPS - 1)
        rings.append([markers._v(centre + axis * o + (up * math.cos(a) + side * math.sin(a)) * r, look) for r, o in outline])
    for a, b in zip(rings, rings[1:]):
        for j in range(-1, len(outline) - 1):
            markers._f((a[j], a[j + 1], b[j + 1], b[j]), [uv] * 4)


# --- infield: marker tires half buried on the inside of the turns, push trucks, a water barrel or two
for c, a0 in ((HALF, 0), (-HALF, math.pi)):
    for i in range(9):
        a = a0 + math.radians(18 + i * 18)
        p = V((c + math.sin(a) * (R_IN - 1.7), 0, math.cos(a) * (R_IN - 1.7)))
        marker_tire(p + V((0, .16, 0)), V((math.sin(a), 0, math.cos(a))), 'white' if i % 2 else 'rubber')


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

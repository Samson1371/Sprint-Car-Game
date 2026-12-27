"""Marker tires, push trucks and barrels on the infield."""
import math

from mathutils import Vector as V, noise
from mesh_kit import smooth

from track.base import HALF, R_IN, height, kit
from track.parts import markers, props
from track.pickup import truck

# A tractor tire's outline, radius and distance from its middle: hollow inside, bead lip, a rib on the round sidewall,
# round shoulder, and a groove on each side of the tread.
HALF_TIRE = [(.56, .150), (.432, .190), (.428, .215), (.448, .234), (.506, .250), (.514, .238), (.600, .260), (.675, .248), (.732, .216),
             (.766, .160), (.778, .098), (.758, .090), (.758, .062), (.780, .054)]
BURIED = math.radians(125)                 # the bottom is under the ground, so it isn't drawn
STEPS = 34
PAINT = {'white': V((.80, .785, .755)), 'black': V((.075, .072, .069))}      # over the picture: old white, dark rubber
CLAY = V((.25, .145, .085))
WRAP = 14                                  # steps for one length of the tire picture, which then runs back the other way, so no seam shows
INSIDE, MIDDLE = -.07, .667                # the picture's ends, in metres along the outline from the rim edge. Matches livery/tires.js


def marker_tire(centre, axis, paint, seed):
    """The skin is painted by livery/tires.js onto the sign sheet. The clay is mixed into the baked light."""
    look = (1, 0, 1)
    up, outline = V((0, 1, 0)), HALF_TIRE + [(r, -o) for r, o in reversed(HALF_TIRE)]
    side = axis.cross(up)
    along = [INSIDE + .03, 0]              # where each point of half the outline sits on the picture
    for (r0, o0), (r1, o1) in zip(HALF_TIRE[1:], HALF_TIRE[2:]):
        along.append(along[-1] + math.hypot(r1 - r0, o1 - o0))

    def dirt(at):
        blot = noise.noise(at * 5 + V((seed * 7, 0, 0))) + .6 * noise.noise(at * 13)
        caked = 1 - smooth(.10, .56, at.y + blot * .20)                    # splashed up from the ground, thinning out
        spots = smooth(.30, .62, noise.noise(at * 8 + V((0, seed * 5, 0)))) * (1 - smooth(.35, .95, at.y))
        return min(1, max(caked, .75 * spots, .07 + .09 * blot))           # and dust all over

    rings = []
    for k in range(STEPS + 1):
        a = BURIED * (2 * k / STEPS - 1)
        ring = [markers._v(centre + axis * o + (up * math.cos(a) + side * math.sin(a)) * r, look) for r, o in outline]
        for i in ring:
            markers.tints[i] = tuple(PAINT[paint].lerp(CLAY, dirt(markers.verts[i])))
        rings.append(ring)

    def uv(k, place):
        turn = (k + seed * 5) % (2 * WRAP)
        down = .488 * (place - INSIDE) / (MIDDLE - INSIDE)
        return kit.rect_uv('tires', .02 + .96 * min(turn, 2 * WRAP - turn) / WRAP, down if paint == 'white' else 1 - down)
    n = len(HALF_TIRE)
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(-1, len(outline) - 1):
            corners = (a[j], a[j + 1], b[j + 1], b[j])
            if max(markers.verts[i].y for i in corners) > -.10:            # deeper than that nobody sees it
                p0, p1 = along[min(j, 2 * n - 1 - j)], along[min(j + 1, 2 * n - 2 - j)]
                if j == -1:
                    p0, p1 = along[0], -.005                               # the lining, rim to rim
                elif j == n - 1:
                    p1 = MIDDLE                                            # the rib in the middle of the tread
                markers._f(corners, [uv(k, p0), uv(k, p1), uv(k + 1, p1), uv(k + 1, p0)])


# --- infield: marker tires half buried on the inside of the turns, push trucks, a water barrel or two
for c, a0 in ((HALF, 0), (-HALF, math.pi)):
    for i in range(9):
        a = a0 + math.radians(18 + i * 18)
        p = V((c + math.sin(a) * (R_IN - 1.7), 0, math.cos(a) * (R_IN - 1.7)))
        marker_tire(p + V((0, .16, 0)), V((math.sin(a), 0, math.cos(a))), 'white' if i % 2 else 'black', i + (9 if c < 0 else 0))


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

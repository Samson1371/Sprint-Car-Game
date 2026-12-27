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
PAINT = {'white': V((.95, .93, .88)), 'black': V((.070, .066, .062))}      # over the worn siding picture: chalky paint, gray old rubber
CLAY = V((.25, .145, .085))
SHOULDER = 8                               # point of the outline where the sidewall ends and the tread begins


def marker_tire(centre, axis, paint, seed):
    """Scuffs on the sidewall and ribs on the tread come from the sign sheet the track already loads. The clay is mixed into the baked light."""
    look = (1, 0, 1)
    up, outline = V((0, 1, 0)), HALF_TIRE + [(r, -o) for r, o in reversed(HALF_TIRE)]
    side = axis.cross(up)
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

    along = [0]                            # distance round the outline to each point
    for (r0, o0), (r1, o1) in zip(outline, outline[1:]):
        along.append(along[-1] + math.hypot(r1 - r0, o1 - o0))
    first, last, wide = along[SHOULDER], along[-1 - SHOULDER], along[-1]

    def uv(k, j, tread):
        # Each picture runs its length and then back again, so no seam shows. Kept off its edges, where the next sign bleeds in from afar.
        wrap = 9 if tread else 17
        turn = (k + seed * 5) % (2 * wrap)
        run = min(turn, 2 * wrap - turn) / wrap
        if tread:
            return kit.rect_uv('siding', .05 + .90 * run, .40 + .52 * (along[j] - first) / (last - first))
        inward = 0 if j < 0 else min(along[j], wide - along[j]) / first     # 0 at the bead, 1 at the shoulder
        return kit.rect_uv('hauler2', .02 + .46 * run, .39 - .34 * inward)     # the worn white paint above its lettering
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(-1, len(outline) - 1):
            corners = (a[j], a[j + 1], b[j + 1], b[j])
            if max(markers.verts[i].y for i in corners) > -.10:            # deeper than that nobody sees it
                tread = SHOULDER <= j < len(outline) - 1 - SHOULDER
                j1 = j + 1 if j >= 0 else SHOULDER - 1                      # the lining, bead to bead, takes most of the picture's height
                markers._f(corners, [uv(k, j, tread), uv(k, j1, tread), uv(k + 1, j1, tread), uv(k + 1, j, tread)])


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

"""The hood and the side panels."""
import math

from mathutils import Vector as V
from mesh_kit import curve, lerp, smooth

from car.base import LOW, both, kit

# --- hood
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


# --- side panels
def side_panel(s):
    p = kit.part('panel_left' if s > 0 else 'panel_right', (s * .325, .66, .14))
    tall = 0 if s > 0 else .05

    def pt(u, v):
        # Sweeps forward along the hood edge (z = 0.88) while lifting cleanly above the 4-into-1 headers
        z = lerp(.88, -.92, u)
        top = curve([(-.92, 1.00), (-.70, .985), (-.42, .86 + tall), (-.15, .86 + tall), (.14, .955), (.55, .845), (.88, .735)], z)
        bot = curve([(-.92, .455), (-.60, .410), (.08, .415), (.38, .535), (.68, .645), (.88, .690)], z)
        y = lerp(bot, top, v)
        base_x = curve([(-.92, .318), (-.40, .322), (.14, .318), (.55, .302), (.88, .270)], z)
        cockpit = smooth(.25, .48, u)
        bulge = .036 * cockpit * math.sin(math.pi * min(1, v * 1.1)) * math.sin(math.pi * u) ** .6
        flare = .032 * cockpit * smooth(.80, 1, v) * math.sin(math.pi * u) ** .5
        return (s * (base_x + bulge + flare), y, z)

    def uv(u, v):
        # The picture keeps true proportions: v is height, not a share of the panel.
        y = pt(u, v)[1]
        return kit.rect_uv('panel_l' if s > 0 else 'panel_r', u if s > 0 else 1 - u, (1.0 - y) / .60)
    p.sheet(pt, 14 if LOW else 28, 5 if LOW else 10, .004, 'paint', 'paint_in', uv, flip=s < 0)
    p.tube([pt(u, 1) for i in range(15) for u in (i / 14,)], .006, 'accent', segs=0)
    p.tube([pt(u, 0) for i in range(11) for u in (i / 10,)], .005, 'accent', segs=0)
    if not LOW:
        for u, v in ((.10, .30), (.35, .15), (.42, .85), (.65, .10), (.95, .12), (.95, .88)):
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

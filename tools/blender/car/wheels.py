"""Wheels and tires."""
import math

from mathutils import Vector as V

from car.base import HUB, LOW, TIRE, kit

# --- wheels and tires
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
    if key == 'rl':
        mud_cover(w, hub, rw, rr)
    tire(key, s, rear, R, W, hub, ax, rw, rr)


def mud_cover(w, hub, rw, rr):
    """A thin spun aluminium disc on the rim's inner edge, so no clay packs into the wheel. It turns with the wheel."""
    inward = (-1, 0, 0)
    o = rw + .0015                               # just outside the rim's inner lip
    # rolled edge, flat land for the bolts, two pressed rings to stiffen it, and a lip round the axle tube
    w.lathe([(rr + .013, o - .004), (rr + .0155, o + .001), (rr + .012, o + .005), (rr + .006, o + .003), (rr - .020, o + .003),
             (rr - .028, o + .010), (rr - .036, o + .010), (rr - .044, o + .005), (.118, o + .008), (.110, o + .015), (.100, o + .015),
             (.092, o + .010), (.056, o + .013), (.046, o + .019), (.040, o + .019), (.038, o + .010)], hub, inward, 'alu', segs=36 if LOW else 72)
    for k in range(6):                           # quarter-turn fasteners
        a = 2 * math.pi * (k + .5) / 6
        c = V(hub) + V((-(o + .003), (rr - .008) * math.cos(a), (rr - .008) * math.sin(a)))
        w.lathe([(.0095, 0), (.0095, .003), (.006, .005), (0, .005)], c, inward, 'bolt', segs=6 if LOW else 10)


def tire(key, s, rear, R, W, hub, ax, rw, rr):
    """A smooth carcass. The worn, shallow tread is in the tire picture; the squat and wrinkles are added when it is drawn."""
    t = kit.part('tire_' + key, hub)
    h = W / 2
    side = R - rr
    crown = .011 if rear else .005               # how much lower the tread's edge is than its middle
    # (radius, offset), inner bead to outer bead. A round-shouldered balloon, widest half way up the sidewall.
    half = [(rr + .016, rw - .012), (rr + .030, rw + .001), (rr + side * .26, h * .955), (rr + side * .42, h * .993), (rr + side * .56, h),
            (rr + side * .72, h * .982), (rr + side * .85, h * .938), (R - crown - side * .055, h * .885),
            (R - crown, h * .815), (R - crown * .30, h * .45), (R, 0)]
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
        rings.append([t._v(V(hub) + A * o + (up * math.cos(2 * math.pi * i / segs) + sd * math.sin(2 * math.pi * i / segs)) * r, look)
                      for i in range(segs)])
    for p in range(len(prof) - 1):
        # glTF counts v from the top of the picture, Blender from the bottom
        v0, v1 = across(run[p]), across(run[p + 1])
        for i in range(segs):
            i2 = (i + 1) % segs
            u0, u1 = i / segs, (i + 1) / segs
            t._f((rings[p][i], rings[p][i2], rings[p + 1][i2], rings[p + 1][i]), [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


for key in ('fl', 'fr', 'rl', 'rr'):
    wheel(key)

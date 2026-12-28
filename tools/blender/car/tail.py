"""The wing slider's cylinder and the tail tank."""
import math

import mesh_kit as mk
from mathutils import Vector as V
from mesh_kit import curve, smooth

from car.base import LOW, RAM, TOP_A, both, f, from_wing, kit, rail_x, rail_y, rear_brace, rx, upper_rail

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
    f.tube([from_wing(.018, RAM, z), from_wing(.055, RAM - .012, z - .02), (.20, bar.y - .022 - d, bar.z - .012),
            (.232 - d, 1.56, -.752 - d), (.226 - d, 1.37, -.830 - d),
            (.268 - d / 2, 1.05, -.885 - d), (.288, .80, -.70 - d), (rail_x(-.70 - d), rail_y(-.70 - d), -.70 - d)], .006, 'cable', bend=.05)


# --- tail tank (sleek sloped-wedge 28-gallon sprint car tail shell)
def tank_ring(z):
    top = curve([(-1.82, .565), (-1.75, .640), (-1.50, .795), (-1.20, .935), (-.95, 1.01)], z)
    bot = curve([(-1.82, .455), (-1.75, .430), (-1.45, .425), (-1.20, .455), (-1.02, .480), (-.95, .455)], z)
    w = curve([(-1.82, .205), (-1.75, .255), (-1.45, .302), (-1.15, .305), (-.95, .282)], z)
    n = 16 if LOW else 32
    c, h = (top + bot) / 2, (top - bot) / 2
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        e = 2 / 4.8
        px = math.copysign(abs(sa) ** e, sa) * w
        py = math.copysign(abs(ca) ** e, ca) * h
        # Trapezoidal wedge: wide at the lower rails, tapering cleanly toward the sloped spine
        px *= 1 - .36 * smooth(-.15, 1, py / h)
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


zs = (-.95, -1.05, -1.2, -1.35, -1.5, -1.64, -1.75, -1.80, -1.82) if not LOW else (-.95, -1.15, -1.4, -1.62, -1.76, -1.82)
f.loft([tank_ring(z) for z in zs], 'paint', tank_uv)
f.lathe([(.044, 0), (.044, .018), (.035, .026), (0, .026)], (.095, .892, -1.26), (.12, 1, -.36), 'alu', segs=10 if LOW else 20)
f.tube([(-.11, .965, -1.03), (-.11, 1.045, -1.06), (-.11, 1.045, -1.13)], .009, 'steel', bend=.03, free=True)      # tank vent



def in_tank(p):
    ring, hit = tank_ring(p.z), False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a.y > p.y) != (b.y > p.y) and p.x < a.x + (b.x - a.x) * (p.y - a.y) / (b.y - a.y):
            hit = not hit
    return hit


def tank_collar(path, bend, grow=0):
    """A bolted collar where a bar goes into the tail tank. It fits the cage's rear brace; grow widens it for a thicker bar."""
    bar = mk.fillet_path(path, bend, 8)
    at, a, b = next((a.lerp(b, k / 40), a, b) for a, b in zip(bar, bar[1:]) for k in range(41)
                    if a.lerp(b, k / 40).z < -.95 and in_tank(a.lerp(b, k / 40)))
    profile = [(.012, -.006), (.036, -.006), (.036, .008), (.022, .014), (.022, .026), (.012, .026)]
    f.lathe([(r + grow, h) for r, h in profile], at, a - b, 'black', segs=8 if LOW else 18)


both(lambda s: tank_collar(rear_brace(s), .12))
both(lambda s: tank_collar(upper_rail(s)[::-1], .12, .007))
# One, flat on the tank's left side, for the two bars of the Jacob's ladder that go in there.
tank_collar([(.40, .612, -1.126), (.20, .612, -1.126)], 0, .010)

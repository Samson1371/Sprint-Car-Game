"""The steering wheel and the driver."""
import math

from mathutils import Vector as V
from mesh_kit import curve, lerp, smooth

from car.base import LOW, kit, rx, rz

# --- steering wheel
SW_C = V((0, .905, -.14))
sw_ax = V((0, .40, -1)).normalized()
st = kit.part('steering_wheel', SW_C)
sx, sy = V((1, 0, 0)), sw_ax.cross(V((1, 0, 0)))
ring = [SW_C + sw_ax * .035 + (sx * math.cos(a) + sy * math.sin(a)) * .165 for a in [2 * math.pi * i / 32 for i in range(32)]]
st.tube(ring, .0122, 'seat', closed=True, sides=12)
for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):
    d = sx * math.cos(a) + sy * math.sin(a)
    # flat spokes: two thin rails side by side
    flat = d.cross(sw_ax) * .0085
    for q in (flat, -flat):
        st.tube([SW_C + q + d * .03, SW_C + q * .9 + d * .10 + sw_ax * .012, SW_C + q * .8 + d * .160 + sw_ax * .034], .0072, 'alu', bend=.05)
st.lathe([(.052, -.004), (.052, .010), (.044, .030), (.018, .036), (0, .036)], SW_C, sw_ax, 'seat', segs=24)
# quick-release: the collar the driver pulls to take the wheel off
st.lathe([(.010, -.053), (.030, -.050), (.030, -.036), (.024, -.032), (.024, -.004)], SW_C, sw_ax, 'anod_red', segs=10 if LOW else 20)
for s in (1, -1):    # wing slider buttons, by the thumbs
    q = SW_C + sx * (s * .092) - sy * .052 + sw_ax * .020
    st.tube([q - sw_ax * .010, q + sw_ax * .004], .012, 'black', segs=0)
    st.tube([q + sw_ax * .003, q + sw_ax * .010], .0075, 'anod_red' if s > 0 else 'anod_blue', segs=0)
st.tube([SW_C, SW_C - sw_ax * .16], .013, 'steel', segs=0)

# --- driver
SEAT = (0, .36, -.62)
d = kit.part('driver', SEAT)


def torso_ring(y, w, dp, z):
    n = 12 if LOW else 20
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        sa, ca = math.sin(a), math.cos(a)
        out.append(V((math.copysign(abs(sa) ** .85, sa) * w, y, z + math.copysign(abs(ca) ** .9, ca) * dp)))
    return out


def chest_uv(p, nn, c):
    if nn.z > .35:
        return kit.rect_uv('chest', .5 + p.x / .44, (1.06 - p.y) / .60)
    return kit.swatch['suit']['uv']


d.loft([torso_ring(*r) for r in ((.42, .155, .105, -.63), (.52, .165, .115, -.64), (.66, .165, .110, -.66), (.80, .178, .118, -.68),
                                 (.90, .200, .120, -.695), (.965, .188, .108, -.70), (1.015, .135, .088, -.70), (1.05, .066, .066, -.685),
                                 (1.09, .060, .060, -.67))],
       'suit', chest_uv)
for s in (1, -1):
    # shoulder and upper arm, then the forearm with a cuff, elbows out
    d.limb([(s * .150, .945, -.700), (s * .222, .915, -.655), (s * .268, .835, -.560), (s * .278, .800, -.465)],
           [.070, .073, .060, .054], 'suit', 12, folds=.05)
    d.limb([(s * .282, .808, -.500), (s * .270, .822, -.420), (s * .222, .880, -.300), (s * .182, .918, -.232)],
           [.053, .054, .047, .041], 'suit', 12, folds=.06, close_up=True)
    d.limb([(s * .190, .911, -.244), (s * .174, .926, -.218)], [.044, .043], 'suit2', 12, close_up=True)
    d.limb([(s * .238, .905, -.640), (s * .254, .875, -.605)], [.0785, .0755], 'suit2', 12)
    # glove wrapped on the rim: dark back of the hand, four fingers over the top and a thumb inside in the suit's colour,
    # so they stand out against the dark rim, and a pad on each knuckle
    d.limb([(s * .176, .924, -.222), (s * .166, .945, -.188), (s * .160, .955, -.165)], [.040, .045, .036], 'glove', 10, close_up=True)
    along = V((-s * .24, .46, .85)).normalized()
    out = V((-s * .43, .72, -.52)).normalized()                       # from the hand toward the driver's eyes
    side = along.cross(out)
    for k in range(4):
        y = .900 + k * .0235
        d.limb([(s * (.176 - k * .003), y + .018, -.172), (s * (.170 - k * .003), y + .014, -.128), (s * (.150 - k * .003), y + .002, -.120),
                (s * (.138 - k * .003), y - .002, -.146)],
               [.0108, .0106, .0100, .0085], 'suit', 8, close_up=True)
        # a padded rib on the back of the hand, one for each finger
        turn = math.radians(-54 + 36 * k)
        lift = out * math.cos(turn) + side * math.sin(turn)
        d.limb([V((s * .172, .934, -.206)) + lift * .0415, V((s * .166, .945, -.188)) + lift * .0445, V((s * .161, .954, -.168)) + lift * .0375],
               [.0045, .0070, .0050], 'suit', 7, close_up=True)
    d.limb([(s * .155, .930, -.200), (s * .132, .945, -.182), (s * .124, .962, -.160)], [.017, .015, .011], 'suit', 8, close_up=True)
    d.limb([(s * .10, .44, -.60), (s * .135, .52, -.40), (s * .13, .57, -.22), (s * .11, .44, .0), (s * .10, .31, .08)],
           [.088, .080, .062, .050, .042], 'suit', 10, folds=.05)
    d.box((s * .10, .30, .095), (.075, .15, .05), 'shoe', bevel=.015)
    # arm restraint: a cuff round the forearm and a strap down to the buckle
    d.limb([(s * .238, .862, -.338), (s * .224, .879, -.304)], [.0525, .0510], 'belt', 12)
    d.sheet(lambda u, v, s=s: (s * lerp(.205, .022, v) + (u - .5) * .006, curve([(0, .838), (.35, .700), (1, .640)], v) + (u - .5) * .024,
                               curve([(0, -.330), (.5, -.455), (1, -.512)], v)), 1, 8, .003, 'belt', 'belt')
    # shoulder belts: wide webbing from behind the seat, over the collar, down to the buckle
    def strap(u, v, s=s):
        y = lerp(1.050, .640, v)
        z = curve([(0, -.745), (.05, -.690), (.13, -.628), (.25, -.588), (.55, -.553), (1, -.536)], v)
        return (s * (lerp(.088, .030, v ** 1.2) + (u - .5) * .058), y + .012 * math.sin(min(1, v * 5) * math.pi), z)
    d.sheet(strap, 2, 8 if LOW else 16, .005, 'belt', 'belt', flip=s < 0)
    d.box(V(strap(.5, .46)) + V((0, 0, .008)), (.066, .036, .010), 'chrome', rx(-.08), bevel=.003)
    # lap and leg belts
    d.sheet(lambda u, v: (s * lerp(.195, .028, v), lerp(.545, .632, v) + (u - .5) * .050, curve([(0, -.625), (.3, -.548), (.7, -.528), (1, -.528)], v)),
            1, 6, .005, 'belt', 'belt', flip=s > 0)
    d.tube([(s * .10, .47, -.55), (s * .05, .56, -.515), (s * .012, .628, -.528)], .010, 'belt', bend=.05)
d.lathe([(.036, 0), (.036, .012), (.026, .018), (0, .019)], (0, .635, -.528), (0, .1, 1), 'chrome', segs=10 if LOW else 20)
d.box((0, .635, -.506), (.052, .013, .006), 'anod_red', bevel=.002)
# helmet
HC = V((0, 1.200, -.640))


def helmet_warp(dv, p):
    y = dv.y
    x, z = p.x, p.z
    if y < .10 and dv.z > .1:                        # chin bar
        z += .030 * smooth(.10, .9, dv.z) * smooth(.10, -.45, y)
        x *= 1 - .10 * smooth(.2, .9, dv.z) * smooth(0, -.6, y)
    if y < -.55:                                     # flat neck opening
        return (x * 1.10, max(p.y, -.112), z * 1.05 + .008)
    if y > .3 and dv.z < 0:
        z *= 1.05
    return (x, p.y, z)


nu, nv = (20, 12) if LOW else (40, 24)


def in_visor(u, v):
    return abs(u - .5) < .23 and .385 < v < .555


d.ball(HC, (.122, .138, .146), 'paint', nu, nv, start=math.pi, uvfn=lambda u, v: kit.rect_uv('helmet', u, v), warp=helmet_warp,
       keep=lambda u, v: not in_visor(u, v))


def visor_pt(u, v):
    a = lerp(-.245, .245, u) * 2 * math.pi
    th = math.pi * lerp(.375, .57, v)
    dv = V((math.sin(th) * math.sin(a), math.cos(th), math.sin(th) * math.cos(a)))
    p = V((dv.x * .1245, dv.y * .139, dv.z * .1500))
    q = helmet_warp(dv, p)
    return HC + V(q)


d.sheet(visor_pt, 10 if LOW else 22, 3 if LOW else 6, .003, 'visor', 'visor', flip=True)
# tear-offs: a stack of clear films on the visor, their tabs folded out at the left post, and the black strip across the top
d.sheet(lambda u, v: HC + (V(visor_pt(u, v * .17)) - HC) * 1.012, 10 if LOW else 22, 1, .001, 'black', 'black', flip=True)
for k in range(3):
    q = HC + (V(visor_pt(.985, .46 + .07 * k)) - HC) * 1.02
    d.box(q + V((.004, 0, -.006 - .003 * k)), (.003, .016, .030), 'head', rz(.12 * (k - 1)), bevel=.001)
for s in (1, -1):
    d.lathe([(.017, 0), (.017, .006), (.010, .010), (0, .010)], HC + V((s * .121, .010, .012)), (s, 0, 0), 'black', segs=8 if LOW else 14)
    d.tube([HC + V((s * .118, -.05, -.02)), HC + V((s * .14, -.12, -.06)), HC + V((s * .09, -.17, -.10))], .006, 'black', bend=.03)
# dark head sock at the neck and a thick foam collar round it
d.lathe([(.064, 0), (.067, .03), (.066, .085)], (0, 1.022, -.682), (0, 1, .10), 'black', segs=12 if LOW else 22)
d.tube([(.098 * math.sin(a), 1.043 + .012 * math.cos(a), -.676 + .092 * math.cos(a)) for a in [2 * math.pi * i / 16 for i in range(16)]], .030, 'seat',
       closed=True, sides=7 if LOW else 12)
# head-and-neck collar, fresh air hose
d.sheet(lambda u, v: (math.sin(lerp(-2.0, 2.0, u)) * (.125 + .02 * v), lerp(1.02, 1.085, v), -.715 - math.cos(lerp(-2.0, 2.0, u)) * .10),
        8 if LOW else 14, 1, .012, 'black', 'black')
d.tube([HC + V((-.06, .06, -.128)), HC + V((-.09, .02, -.17)), HC + V((-.16, -.10, -.17)), (-.22, .90, -.80)], .016, 'black', bend=.06)

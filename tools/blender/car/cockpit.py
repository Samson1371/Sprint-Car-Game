"""Firewall, dash, seat, rock screen and steering linkage."""
import math

from mesh_kit import curve, lerp, smooth

from car.base import LOW, f, kit

# firewall and dash
def firewall_pt(u, v):    # narrower where the hood wraps over it
    y = lerp(.22, .935 - .075 * smooth(.5, 1, abs(u - .5) * 2), v)
    return (lerp(-1, 1, u) * lerp(.275, .226, smooth(.66, .76, y)), y, .13)


f.sheet(firewall_pt, 6 if LOW else 12, 6 if LOW else 10, .004, 'alu_dull', 'alu_dull')
def dash_pt(u, v):        # its top corners are cut round to sit inside the hood
    x = lerp(-.236, .236, u)
    y = lerp(.80, .960 - .095 * smooth(.45, 1, abs(x) / .236), v)
    return (x, y, lerp(.035, .055, (y - .80) / .165))


f.sheet(dash_pt, 6 if LOW else 14, 2, .004, 'black', 'black',
        back_uv=lambda u, v: kit.rect_uv('gauges', .5 - dash_pt(u, v)[0] / .524, 1 - (dash_pt(u, v)[1] - .80) / .165))
for x in (.126, -.026, -.157):
    f.lathe([(.040, 0), (.040, .022), (.034, .026), (.033, .018)], (x, .885, .042), (0, 0, -1), 'chrome', segs=10 if LOW else 24)
# dash switches under the gauges, brake balance knob, and the gear lever by the driver's left knee
for k, x in enumerate((-.09, -.055, .055, .09)):
    f.lathe([(.008, 0), (.008, .004), (0, .005)], (x, .826, .036), (0, 0, -1), 'chrome', segs=8)
    f.tube([(x, .826, .034), (x, .836 if k % 2 else .818, .016)], .0032, 'chrome', segs=0, free=True)
f.lathe([(.012, 0), (.012, .016), (0, .018)], (-.20, .826, .036), (0, 0, -1), 'anod_red', segs=8 if LOW else 14)
f.tube([(.205, .160, -.14), (.215, .52, -.20), (.205, .665, -.245)], .0075, 'steel', bend=.06)
f.ball((.205, .675, -.248), .019, 'black', 8 if LOW else 12, 6 if LOW else 8)
# drive line and seat
f.tube([(0, .36, .20), (0, .385, -.92)], .036, 'steel', segs=0)
seat = [(.56, .10), (.50, .17), (.40, .19)]


def seat_pt(u, v):
    a = lerp(-1.9, 1.9, u)
    y = lerp(.30, 1.10, v)
    w = curve([(.30, .185), (.55, .185), (.75, .20), (.95, .235), (1.10, .215)], y)
    d = curve([(.30, .22), (.7, .17), (1.10, .14)], y)
    zc = curve([(.30, -.60), (.60, -.68), (1.10, -.76)], y)
    k = 1.0 if abs(a) < 1.35 else 1.0 - (abs(a) - 1.35) * .10
    return (math.sin(a) * w * k, y, zc - math.cos(a) * d)


f.sheet(seat_pt, 8 if LOW else 16, 5 if LOW else 8, .012, 'seat', 'seat', flip=False)
for s in (1, -1):    # head surround
    f.sheet(lambda u, v: (s * lerp(.180, .192, u), lerp(1.08, lerp(1.27, 1.15, smooth(.1, 1, u)), v), lerp(-.84, -.70, u)),
            4, 2, .032, 'seat', 'seat')
f.box((0, 1.20, -.86), (.37, .20, .035), 'seat', bevel=.012)
# fire bottle
f.tube([(-.20, .202, -.20), (-.20, .206, -.42)], .042, 'anod_red', segs=0)
# rock screen: thin upright wires on two cross bars
n = 7 if LOW else 13
for k in range(n):
    x = lerp(-.235, .235, k / (n - 1))
    f.tube([(x, 1.00, -.012), (x * .97, 1.385, -.235)], .0016 if LOW else .0012, 'steel', segs=0, sides=3 if LOW else 5)
for y in (1.12, 1.26):
    z = lerp(-.005, -.235, (y - 1.0) / .39)
    f.tube([(-.268 + (y - 1.02) * .06, y, z), (.268 - (y - 1.02) * .06, y, z)], .0032, 'steel', segs=0)
# steering box, pitman arm and the drag link that runs down the left side
f.box((.255, .70, -.02), (.09, .09, .13), 'mag', bevel=.012)
f.tube([(0, .846, .012), (.255, .73, -.03)], .010, 'steel', segs=0)        # cross shaft from the column
f.ball((0, .846, .012), .017, 'steel', 8, 6)
f.tube([(.30, .70, -.02), (.392, .70, -.02)], .015, 'steel', segs=0)
f.box((.392, .635, -.01), (.014, .17, .035), 'alu', bevel=.004)
f.tube([(.399, .565, .0), (.46, .43, .985)], .0125, 'alu', segs=0)
f.ball((.399, .565, .0), .018, 'steel', 6, 4)
f.ball((.46, .43, .985), .018, 'steel', 6, 4)

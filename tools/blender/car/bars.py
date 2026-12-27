"""Bumpers, nerf bars and both axles."""
import math

from car.base import CARRIER, FR_Y, HUB, LOW, axle_y, both, kit, low_y, rail_x, rx

# --- bumpers and nerf bars
BAR, STAY = .0130, .0098      # thin bent stainless tube
bf = kit.part('bumper_front', (0, .36, 1.36))
bf.tube([(.21, .43, 1.30), (.205, .43, 1.606), (-.205, .43, 1.606), (-.21, .43, 1.30)], BAR, 'chrome', bend=.09)
bf.tube([(.22, .20, 1.31), (.205, .245, 1.606), (-.205, .245, 1.606), (-.22, .20, 1.31)], BAR, 'chrome', bend=.09)
both(lambda s: bf.tube([(s * .10, .43, 1.606), (s * .10, .245, 1.606)], STAY, 'chrome', segs=0))

br = kit.part('bumper_rear', (0, .52, -1.32))
br.tube([(.270, .374, -1.49), (.306, .60, -1.54), (.265, .60, -1.886), (-.265, .60, -1.886), (-.306, .60, -1.54), (-.270, .374, -1.49)], BAR,
        'chrome', bend=.08)                                           # the top hoop stands on the lower bar, clear of the tank
br.tube([(.245, .33, -1.28), (.27, .37, -1.50), (.24, .42, -1.886), (-.24, .42, -1.886), (-.27, .37, -1.50), (-.245, .33, -1.28)], BAR,
        'chrome', bend=.12)
both(lambda s: br.tube([(s * .17, .42, -1.886), (s * .17, .60, -1.886)], STAY, 'chrome', segs=0))


def nerf(s):
    # One bent bar: out from the lower rail, back and up in front of the rear tire, and in to an upright. Two stays.
    n = kit.part('nerf_left' if s > 0 else 'nerf_right', (s * .31, .27, .50))
    o = .606 if s > 0 else .686
    n.tube([(s * rail_x(.50), low_y(.50), .50), (s * (o - .03), .275, .16), (s * o, .36, -.46), (s * rail_x(-.35), .53, -.35)], BAR,
           'chrome', bend=.13)
    stay = (s * (o - .012), .325, -.21)
    n.tube([(s * rail_x(-.40), low_y(-.40), -.40), stay], STAY, 'chrome', segs=0)
    n.tube([(s * rail_x(.10), .60, .10), stay], STAY, 'chrome', segs=0)
    for y, z in ((.500, -.372), (.565, .063)):                          # collars where the two bars pass through the side panel
        n.lathe([(.012, -.004), (.027, -.004), (.027, .004), (.012, .007)], (s * .344 if z < 0 else s * .338, y, z), (s, 0, 0), 'alu',
                segs=8 if LOW else 16)


both(nerf)

# --- axles
af = kit.part('axle_front', (0, FR_Y, 1.10))
af.tube([(-.51, FR_Y, 1.10), (.51, FR_Y, 1.10)], .0335, 'chrome', segs=0, sides=8 if LOW else 18)
for s in (1, -1):
    af.tube([(s * .515, .262, 1.10), (s * .505, .426, 1.095)], .020, 'alu', segs=0)                     # kingpin
    af.box((s * .54, FR_Y, 1.10), (.05, .10, .075), 'alu', bevel=.012)
    af.tube([(s * .55, FR_Y, 1.10), (s * .62, FR_Y, 1.10)], .022, 'steel', segs=0)
    af.box((s * .455, FR_Y, 1.10), (.024, .16, .085), 'alu', bevel=.006)                                  # radius rod and shock bracket
    af.tube([(s * .455, .372, 1.125), (s * .455, .372, 1.165)], .012, 'bolt', segs=0)
    # steering arm: a flat plate reaching forward from the kingpin to the tie rod
    af.tube([(s * .512, .276, 1.11), (s * .492, .272, 1.255)], .0165, 'alu', segs=0)
    af.ball((s * .490, .272, 1.262), .021, 'chrome', 8, 6)
    af.tube([(s * .490, .272, 1.262), (s * .425, .272, 1.262)], .0115, 'steel', segs=0)
af.tube([(-.43, .272, 1.262), (.43, .272, 1.262)], .0165, 'alu', segs=0)                             # tie rod
af.tube([(.515, .400, 1.09), (.46, .43, .985)], .014, 'alu', segs=0)
af.lathe([(.055, -.006), (.135, -.006), (.135, .006), (.055, .006), (.055, -.006)], (.505, FR_Y, 1.10), (1, 0, 0), 'steel')
af.box((.505, .444, 1.06), (.05, .07, .09), 'gold', rx(.5), bevel=.01)

ar = kit.part('axle_rear', (0, axle_y(0), -1.10))
left, right = HUB['rl'][0] - .05, HUB['rr'][0] + .055                     # it ends inside each hub
ar.tube([(right, axle_y(right), -1.10), (left, axle_y(left), -1.10)], .030, 'steel', segs=0)
# quick-change centre section
ar.lathe([(0, -.13), (.05, -.13), (.06, -.10), (.125, -.055), (.135, 0), (.125, .055), (.06, .10), (.05, .13), (0, .13)],
         (0, axle_y(0), -1.10), (1, 0, 0), 'mag', segs=14 if LOW else 28)
ar.box((0, axle_y(0) - .02, -1.245), (.15, .20, .05), 'mag', bevel=.02)
ar.lathe([(.078, 0), (.078, .016), (.06, .022), (0, .022)], (0, axle_y(0) - .02, -1.268), (0, 0, -1), 'alu', segs=12 if LOW else 26)
for k in range(0 if LOW else 6):
    a = k * math.pi / 3
    ar.lathe([(.008, 0), (.008, .010), (0, .012)], (.068 * math.cos(a), axle_y(0) - .02 + .068 * math.sin(a), -1.284), (0, 0, -1),
             'bolt', segs=6)
ar.tube([(0, axle_y(0), -.97), (0, .388, -.90)], .055, 'mag', segs=0, r_end=.04)
for s in (1, -1):
    ar.lathe([(.034, -.035), (.062, -.03), (.066, 0), (.062, .03), (.034, .035)], (s * CARRIER[s], axle_y(s * CARRIER[s]), -1.10), (1, 0, 0), 'alu')
    ar.box((s * CARRIER[s], axle_y(s * CARRIER[s]), -1.10), (.02, .24, .05), 'alu', bevel=.006)
ar.lathe([(.05, -.006), (.14, -.006), (.14, .006), (.05, .006), (.05, -.006)], (-.30, axle_y(-.3), -1.10), (1, 0, 0), 'steel')
ar.box((-.30, axle_y(-.3) + .10, -1.02), (.06, .08, .09), 'anod_red', rx(-.6), bevel=.01)

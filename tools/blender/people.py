"""The crowd: people sitting and standing in the stands, built from a seed so no two are quite alike.

`fine` people are for the seats next to a camera. The rest use the same poses with fewer corners.
Local axes: +Z is the way the person faces, y = 0 is the floor under their feet.
"""
import math
import random

from mathutils import Matrix, Vector as V

from mesh_kit import lerp, smooth

SHIRTS = ['black'] * 4 + ['grey'] * 2 + ['denim'] * 2 + ['camo'] * 2 + ['maroon', 'blue', 'green', 'khaki', 'teal', 'purple', 'white', 'cream', 'red', 'orange']
LEGS = ['denim', 'denim', 'denim', 'khaki', 'black', 'camo']
SKIN = ['skin1', 'skin1', 'skin1', 'skin2', 'skin3']
HAIR = ['hairdark', 'hairdark', 'hairdark', 'hairlight', 'hairlight', 'grey']
CAPS = ['black', 'black', 'grey', 'camo', 'red', 'blue', 'white', 'khaki']


def rx(a):
    return Matrix.Rotation(a, 3, 'X')


def ry(a):
    return Matrix.Rotation(a, 3, 'Y')


class Person:
    def __init__(self, part, spot, face, seated, seed, fine):
        r = self.r = random.Random(seed)
        self.part, self.spot, self.seated, self.fine = part, spot, seated, fine
        self.size = r.uniform(.90, 1.07)
        self.wide = r.uniform(.92, 1.18)
        self.turn = ry(face + r.uniform(-.35, .35))
        self.lean = rx(r.uniform(-.06, .34) if seated else r.uniform(-.04, .10))
        self.hip = .54 if seated else .90
        self.shirt = r.choice(SHIRTS)
        self.legs = r.choice(LEGS)
        self.skin = r.choice(SKIN)
        self.hair = r.choice(HAIR)
        self.bare = r.random() < .5                      # short sleeves
        self.hooded = not self.bare and r.random() < .55
        self.sleeve = r.choice(SHIRTS) if r.random() < .16 else self.shirt
        self.lower_body()
        self.torso()
        self.arms()
        self.head()

    # -- where things are ------------------------------------------------
    def low(self, p):
        """A point measured from the floor."""
        return self.spot + self.turn @ (V(p) * self.size)

    def high(self, p):
        """A point on the leaning upper body, measured from the hips. The back rounds as it goes up."""
        p = V(p)
        bent = V((p.x, p.y, p.z + .05 * smooth(.15, .60, p.y)))
        return self.spot + self.turn @ ((V((0, self.hip, 0)) + self.lean @ bent) * self.size)

    def limb(self, points, radii, mat, sides=9):
        radii = [x * self.size for x in radii]
        if self.fine:
            self.part.limb(points, radii, mat, sides + 3)
            return
        # From across the track: a few flat-sided rings, straight from joint to joint.
        n = 4 if sides < 10 else 5
        rings = []
        for i, at in enumerate(points):
            along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = along.cross(V((0, 0, 1)) if abs(along.z) < .8 else V((0, 1, 0))).normalized()
            front = along.cross(side)
            rings.append([at + (side * math.cos(2 * math.pi * k / n) + front * math.sin(2 * math.pi * k / n)) * radii[i] for k in range(n)])
        self.part.loft(rings, mat, cap=False)

    # -- the body --------------------------------------------------------
    def lower_body(self):
        apart = self.r.uniform(.085, .15)
        for s in (-1, 1):
            if self.seated:
                tuck = self.r.uniform(-.08, .05)
                hip, knee, ankle = (s * .085, .53, .02), (s * apart, .55, .42), (s * apart, .11, .40 + tuck)
                self.limb([self.low(q) for q in (hip, knee)], [.088, .068], self.legs)
                self.limb([self.low(q) for q in ((s * apart, .58, .425), (s * apart, .34, .425 + tuck / 2), ankle)], [.066, .062, .048], self.legs)
            else:
                step = s * self.r.uniform(0, .06)
                ankle = (s * apart, .10, step)
                self.limb([self.low(q) for q in ((s * .085, .92, 0), (s * .10, .50, .02 + step / 2), ankle)], [.092, .066, .050], self.legs)
            x, y, z = ankle
            if not self.fine:
                continue
            self.limb([self.low((x, y - .055, z - .045)), self.low((x, y - .062, z + .15))], [.046, .040], 'shoe' if 'shoe' in self.part.kit.swatch else 'black', 8)

    def torso(self):
        n = 14 if self.fine else 6
        w = self.wide
        belly = self.r.uniform(0, .035)
        # height above the hips, half width, half depth, how far forward
        rows = [(-.05, .160, .120, 0), (.06, .168 * w, .122 + belly, belly * .5), (.20, .162 * w, .116 + belly, belly * .7), (.34, .188 * w, .118, 0),
                (.425, .200 * w, .102, -.006), (.475, .165 * w, .082, -.008), (.515, .080, .064, 0)]
        if not self.fine:
            rows = [rows[i] for i in (0, 2, 4, 5, 6)]
        rings = []
        for y, wide, deep, ahead in rows:
            ring = []
            for k in range(n):
                a = 2 * math.pi * k / n
                sa, ca = math.sin(a), math.cos(a)
                ring.append(self.high((math.copysign(abs(sa) ** .85, sa) * wide, y, ahead + math.copysign(abs(ca) ** .85, ca) * deep)))
            rings.append(ring)
        self.part.loft(rings, self.shirt)
        self.limb([self.high((0, .49, 0)), self.high((0, .62, .012))], [.056, .052], self.skin, 8)
        if self.hooded:                                  # a hood lying on the shoulders
            self.limb([self.high(q) for q in ((-.105, .515, .02), (-.075, .535, -.075), (0, .520, -.110), (.075, .535, -.075), (.105, .515, .02))],
                      [.026, .040, .052, .040, .026], self.shirt, 8)
        elif self.fine and not self.bare:                # jacket collar
            self.limb([self.high(q) for q in ((-.075, .515, .045), (-.080, .535, -.020), (0, .545, -.066), (.080, .535, -.020), (.075, .515, .045))],
                      [.014, .018, .018, .018, .014], self.sleeve, 6)
        if self.fine:                                    # shirt hem over the belt
            self.limb([self.high((math.sin(a) * .166, -.045, math.cos(a) * .126)) for a in [2 * math.pi * k / 10 for k in range(11)]], [.012] * 11, self.shirt, 6)

    def arm(self, s, elbow, hand):
        shoulder = self.high((s * .178 * self.wide, .425, -.004))
        elbow, hand = self.high(elbow), self.high(hand)
        middle = shoulder.lerp(elbow, .72)
        if self.bare:
            self.limb([shoulder, middle], [.060, .053], self.sleeve)
            self.limb([shoulder.lerp(elbow, .6), elbow, hand + (hand - elbow) * (0 if self.fine else .25)], [.041, .038, .027], self.skin)
        else:
            self.limb([shoulder, elbow, elbow.lerp(hand, .90)], [.060, .047, .036], self.sleeve)
        reach = (hand - elbow).normalized() * self.size
        if self.fine or not self.bare:
            grip = ((-.012, .026), (.045, .038), (.095, .022)) if self.fine else ((-.03, .034), (.09, .024))
            self.limb([hand + reach * d for d, _ in grip], [q for _, q in grip], self.skin, 8)
        return hand + reach * .05

    def arms(self):
        r = self.r
        pose = r.random()
        w = self.wide
        if pose < (.09 if self.seated else .30):         # both up, cheering
            for s in (-1, 1):
                self.arm(s, (s * .32 * w, .64, .06), (s * r.uniform(.17, .30), .92, .07))
        elif pose < (.16 if self.seated else .45):       # one fist up
            s = r.choice((-1, 1))
            self.arm(s, (s * .30 * w, .60, .09), (s * .24, .87, .13))
            self.arm(-s, (-s * .25 * w, .18, .03), (-s * .14, .06, .25))
        elif pose < .34:                                 # a drink in one hand
            s = r.choice((-1, 1))
            hand = self.arm(s, (s * .25 * w, .17, .07), (s * .13, .27, .29))
            self.arm(-s, (-s * .25 * w, .16, .02), (-s * .11, .05, .26))
            cup = self.turn @ V((0, .055, .02)) * self.size
            self.limb([hand - cup * .8, hand + cup], [.030, .038], r.choice(('white', 'red', 'blue')), 10)
        elif pose < .50:                                 # arms folded
            for s in (-1, 1):
                self.arm(s, (s * .25 * w, .19, .08), (-s * .09, .235 + s * .025, .20))
        elif pose < .78 and self.seated:                 # elbows on knees, hands together
            self.arm(1, (.22 * w, .13, .17), (.035, .09, .36))
            self.arm(-1, (-.22 * w, .13, .17), (-.035, .085, .37))
        elif self.seated:                                # hands on thighs
            for s in (-1, 1):
                self.arm(s, (s * .27 * w, .17, .02), (s * .12, .05, .25))
        else:                                            # hands in pockets
            for s in (-1, 1):
                self.arm(s, (s * .29 * w, .16, -.05), (s * .18, -.04, .06))

    # -- the head ---------------------------------------------------------
    def head(self):
        r, part, k = self.r, self.part, self.size
        look = self.turn @ ry(r.uniform(-.55, .55)) @ rx(r.uniform(-.05, .22))
        centre = self.high((0, .70, .035))
        nu, nv = (16, 11) if self.fine else (6, 5)

        def skull(d, q):
            x, y, z = q
            jaw = smooth(.15, -.95, d.y)                 # narrower toward the chin, which comes forward
            return look @ V((x * (1 - .30 * jaw), y, z * (1 - .16 * jaw) + .016 * jaw))

        def put(p):
            return centre + look @ (V(p) * k)
        part.ball(centre, (.076 * k, .118 * k, .096 * k), self.skin, nu, nv, warp=skull)
        if self.fine:
            part.limb([put((0, .020, .088)), put((0, -.022, .108))], [.009 * k, .015 * k], self.skin, 6)       # nose
            for s in (-1, 1):
                part.limb([put((s * .074, .018, -.004)), put((s * .080, -.022, -.002))], [.013 * k, .010 * k], self.skin, 6)
                part.box(put((s * .031, .022, .086)), V((.022, .009, .010)) * k, 'hairdark', look)               # eyes, in shade
        if r.random() < .28 and self.fine:                             # beard
            part.ball(centre, (.081 * k, .124 * k, .103 * k), self.hair, nu, nv, warp=skull,
                      keep=lambda u, v: v > .64 and min(u, 1 - u) < .27)
        capped, long = r.random() < .55, r.random() < .32
        if long:                                         # hair down the back
            self.limb([put((0, .060, -.070)), put((0, -.040, -.098)), put((0, -.150, -.092)), put((0, -.215, -.080))], [.055, .064, .052, .022], self.hair, 9)
        # u is 0 at the face and .5 at the back of the head, so the hairline drops from the brow to the neck.
        grow = 1.0 if self.fine else 1.03
        part.ball(centre, (.083 * k * grow, .127 * k * grow, .105 * k * grow), self.hair, nu, nv, warp=skull,
                  keep=lambda u, v: v < lerp(.30, .66, smooth(.16, .34, min(u, 1 - u))))
        if capped:
            cap = r.choice(CAPS)
            back = r.random() < .16                      # worn backwards
            tilt = rx(-.12)

            def crown(d, q):
                return look @ (tilt @ V((q.x, q.y, q.z)))
            part.ball(put((0, .026, -.004)), (.092 * k, .112 * k, .112 * k), cap, nu, nv, warp=crown, keep=lambda u, v: v < .5)
            way = -1 if back else 1

            def bill(u, v):
                a = lerp(-1.05, 1.05, u)
                out = .098 + .078 * v * math.cos(a * .8)
                return put((math.sin(a) * (.086 + .006 * v), .036 - .020 * v - .020 * (math.sin(a) ** 2), way * (math.cos(a) * out)))
            if self.fine:
                part.sheet(bill, 6, 2, .006, cap, cap, flip=way < 0)
            else:
                part.loft([[V(bill(u, v)) for v in (0, 1)] for u in (0, .5, 1)], cap, cap=False, closed_ring=False)
            if self.fine:
                part.ball(put((0, .136, -.018)), .009 * k, cap, 6, 4)


def person(part, spot, face, seated, seed, fine=False):
    first = len(part.verts)
    Person(part, spot, face, seated, seed, fine)
    # Everyone sways to their own beat. The number travels to the game in the light's fourth channel.
    part.beats += [random.Random(seed + 1).random()] * (len(part.verts) - first)

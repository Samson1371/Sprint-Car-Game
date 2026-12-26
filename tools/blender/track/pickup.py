"""The track crew's pickups: 1.95 x 5.3 m plus the push bumper, as in docs/CAR-CONTRACT.md. +Z is the nose."""
import math

from mathutils import Vector as V
from mesh_kit import curve, lerp

from track.base import kit, ry
from track.parts import glow, props, quad

WHEEL_Z, WHEEL_Y, ARCH = 1.65, .40, .51
TAIL, NOSE = -2.58, 2.60
BELT = [(TAIL, 1.18), (-.55, 1.18), (.95, 1.17), (1.8, 1.13), (NOSE, 1.03)]      # top edge of the body side
WIDE = [(TAIL, .925), (-2.3, .945), (0, .950), (2.1, .945), (NOSE, .895)]        # half width at the widest
BULGE = [(.38, .955), (.62, .985), (.86, 1.0), (1.02, .985), (1.18, .965)]       # how the side curves in above and below
FLOOR = .78                                                                       # of the bed
CAB = {'base': (-.50, 1.04, 1.17, .85), 'top': (-.40, .42, 1.75, .69)}            # back, front, height, half width


class Pickup:
    def __init__(self, at, heading, paint):
        self.at, self.turn, self.paint = V(at), ry(heading), paint

    def put(self, q):
        return self.at + self.turn @ V(q)

    # -- pieces ----------------------------------------------------------
    def grid(self, rows, uvs, out):
        """A curved sheet through rows of points, facing `out`, which may be a direction or a function of a point."""
        ids = [[props._v(self.put(q), (1, 0, 1)) for q in row] for row in rows]
        for i in range(len(rows) - 1):
            for j in range(len(rows[0]) - 1):
                c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                a, b, d, e = (V(rows[m][n]) for m, n in c)
                face = (d - a).cross(e - b)
                if face.dot(V(out(a) if callable(out) else out)) < 0:
                    c.reverse()
                props._f([ids[m][n] for m, n in c], [uvs[m][n] for m, n in c])

    def plate(self, pts, uv, out):
        """One flat piece. `uv` is a swatch name or four places on the sheet."""
        a, b, c = (V(q) for q in pts[:3])
        uv = [kit.swatch[uv]['uv']] * len(pts) if isinstance(uv, str) else uv
        if (b - a).cross(c - a).dot(V(out)) < 0:
            pts, uv = pts[::-1], uv[::-1]
        quad(props, [self.put(q) for q in pts], uv)

    def box(self, c, size, mat, bevel=.0, part=props):
        part.box(self.put(c), size, mat, self.turn, bevel=bevel)

    def on(self, rect, u, v):
        return kit.rect_uv(f'{rect}{self.paint}', u, v)

    # -- the truck -------------------------------------------------------
    def sides(self):
        stations = {TAIL, -2.4, -.56, -.52, -.1, .5, .98, 2.3, 2.5, NOSE, -.9, .8}
        for hub in (-WHEEL_Z, WHEEL_Z):
            stations |= {round(hub + ARCH * math.cos(math.radians(a)), 4) for a in range(0, 181, 20)}
        stations = sorted(stations)

        def low(z):
            away = min(abs(z - WHEEL_Z), abs(z + WHEEL_Z))
            return WHEEL_Y + math.sqrt(max(0, ARCH ** 2 - away ** 2)) if away < ARCH + .001 else .40

        def skin(z, y):
            lip = .012 if low(z) > .45 and y < low(z) + .05 else 0
            return min(.955, curve(WIDE, z) * curve(BULGE, y) + lip)
        for s in (-1, 1):
            rows, uvs = [], []
            for z in stations:
                ys = [lerp(low(z), curve(BELT, z), f) for f in (0, .16, .42, .72, 1)]
                rows.append([(s * skin(z, y), y, z) for y in ys])
                uvs.append([self.on('side', (2.66 - z) / 5.28, (1.22 - y) / .84) for y in ys])
            self.grid(rows, uvs, (s, 0, 0))
            dark = kit.swatch['black']['uv']
            for hub in (-WHEEL_Z, WHEEL_Z):
                arc = [(hub + ARCH * math.cos(math.radians(a)), WHEEL_Y + ARCH * math.sin(math.radians(a))) for a in range(0, 181, 30)]
                self.grid([[(s * .945, y, z), (s * .60, y, z)] for z, y in arc], [[dark, dark]] * len(arc),
                          lambda q, hub=hub: V((0, WHEEL_Y - q.y, hub - q.z)))
                props.lathe([(.37, -.13), (.40, -.09), (.40, .09), (.375, .13), (.25, .125), (.23, .07), (0, .09)],
                            self.put((s * .79, WHEEL_Y, hub)), self.turn @ V((s, 0, 0)), 'rubber', segs=16, disc_rect='truckwheel', disc_r=.40)
            self.plate([(s * .80, .16, -2.22), (s * .93, .16, -2.22), (s * .93, .5, -2.19), (s * .80, .5, -2.19)], 'black', (0, 0, 1))
            door = [(s * (skin(z, y) + .006), y, z) for z, y in ((.80, .74), (.24, .74), (.24, 1.0), (.80, 1.0))]
            across = (0, 1, 1, 0) if s > 0 else (1, 0, 0, 1)      # reads left to right from either side
            self.plate(door, [kit.rect_uv('doorsign', u, v) for u, v in zip(across, (1, 1, 0, 0))], (s, 0, 0))
            self.box((s * .895, 1.29, .84), (.15, .17, .08), 'black', .02)
        self.box((0, .59, 0), (1.2, .34, 5.0), 'black')

    def nose(self):
        def front(x):
            return NOSE + .06 * (1 - (x / .895) ** 2)
        xs = [-.895, -.62, -.56, 0, .56, .62, .895]
        rows, uvs = [], []
        for f in (0, .25, .5, .75, .94, 1):
            row = []
            for x in xs:
                z = lerp(1.0, front(x), f)
                wide = curve(WIDE, z) * .966 / .895
                row.append((x * wide, curve(BELT, min(z, NOSE)) + (.05 if abs(x) < .6 else .022 if abs(x) < .7 else 0) * (1 - f ** 6), z))
            rows.append(row)
            uvs.append([self.on('top', .5 + x * .54, 1 - f) for x in xs])
        self.grid(rows, uvs, (0, 1, 0))
        rows = [[(x * w, y, front(x) + dz) for x in xs] for y, w, dz in ((.50, .97, -.03), (.62, 1, 0), (.86, 1, .01), (1.03, .966, 0))]
        self.grid(rows, [[self.on('front', .5 - x * .55, (1.03 - y) / .53) for x in xs] for y in (.50, .62, .86, 1.03)], (0, 0, 1))
        for s in (-1, 1):
            self.box((s * .70, .885, 2.655), (.25, .12, .02), 'warm', part=glow)
        self.box((0, .55, 2.70), (1.86, .19, .13), 'chrome', .04)
        # the push bumper: a rubber faced plate on a welded frame
        for x in (-.46, .46):
            props.tube([self.put((x, .54, 2.72)), self.put((x, .54, 2.98))], .035, 'steel', sides=6, segs=0)
            props.tube([self.put((x, 1.0, 2.99)), self.put((x, .90, 2.90)), self.put((x, .54, 2.76))], .028, 'steel', sides=6, segs=0)
        self.box((0, .72, 2.995), (1.56, .60, .05), 'steel', .012)
        self.box((0, .72, 3.06), (1.46, .46, .08), 'rubber', .025)

    def cab(self):
        (b0, b1, by, bx), (t0, t1, ty, tx) = CAB['base'], CAB['top']
        paint = self.on('top', .5, .5)

        def glazed(corners, windows, out):
            """A wall of the cab from its four corners (low left, low right, high right, high left) with glass let into it."""
            bl, br, tr, tl = (V(q) for q in corners)

            def at(u, v):
                return lerp(lerp(bl, br, u), lerp(tl, tr, u), v)
            us = sorted({0, 1, *(w for u0, u1 in windows for w in (u0, u1))})
            vs = (0, .10, .88, 1)
            sink = V(out).normalized() * -.018
            for u0, u1 in zip(us, us[1:]):
                for v0, v1 in zip(vs, vs[1:]):
                    ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
                    if v0 != .10 or (u0, u1) not in windows:
                        self.plate([at(*q) for q in ring], [self.on('top', .1 + .8 * u, .9 - .8 * v) for u, v in ring], out)
                        continue
                    self.plate([at(*q) + sink for q in ring], [kit.rect_uv('glass', (u - u0) / (u1 - u0), 1 - (v - v0) / (v1 - v0)) for u, v in ring], out)
                    middle = at((u0 + u1) / 2, (v0 + v1) / 2)
                    for q, r in zip(ring, ring[1:] + ring[:1]):
                        self.plate([at(*q), at(*r), at(*r) + sink, at(*q) + sink], 'black', middle - (at(*q) + at(*r)) / 2)
        glazed([(-bx, by, b1), (bx, by, b1), (tx, ty, t1), (-tx, ty, t1)], [(.05, .95)], (0, .7, 1))
        glazed([(-bx, by, b0), (bx, by, b0), (tx, ty, t0), (-tx, ty, t0)], [(.10, .90)], (0, .1, -1))
        for s in (-1, 1):
            glazed([(s * bx, by, b0), (s * bx, by, b1), (s * tx, ty, t1), (s * tx, ty, t0)], [(.08, .31), (.37, .93)], (s, .3, 0))
            sill = [(s * bx, by, b0), (s * bx, by, b1), (s * curve(WIDE, b1) * .966, by + .002, b1), (s * curve(WIDE, b0) * .966, by + .008, b0)]
            self.plate(sill, [paint] * 4, (0, 1, 0))
        rows, uvs = [], []
        for f in (0, .12, .5, .88, 1):
            rows.append([(x * tx, ty + .045 * (1 - x ** 4) * (1 - (2 * f - 1) ** 6), lerp(t0, t1, f)) for x in (-1, -.85, 0, .85, 1)])
            uvs.append([self.on('top', .5 + x * .45, .95 - .9 * f) for x in (-1, -.85, 0, .85, 1)])
        self.grid(rows, uvs, (0, 1, 0))
        # the amber light every push truck carries
        self.box((0, 1.81, .02), (.92, .04, .20), 'black')
        for s in (-1, 1):
            self.box((s * .27, 1.865, .02), (.36, .08, .16), 'orange', part=glow)

    def bed(self):
        inside, front, back = .80, -.54, -2.50
        top = 1.18
        self.plate([(-inside, FLOOR, front), (inside, FLOOR, front), (inside, FLOOR, back), (-inside, FLOOR, back)],
                   [kit.rect_uv('bedfloor', u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))], (0, 1, 0))
        self.plate([(-inside, FLOOR, front), (inside, FLOOR, front), (inside, top, front), (-inside, top, front)], [self.on('top', u, v) for u, v in ((.1, .9), (.9, .9), (.9, .6), (.1, .6))], (0, 0, -1))
        self.plate([(-inside, FLOOR, back), (inside, FLOOR, back), (inside, top - .02, back), (-inside, top - .02, back)], [self.on('top', u, v) for u, v in ((.1, .9), (.9, .9), (.9, .6), (.1, .6))], (0, 0, 1))
        for s in (-1, 1):
            self.plate([(s * inside, FLOOR, front), (s * inside, FLOOR, back), (s * inside, top, back), (s * inside, top, front)], [self.on('top', u, v) for u, v in ((.1, .9), (.9, .9), (.9, .6), (.1, .6))], (-s, 0, 0))
            self.plate([(s * inside, top, front), (s * inside, top, back), (s * .905, top, back), (s * .915, top, front)], 'black', (0, 1, 0))
            self.box((s * .68, FLOOR + .10, -WHEEL_Z), (.25, .24, 1.0), 'black', .04)
            self.box((s * .865, .98, TAIL - .012), (.085, .24, .03), 'red', part=glow)
        self.plate([(-.915, top, back), (.915, top, back), (.895, top, TAIL), (-.895, top, TAIL)], 'black', (0, 1, 0))
        xs, ys = (-.895, -.4, .4, .895), (.60, .80, 1.0, 1.18)
        self.grid([[(x, y, TAIL) for x in xs] for y in ys], [[self.on('tailgate', .5 + x / 1.8, (1.18 - y) / .58) for x in xs] for y in ys], (0, 0, -1))
        self.box((0, .54, -2.585), (1.80, .17, .13), 'galv', .03)

    def load(self):
        """What the crew threw in the back. It differs a little from truck to truck."""
        self.box((0, 1.17, -.80), (1.70, .26, .40), 'galv' if self.paint % 2 else 'black', .03)
        if self.paint != 2:
            props.lathe([(.38, -.11), (.40, -.07), (.40, .07), (.37, .11), (.24, .10), (.22, .04), (0, .05)],
                        self.put((-.12, FLOOR + .12, -2.02)), (0, 1, 0), 'rubber', segs=14, disc_rect='truckwheel', disc_r=.40)
        for k, mat in enumerate(('red', 'yellow') if self.paint else ('red', 'red')):
            self.box((.12 + k * .27, FLOOR + .19, -1.28), (.22, .36, .30), mat, .04)
        if self.paint > 1:
            props.tube([self.put((-.5, FLOOR + .05, -1.2)), self.put((-.42, 1.32, -2.44))], .022, 'straw', sides=5, segs=0)


def truck(at, heading, paint):
    t = Pickup(at, heading, paint)
    for build in (t.sides, t.nose, t.cab, t.bed, t.load):
        build()

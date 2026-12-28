"""Shared modelling kit for the Blender build scripts.

Everything is built in GAME coordinates: metres, +Y up, +Z forward, +X to the car's left.
Blender wants +Z up with the nose toward -Y, so to_blender() is applied once, when a part is
turned into a mesh. The glTF exporter (export_yup) turns it back.
"""
import math
import random

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

V = Vector
ATLAS = 2048.0


def to_blender(p):
    return (p[0], -p[2], p[1])


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def curve(table, x):
    """Smooth 1D interpolation through a sorted list of (x, value)."""
    if x <= table[0][0]:
        return table[0][1]
    for i in range(len(table) - 1):
        x0, v0 = table[i]
        x1, v1 = table[i + 1]
        if x <= x1:
            t = (x - x0) / (x1 - x0)
            m0 = (v1 - table[i - 1][1]) / (x1 - table[i - 1][0]) if i > 0 else (v1 - v0) / (x1 - x0)
            m1 = (table[i + 2][1] - v0) / (table[i + 2][0] - x0) if i + 2 < len(table) else (v1 - v0) / (x1 - x0)
            h = x1 - x0
            t2, t3 = t * t, t * t * t
            return (2*t3 - 3*t2 + 1)*v0 + (t3 - 2*t2 + t)*h*m0 + (-2*t3 + 3*t2)*v1 + (t3 - t2)*h*m1
    return table[-1][1]


def fillet_path(pts, radius, segs):
    """Round the inner corners of a polyline, the way a tube bender would."""
    pts = [V(p) for p in pts]
    if radius <= 0 or segs < 1 or len(pts) < 3:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p, a, b = pts[i], pts[i - 1], pts[i + 1]
        da, db = (a - p), (b - p)
        la, lb = da.length, db.length
        da.normalize()
        db.normalize()
        ang = da.angle(db)
        if ang > math.pi - 0.05:
            out.append(p)
            continue
        cut = min(radius / math.tan(ang / 2), la * 0.48, lb * 0.48)
        s, e = p + da * cut, p + db * cut
        for k in range(segs + 1):
            t = k / segs
            out.append(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t)
    out.append(pts[-1])
    return out


class Part:
    """Collects geometry for one named object."""

    def __init__(self, name, pivot, kit):
        self.name = name
        self.pivot = V(pivot)
        self.kit = kit
        self.verts = []
        self.mat = []      # (roughness, metalness, mud multiplier) per vertex
        self.faces = []
        self.uvs = []      # one list of (u, v) per face
        self.flat = []     # force flat shading
        self.xform = None  # optional Matrix applied to everything added
        self.ends = []     # open tube ends: (point, radius, one of the tube's faces), checked by loose_ends.py

    # -- low level -------------------------------------------------------
    def _v(self, p, m):
        p = V(p)
        if self.xform is not None:
            p = self.xform @ p
        self.verts.append(p)
        self.mat.append(m)
        return len(self.verts) - 1

    def _f(self, idx, uv, flat=False):
        self.faces.append(tuple(idx))
        self.uvs.append(uv)
        self.flat.append(flat)

    def _look(self, mat):
        s = self.kit.swatch[mat]
        return (s['r'], s['m'], s.get('mud', 1.0)), s['uv']

    # -- shapes ----------------------------------------------------------
    def tube(self, pts, r, mat='frame', sides=None, bend=0.06, segs=None, caps=True, r_end=None, closed=False,
             fade=None, free=False):
        """fade: list of materials the colour runs through from start to end, for heat-stained pipe.
        free: this tube is meant to end in open air, so the loose end check skips it."""
        k = self.kit
        first_face = len(self.faces)
        sides = sides or k.tube_sides(r)
        segs = k.bend_segs if segs is None else segs
        path = [V(p) for p in pts] if closed else fillet_path(pts, bend, segs)
        n = len(path)
        look, uv = self._look(mat)
        tang = []
        for i in range(n):
            if closed:
                d = path[(i + 1) % n] - path[i - 1]
            elif i == 0:
                d = path[1] - path[0]
            elif i == n - 1:
                d = path[-1] - path[-2]
            else:
                d = (path[i + 1] - path[i]).normalized() + (path[i] - path[i - 1]).normalized()
            tang.append(d.normalized())
        ref = V((0, 1, 0)) if abs(tang[0].y) < 0.9 else V((1, 0, 0))
        nrm = (ref - tang[0] * ref.dot(tang[0])).normalized()
        rings = []
        for i in range(n):
            t = tang[i]
            nrm = (nrm - t * nrm.dot(t)).normalized()
            bi = t.cross(nrm)
            rad = r if r_end is None else lerp(r, r_end, i / (n - 1))
            ring = []
            for s in range(sides):
                a = 2 * math.pi * s / sides
                ring.append(self._v(path[i] + (nrm * math.cos(a) + bi * math.sin(a)) * rad, look))
            rings.append(ring)
        for i in range(n if closed else n - 1):
            a, b = rings[i], rings[(i + 1) % n]
            tone = uv if fade is None else k.swatch[fade[min(len(fade) - 1, int(i / (n - 1) * len(fade)))]]['uv']
            for s in range(sides):
                s2 = (s + 1) % sides
                self._f((a[s], a[s2], b[s2], b[s]), [tone] * 4)
        if caps and not closed:
            self._f(tuple(reversed(rings[0])), [uv] * sides, True)
            self._f(tuple(rings[-1]), [uv] * sides, True)
        if not closed and not free:
            place = (lambda q: q) if self.xform is None else (lambda q: self.xform @ q)
            for at, rad in ((path[0], r), (path[-1], r if r_end is None else r_end)):
                self.ends.append((place(at), rad, first_face))

    def lathe(self, profile, origin, axis=(1, 0, 0), mat='alu', segs=None, disc_rect=None, disc_r=1.0, mirror_u=False,
              cap_start=False, cap_end=False):
        """Spin (radius, offset-along-axis) pairs. disc_rect maps a round picture onto the face."""
        segs = segs or self.kit.lathe_segs
        ax = V(axis).normalized()
        up = V((0, 1, 0)) if abs(ax.y) < 0.9 else V((0, 0, 1))
        up = (up - ax * up.dot(ax)).normalized()
        side = ax.cross(up)
        o = V(origin)
        look, uv = self._look(mat)

        def duv(rad, a):
            if disc_rect is None:
                return uv
            su = -1 if mirror_u else 1
            return self.kit.rect_uv(disc_rect, 0.5 + su * 0.5 * math.sin(a) * rad / disc_r,
                                    0.5 - 0.5 * math.cos(a) * rad / disc_r)
        rings = []
        for rad, off in profile:
            if rad < 1e-5:
                rings.append([self._v(o + ax * off, look)])
            else:
                rings.append([self._v(o + ax * off + (up * math.cos(2 * math.pi * s / segs) +
                                                     side * math.sin(2 * math.pi * s / segs)) * rad, look)
                              for s in range(segs)])
        for i in range(len(rings) - 1):
            a, b = rings[i], rings[i + 1]
            ra, rb = profile[i][0], profile[i + 1][0]
            for s in range(segs):
                s2 = (s + 1) % segs
                a0, a1 = 2 * math.pi * s / segs, 2 * math.pi * (s + 1) / segs
                if len(a) == 1 and len(b) == 1:
                    continue
                if len(a) == 1:
                    self._f((a[0], b[s2], b[s]), [duv(0, 0), duv(rb, a1), duv(rb, a0)])
                elif len(b) == 1:
                    self._f((a[s], a[s2], b[0]), [duv(ra, a0), duv(ra, a1), duv(0, 0)])
                else:
                    self._f((a[s], a[s2], b[s2], b[s]), [duv(ra, a0), duv(ra, a1), duv(rb, a1), duv(rb, a0)])
        if cap_start and len(rings[0]) > 1:
            self._f(tuple(reversed(rings[0])), [uv] * segs, True)
        if cap_end and len(rings[-1]) > 1:
            self._f(tuple(rings[-1]), [uv] * segs, True)

    def box(self, c, size, mat='alu', rot=None, bevel=0.0):
        """Box with an optional chamfer so the edges catch light."""
        look, uv = self._look(mat)
        c, h = V(c), V(size) * 0.5
        R = rot if rot is not None else Matrix.Identity(3)
        b = min(bevel, min(h) * 0.9)
        if b <= 0 or self.kit.low and max(size) < 0.12:
            idx = [self._v(c + R @ V((sx * h.x, sy * h.y, sz * h.z)), look)
                   for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
            for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
                self._f([idx[i] for i in f], [uv] * 4, True)
            return
        ids = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for a in range(3):
                        p = V((sx * (h.x - (0 if a == 0 else b)), sy * (h.y - (0 if a == 1 else b)),
                               sz * (h.z - (0 if a == 2 else b))))
                        ids[(sx, sy, sz, a)] = self._v(c + R @ p, look)
        def quad(q, n):
            p = [self.verts[i] for i in q]
            nn = (p[1] - p[0]).cross(p[2] - p[0])
            want = R @ V(n)
            if self.xform is not None:
                want = self.xform.to_3x3() @ want
            self._f(q if nn.dot(want) > 0 else tuple(reversed(q)), [uv] * len(q), True)
        for a in range(3):
            o1, o2 = (a + 1) % 3, (a + 2) % 3
            for s in (-1, 1):
                q = []
                for (u, w) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k = [0, 0, 0]
                    k[a], k[o1], k[o2] = s, u, w
                    q.append(ids[(*k, a)])
                n = [0, 0, 0]
                n[a] = s
                quad(tuple(q), n)
            for u in (-1, 1):
                for w in (-1, 1):
                    k1, k2 = [0, 0, 0], [0, 0, 0]
                    k1[o1], k1[o2], k1[a] = u, w, -1
                    k2[o1], k2[o2], k2[a] = u, w, 1
                    n = [0, 0, 0]
                    n[o1], n[o2] = u, w
                    quad((ids[(*k1, o1)], ids[(*k2, o1)], ids[(*k2, o2)], ids[(*k1, o2)]), n)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    quad((ids[(sx, sy, sz, 0)], ids[(sx, sy, sz, 1)], ids[(sx, sy, sz, 2)]), (sx, sy, sz))

    def sheet(self, fn, nu, nv, thick=0.004, mat='paint', back='paint_in', front_uv=None, back_uv=None,
              keep=None, flip=False):
        """Panel from fn(u, v) -> point, u and v in 0..1. Both faces plus a rim, with optional holes."""
        look, uv = self._look(mat)
        blook, buv = self._look(back)
        P = [[V(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        N = [[None] * (nv + 1) for _ in range(nu + 1)]
        for i in range(nu + 1):
            for j in range(nv + 1):
                du = P[min(i + 1, nu)][j] - P[max(i - 1, 0)][j]
                dv = P[i][min(j + 1, nv)] - P[i][max(j - 1, 0)]
                nn = du.cross(dv)
                N[i][j] = (nn.normalized() if nn.length > 1e-9 else V((0, 1, 0))) * (-1 if flip else 1)
        A = [[self._v(P[i][j] + N[i][j] * thick * 0.5, look) for j in range(nv + 1)] for i in range(nu + 1)]
        B = [[self._v(P[i][j] - N[i][j] * thick * 0.5, blook) for j in range(nv + 1)] for i in range(nu + 1)]
        ok = [[keep is None or keep((i + .5) / nu, (j + .5) / nv) for j in range(nv)] for i in range(nu)]

        def fu(i, j):
            return front_uv(i / nu, j / nv) if front_uv else uv

        def bu(i, j):
            return back_uv(i / nu, j / nv) if back_uv else buv
        for i in range(nu):
            for j in range(nv):
                if not ok[i][j]:
                    continue
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if flip:
                    q.reverse()
                self._f([A[a][b] for a, b in q], [fu(a, b) for a, b in q])
                q.reverse()
                self._f([B[a][b] for a, b in q], [bu(a, b) for a, b in q])
                for (a, b), (c, d), ni, nj in (((i, j), (i + 1, j), i, j - 1), ((i + 1, j), (i + 1, j + 1), i + 1, j),
                                               ((i + 1, j + 1), (i, j + 1), i, j + 1), ((i, j + 1), (i, j), i - 1, j)):
                    if 0 <= ni < nu and 0 <= nj < nv and ok[ni][nj]:
                        continue
                    e = [A[a][b], B[a][b], B[c][d], A[c][d]]
                    if flip:
                        e.reverse()
                    self._f(e, [fu(a, b), fu(a, b), fu(c, d), fu(c, d)], True)

    def loft(self, rings, mat='paint', uvfn=None, cap=True, closed_ring=True):
        """Skin a list of rings (lists of points, same count)."""
        look, uv = self._look(mat)
        ids = [[self._v(p, look) for p in ring] for ring in rings]
        n = len(rings[0])

        def fuv(face_pts):
            if uvfn is None:
                return [uv] * len(face_pts)
            c = sum((V(p) for p in face_pts), V((0, 0, 0))) / len(face_pts)
            nn = (V(face_pts[1]) - V(face_pts[0])).cross(V(face_pts[2]) - V(face_pts[0]))
            nn = nn.normalized() if nn.length > 1e-12 else V((0, 1, 0))
            return [uvfn(V(p), nn, c) for p in face_pts]
        for i in range(len(rings) - 1):
            for s in range(n if closed_ring else n - 1):
                s2 = (s + 1) % n
                pts = [rings[i][s], rings[i][s2], rings[i + 1][s2], rings[i + 1][s]]
                self._f((ids[i][s], ids[i][s2], ids[i + 1][s2], ids[i + 1][s]), fuv(pts))
        if cap:
            r0 = list(reversed(rings[0]))
            self._f(tuple(reversed(ids[0])), fuv(r0))
            self._f(tuple(ids[-1]), fuv(rings[-1]))

    def limb(self, pts, radii, mat='suit', sides=10, folds=0.0, close_up=False):
        """Round, tapering body shape along a path. close_up: right in front of the helmet camera, so just as fine on Low."""
        low = self.kit.low and not close_up
        sides = max(6, sides - 3 if low else sides)
        path = [V(p) for p in pts]
        fine, fr = [], []
        steps = 2 if low else 4 if not folds else 7
        for i in range(len(path) - 1):
            for k in range(steps):
                t = k / steps
                p0 = path[max(i - 1, 0)]
                p3 = path[min(i + 2, len(path) - 1)]
                a, b = path[i], path[i + 1]
                fine.append(0.5 * ((2 * a) + (b - p0) * t + (2 * p0 - 5 * a + 4 * b - p3) * t * t +
                                   (3 * a - p0 - 3 * b + p3) * t ** 3))
                fr.append(lerp(radii[i], radii[i + 1], t * t * (3 - 2 * t)))
        fine.append(path[-1])
        fr.append(radii[-1])
        look, uv = self._look(mat)
        t0 = (fine[1] - fine[0]).normalized()
        ref = V((0, 1, 0)) if abs(t0.y) < 0.9 else V((1, 0, 0))
        nrm = (ref - t0 * ref.dot(t0)).normalized()
        rings = []
        for i, p in enumerate(fine):
            t = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized()
            nrm = (nrm - t * nrm.dot(t)).normalized()
            bi = t.cross(nrm)
            rings.append([self._v(p + (nrm * math.cos(2 * math.pi * s / sides) +
                                       bi * math.sin(2 * math.pi * s / sides)) * fr[i] *
                                  (1 + folds * math.sin(i * 1.9 + 1.6 * math.sin(2 * math.pi * s / sides)) * math.sin(math.pi * i / (len(fine) - 1))), look)
                          for s in range(sides)])
        for i in range(len(rings) - 1):
            for s in range(sides):
                s2 = (s + 1) % sides
                self._f((rings[i][s], rings[i][s2], rings[i + 1][s2], rings[i + 1][s]), [uv] * 4)
        self._f(tuple(reversed(rings[0])), [uv] * sides)
        self._f(tuple(rings[-1]), [uv] * sides)

    def ball(self, c, r, mat='suit', nu=12, nv=8, uvfn=None, warp=None, keep=None, start=0.0):
        look, uv = self._look(mat)
        if isinstance(r, (int, float)):
            r = (r, r, r)
        c = V(c)
        ids, dirs = [], []
        for j in range(nv + 1):
            th = math.pi * j / nv
            row, drow = [], []
            for i in range(nu + 1):
                ph = start + 2 * math.pi * i / nu
                d = V((math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph)))
                p = V((d.x * r[0], d.y * r[1], d.z * r[2]))
                if warp:
                    p = V(warp(d, p))
                row.append(self._v(c + p, look))
                drow.append((i / nu, j / nv))
            ids.append(row)
            dirs.append(drow)
        for j in range(nv):
            for i in range(nu):
                if keep and not keep((i + .5) / nu, (j + .5) / nv):
                    continue
                q = [(j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)]
                if j == 0:
                    q = [q[0], q[1], q[2]]
                elif j == nv - 1:
                    q = [q[0], q[1], q[3]]
                uvq = [uvfn(*dirs[a][b]) if uvfn else uv for a, b in q]
                self._f([ids[a][b] for a, b in q], uvq)

    def tri_count(self):
        return sum(len(f) - 2 for f in self.faces)


class Kit:
    """Detail level, materials and the final mesh step."""

    def __init__(self, low, swatch, rects):
        self.low = low
        self.swatch = swatch
        self.rects = rects
        self.bend_segs = 2 if low else 5
        self.lathe_segs = 24 if low else 44
        self.parts = {}

    def tube_sides(self, r):
        if self.low:
            return 3 if r < 0.006 else 5 if r < 0.012 else 6 if r < 0.03 else 8
        return 5 if r < 0.006 else 8 if r < 0.012 else 10 if r < 0.03 else 14

    def rect_uv(self, name, u, v):
        """u right, v DOWN inside a named atlas rectangle, kept a hair inside its edge."""
        x, y, w, h = self.rects[name]
        u = min(max(u, 0.004), 0.996)
        v = min(max(v, 0.004), 0.996)
        return ((x + u * w) / ATLAS, 1.0 - (y + v * h) / ATLAS)

    def part(self, name, pivot):
        p = Part(name, pivot, self)
        self.parts[name] = p
        return p


def bake_ao(parts, rays=40, reach=0.7, ground=True, seed=7):
    """Ambient occlusion per vertex, by casting rays at the assembled model."""
    verts, polys, normals = [], [], []
    base = {}
    for p in parts:
        base[p.name] = len(verts)
        verts += [tuple(v) for v in p.verts]
        polys += [tuple(i + base[p.name] for i in f) for f in p.faces]
    if ground:
        g = len(verts)
        verts += [(-6, -0.002, -6), (-6, -0.002, 6), (6, -0.002, 6), (6, -0.002, -6)]
        polys.append((g, g + 1, g + 2, g + 3))
    tree = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
    rnd = random.Random(seed)
    dirs = []
    for i in range(rays):
        a = math.pi * (3 - math.sqrt(5)) * i
        z = math.sqrt(1 - (i + .5) / rays)
        rr = math.sqrt(max(0, 1 - z * z))
        dirs.append((rr * math.cos(a), rr * math.sin(a), z))
    out = {}
    for p in parts:
        acc = [V((0, 0, 0)) for _ in p.verts]
        for f in p.faces:
            nn = V((0, 0, 0))
            for k in range(1, len(f) - 1):
                nn += (p.verts[f[k]] - p.verts[f[0]]).cross(p.verts[f[k + 1]] - p.verts[f[0]])
            for i in f:
                acc[i] += nn
        ao = []
        for v, n in zip(p.verts, acc):
            if n.length < 1e-14:
                ao.append(1.0)
                continue
            n.normalize()
            t = n.orthogonal().normalized()
            b = n.cross(t)
            rot = rnd.random() * 6.283
            cr, sr = math.cos(rot), math.sin(rot)
            occ = 0.0
            o = v + n * 0.004
            for dx, dy, dz in dirs:
                x, y = dx * cr - dy * sr, dx * sr + dy * cr
                hit = tree.ray_cast(o, t * x + b * y + n * dz, reach)
                if hit[0] is not None:
                    occ += 1.0 - (hit[3] / reach) ** 1.0 * 0.75
            ao.append(1.0 - occ / rays)
        out[p.name] = (ao, acc)
    return out


def make_object(p, colors, normals, material, parent=None, box_uv_scale=1.0):
    """Turn a Part into a Blender object with its origin at the pivot."""
    mesh = bpy.data.meshes.new(p.name)
    rel = [to_blender(v - p.pivot) for v in p.verts]
    mesh.from_pydata(rel, [], p.faces)
    uv0 = mesh.uv_layers.new(name='UVMap')
    uv1 = mesh.uv_layers.new(name='Detail')
    li = 0
    d0, d1 = [], []
    for f, uvs in zip(p.faces, p.uvs):
        nn = V((0, 0, 0))
        for k in range(1, len(f) - 1):
            nn += (p.verts[f[k]] - p.verts[f[0]]).cross(p.verts[f[k + 1]] - p.verts[f[0]])
        ax = max(range(3), key=lambda a: abs(nn[a]))
        for i, uv in zip(f, uvs):
            v = p.verts[i]
            d0 += uv
            pair = (v.z, v.y) if ax == 0 else (v.x, v.z) if ax == 1 else (v.x, v.y)
            d1 += (pair[0] * box_uv_scale + 0.5, pair[1] * box_uv_scale + 0.5)
            li += 1
    uv0.data.foreach_set('uv', d0)
    uv1.data.foreach_set('uv', d1)
    col = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    flatc = [c for rgba in colors for c in rgba]
    col.data.foreach_set('color', flatc)
    mesh.color_attributes.active_color = col
    mesh.color_attributes.render_color_index = 0
    mesh.materials.append(material)
    mesh.polygons.foreach_set('use_smooth', [not f for f in p.flat])
    mesh.update()
    if hasattr(mesh, 'set_sharp_from_angle'):
        mesh.set_sharp_from_angle(angle=math.radians(38))
    else:
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(38)
    obj = bpy.data.objects.new(p.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent[0]
        obj.location = to_blender(p.pivot - parent[1])
    else:
        obj.location = to_blender(p.pivot)
    return obj

"""The dirt oval at night: ground, wall, fence, stands, poles and pits, with the pole lights baked in by Cycles.

blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_track.py -- [--quick] [--samples n]

Coordinates are game coordinates (see mesh_kit.py). +X runs down the front straight, +Z is toward the grandstand.
Cars run counterclockwise seen from above. t is the distance out from the inside edge of the track.
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector as V, noise  # noqa: E402
import mesh_kit as mk  # noqa: E402
from mesh_kit import curve, lerp, smooth  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in argv
SAMPLES = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else (6 if QUICK else 48)
OUT = os.path.join(HERE, '..', '..', 'scratch', 'art')
rnd = random.Random(4)

atlas = json.load(open(os.path.join(HERE, 'world-atlas.json')))
sw = atlas['swatches']
swatch = {}
for i, name in enumerate(sw['list']):
    cx, cy = sw['origin'][0] + (i % sw['cols'] + .5) * sw['cell'], sw['origin'][1] + (i // sw['cols'] + .5) * sw['cell']
    swatch[name] = {'uv': (cx / mk.ATLAS, 1 - cy / mk.ATLAS), 'r': 1, 'm': 0}
kit = mk.Kit(True, swatch, atlas['rects'])
kit.lathe_segs = 10
ry = (lambda a: Matrix.Rotation(a, 3, 'Y'))
rx = (lambda a: Matrix.Rotation(a, 3, 'X'))

# ---------------------------------------------------------------- the shape of the track
HALF, R_IN, WIDTH = 42.0, 26.0, 17.0      # half a straight, inside radius, width to the wall
WALL_T, WALL_H = 17.3, .95
ARC = math.pi * (R_IN + 8.5)
LAP = 4 * HALF + 2 * ARC


def path(s):
    """Distance round the lap (at the middle groove) to a centre point, outward direction and turn weight."""
    s %= LAP
    if s < 2 * HALF:
        return (s - HALF, 0.0), (0.0, 1.0), 'front', min(s, 2 * HALF - s)
    s -= 2 * HALF
    if s < ARC:
        a = s / ARC * math.pi
        return (HALF, 0.0), (math.sin(a), math.cos(a)), 'turn', 0
    s -= ARC
    if s < 2 * HALF:
        return (HALF - s, 0.0), (0.0, -1.0), 'back', min(s, 2 * HALF - s)
    s -= 2 * HALF
    a = math.pi + s / ARC * math.pi
    return (-HALF, 0.0), (math.sin(a), math.cos(a)), 'turn', 0


def rise(s):
    _, _, kind, d = path(s)
    return lerp(4.1, 1.9, smooth(-6, 20, 0 if kind == 'turn' else d))


def height(s, t):
    r = rise(s)
    if t < 0:
        return .22 * math.exp(-((t + .9) / .55) ** 2) - .10 * smooth(-.6, -3, t)
    if t <= WALL_T + .6:
        k = min(t, WIDTH) / WIDTH
        ridge = .17 * math.exp(-((t - 14.7) / .42) ** 2) * (.7 + .5 * noise.noise(V((s * .21, 0, 3)))) if t < WIDTH else 0
        slump = .07 * smooth(14.8, 16.8, t)
        return r * (k ** 1.12) + ridge + slump
    flat = r + .07
    return lerp(flat, 0, smooth(WALL_T + 2.2, WALL_T + 10, t))


def at(s, t, up=0.0):
    (cx, cz), (nx, nz), _, _ = path(s)
    return V((cx + nx * (R_IN + t), height(s, t) + up, cz + nz * (R_IN + t)))


def frame_at(s, t):
    """Right-handed axes on the track: along (direction of travel), up, and toward the infield."""
    p = at(s, t)
    along = (at(s + .2, t) - at(s - .2, t)).normalized()
    out = (at(s, t + .4) - at(s, t - .4)).normalized()
    up = out.cross(along).normalized()
    if up.y < 0:
        up = -up
    left = up.cross(along).normalized()
    return p, along, up, left


SS = []
for a, b, n in ((0, 2 * HALF, 16), (2 * HALF, 2 * HALF + ARC, 44), (2 * HALF + ARC, 4 * HALF + ARC, 16), (4 * HALF + ARC, LAP, 44)):
    SS += [lerp(a, b, i / n) for i in range(n)]
SS.append(LAP)

EXT = (-100.0, 100.0, -78.0, 82.0)         # x0, x1, z0, z1 covered by the ground light map


def light_uv(p):
    return ((p.x - EXT[0]) / (EXT[1] - EXT[0]), 1 - (p.z - EXT[2]) / (EXT[3] - EXT[2]))


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.context.scene


def principled(name, col):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*col, 1)
    n.inputs['Roughness'].default_value = 1
    return m


M_CLAY, M_PROP = principled('clay', (.20, .12, .075)), principled('prop', (.35, .33, .30))


def ground(name, ts, uvfn):
    """A strip of ground that follows the track. UV0 is metres along and across, UV1 is the light map."""
    verts, faces, uv0, uv1 = [], [], [], []
    for s in SS:
        for t in ts:
            p = at(s, t)
            verts.append(mk.to_blender(p))
    w = len(ts)
    for i in range(len(SS) - 1):
        for j in range(w - 1):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            ps = [at(SS[a], ts[b]) for a, b in q]
            if (ps[0] - ps[1]).length < 1e-4 and (ps[2] - ps[3]).length < 1e-4:
                continue
            nn = (ps[1] - ps[0]).cross(ps[2] - ps[0])
            if nn.length < 1e-6:
                nn = (ps[2] - ps[0]).cross(ps[3] - ps[0])
            if nn.y < 0:
                q.reverse()
                ps.reverse()
            faces.append([a * w + b for a, b in q])
            for (a, b), p in zip(q, ps):
                uv0 += uvfn(SS[a], ts[b], p)
                uv1 += light_uv(p)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', uv0)
    mesh.uv_layers.new(name='Light').data.foreach_set('uv', uv1)
    mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
    mesh.materials.append(M_CLAY)
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    return o


# The groove texture repeats a whole number of times per lap so the seam never shows.
REPEATS = round(LAP / 24)
clay = ground('clay', [-1.6, -.9, -.3, .4, 1.6, 3.2, 5, 7, 9, 11, 12.8, 13.9, 14.35, 14.7, 15.05, 15.5, 16.3, 17.4],
              lambda s, t, p: (s / LAP * REPEATS, 1 - max(0, min(1, t / WIDTH))))
soil = ground('ground', [-26, -20, -13, -7, -3.5, -1.6], lambda s, t, p: (p.x / 6, p.z / 6))
apron = ground('ground_out', [17.4, 19.5, 22, 24.5, 27.3, 36, 60, 110], lambda s, t, p: (p.x / 6, p.z / 6))

# ---------------------------------------------------------------- everything standing up
props = kit.part('props', (0, 0, 0))
crowd = kit.part('crowd', (0, 0, 0))
crowd_more = kit.part('crowd_more', (0, 0, 0))   # left out on Low
glow = kit.part('glow', (0, 0, 0))
mesh_part = kit.part('fence', (0, 0, 0))


def quad(part, pts, uvs):
    look = (1, 0, 1)
    ids = [part._v(p, look) for p in pts]
    part._f(ids, uvs, True)


def panel(part, a, b, h0, h1, rect, u0=0, u1=1, up=V((0, 1, 0)), cols=1, rows=1):
    """Upright picture from ground point a to b, a on the left as you look at it."""
    for i in range(cols):
        for j in range(rows):
            l0, l1 = i / cols, (i + 1) / cols
            v0, v1 = j / rows, (j + 1) / rows
            pa, pb = lerp(a, b, l0), lerp(a, b, l1)
            y0, y1 = lerp(h0, h1, v0), lerp(h0, h1, v1)
            quad(part, [pa + up * y0, pb + up * y0, pb + up * y1, pa + up * y1],
                 [kit.rect_uv(rect, lerp(u0, u1, l0), 1 - v0), kit.rect_uv(rect, lerp(u0, u1, l1), 1 - v0),
                  kit.rect_uv(rect, lerp(u0, u1, l1), 1 - v1), kit.rect_uv(rect, lerp(u0, u1, l0), 1 - v1)])


# --- wall and fence, in 4 m panels
N = round((4 * HALF + 2 * math.pi * (R_IN + WALL_T)) / 4.0)
walls = []
s, k = 0.0, 0
while s < LAP - .01:                       # equal lengths along the wall, not along the groove
    walls.append(s)
    kind = path(s + .01)[2]
    s += 4.0 if kind != 'turn' else 4.0 * (R_IN + 8.5) / (R_IN + WALL_T)
walls[-1] = LAP
ad = list(range(16))
rnd.shuffle(ad)
for i in range(len(walls) - 1):
    a, b = walls[i], walls[i + 1]
    mid = (a + b) / 2
    (_, _), _, kind, _ = path(mid)
    x = at(mid, 0).x
    if kind == 'front' and abs(x) < 2.2:
        rect = 'checker'
    elif (kind == 'front' and i % 4 != 3) or (kind == 'turn' and i % 5 in (1, 2)) or (kind == 'back' and i % 2):
        rect = f'ad{ad[k % 16]}'
        k += 1
    else:
        rect = f'plain{rnd.choice((0, 1, 1, 2, 2))}'
    for q in range(2):
        s0, s1 = lerp(a, b, q / 2), lerp(a, b, (q + 1) / 2)
        for lo, hi, v1, v0 in ((-.25, .45, .25, 1.0), (.45, WALL_H, 0, .25)):
            # The face the drivers see.
            pts = [at(s0, WALL_T) + V((0, lo, 0)), at(s1, WALL_T) + V((0, lo, 0)), at(s1, WALL_T) + V((0, hi, 0)), at(s0, WALL_T) + V((0, hi, 0))]
            vv0, vv1 = (WALL_H - lo) / (WALL_H + .25), (WALL_H - hi) / (WALL_H + .25)
            u0, u1 = 1 - q / 2, 1 - (q + 1) / 2     # from the infield, travel runs right to left
            uv = [kit.rect_uv(rect, u0, vv0), kit.rect_uv(rect, u1, vv0), kit.rect_uv(rect, u1, vv1), kit.rect_uv(rect, u0, vv1)]
            quad(props, pts[::-1], uv[::-1])
        top = [at(s0, WALL_T) + V((0, WALL_H, 0)), at(s1, WALL_T) + V((0, WALL_H, 0)), at(s1, WALL_T + .28) + V((0, WALL_H, 0)), at(s0, WALL_T + .28) + V((0, WALL_H, 0))]
        quad(props, top, [swatch['white']['uv']] * 4)
        back = [at(s1, WALL_T + .28) + V((0, -.3, 0)), at(s0, WALL_T + .28) + V((0, -.3, 0)), at(s0, WALL_T + .28) + V((0, WALL_H, 0)), at(s1, WALL_T + .28) + V((0, WALL_H, 0))]
        quad(props, back[::-1], [kit.rect_uv('concrete', u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])
    # fence post with the top bent in over the track
    base = at(a, WALL_T + .16)
    inward = (at(a, WALL_T - 1) - at(a, WALL_T))
    inward.y = 0
    inward.normalize()
    H = 4.0
    props.tube([base + V((0, WALL_H - .1, 0)), base + V((0, H - .6, 0)), base + V((0, H + .1, 0)) + inward * .75], .045, 'galv', sides=5, bend=.4, segs=2)

    def fp(s, f):
        """f runs 0 at the wall top to 1 at the end of the overhang."""
        b0 = at(s, WALL_T + .16)
        n = at(s, WALL_T - 1) - at(s, WALL_T)
        n.y = 0
        n.normalize()
        y = lerp(WALL_H, H - .5, min(1, f / .78))
        o = max(0, (f - .78) / .22)
        return b0 + V((0, y + o * .6, 0)) + n * (.75 * o)
    for f_ in (.0, .26, .52, .78, 1.0):
        props.tube([fp(a, f_), fp(b, f_)], .012, 'galv', sides=3, segs=0, caps=False)
    for f0, f1 in ((0, .39), (.39, .78), (.78, 1)):
        L = 4.0
        y0, y1 = f0 * 3.3, f1 * 3.3
        quad(mesh_part, [fp(a, f0), fp(b, f0), fp(b, f1), fp(a, f1)], [(i * L / .8, y0 / .8), ((i + 1) * L / .8, y0 / .8), ((i + 1) * L / .8, y1 / .8), (i * L / .8, y1 / .8)])

# --- grandstand
SX0, SX1, SZ, SY = -40.0, 24.0, R_IN + WIDTH + 8.0, 2.1
ROWS, DEEP, STEP = 13, .78, .42
bays = 16


def person(p, face, seated, seed, crowd=crowd):
    r = random.Random(seed)
    # Mostly work shirts and hoodies, with a bright one here and there.
    shirt = r.choice(['black', 'black', 'black', 'grey', 'grey', 'denim', 'denim', 'camo', 'camo', 'maroon', 'blue', 'green', 'khaki', 'teal', 'purple', 'white', 'cream', 'red', 'orange'])
    legs = r.choice(['denim', 'denim', 'denim', 'khaki', 'black', 'camo'])
    skin = r.choice(['skin1', 'skin1', 'skin1', 'skin2', 'skin3'])
    capped = r.random() < .55
    hair = r.choice(['black', 'black', 'grey', 'camo', 'red', 'blue', 'white', 'khaki'] if capped else ['hairdark', 'hairdark', 'hairdark', 'hairlight', 'grey'])
    R = ry(face + r.uniform(-.35, .35))
    k = r.uniform(.88, 1.08)

    def b(c, size, mat, rot=None):
        crowd.box(p + R @ (V(c) * k), V(size) * k, mat, R @ rot if rot is not None else R)
    # face is the angle that turns local +Z toward the track
    if seated:
        b((0, .50, .22), (.34, .15, .46), legs)
        b((0, .26, .42), (.30, .44, .14), legs)
        ty = .52
    else:
        b((0, .42, 0), (.30, .84, .20), legs)
        ty = .84
    lean = rx(r.uniform(-.05, .3))

    def at_(c):                                # a point on the leaning upper body
        return p + R @ ((V((0, ty, .04)) + lean @ V(c)) * k)
    wide = r.uniform(.92, 1.12)
    rings = []
    for y, w, d in ((-.02, .165, .125), (.34, .205 * wide, .125), (.47, .15 * wide, .09), (.55, .055, .055)):
        rings.append([at_((math.sin(a) * w, y, math.cos(a) * d)) for a in [2 * math.pi * q / 6 for q in range(6)]])
    crowd.loft(rings, shirt)
    up = r.random() < (.10 if seated else .30)
    if up:
        for sx in (-1, 1):
            crowd.tube([at_((sx * .19 * wide, .42, 0)), at_((sx * .30, .66, .06)), at_((sx * .25, .95, .04))], .042, shirt, sides=4, segs=0)
    else:
        for sx in (-1, 1):
            crowd.tube([at_((sx * .20 * wide, .42, 0)), at_((sx * .27 * wide, .16, .04)), at_((sx * .08, .06, .27))], .044, shirt, sides=4, segs=0)
    c = p + R @ (V((0, ty + .66, .08)) * k)
    crowd.ball(c, (.090 * k, .125 * k, .100 * k), skin, 7, 4)
    # Hair comes down the back of the head. A cap sits higher and has a bill.
    def turn(_, q):
        return R @ (rx(-.18 if capped else -.62) @ q)
    crowd.ball(c + R @ V((0, .012, -.006)) * k, (.104 * k, .132 * k, .116 * k), hair, 7, 4, warp=turn, keep=lambda u, v: v < .5)
    if capped:
        crowd.box(c + R @ V((0, .045, .135)) * k, (.15 * k, .018 * k, .12 * k), hair, R @ rx(.12))


spots = []
for row in range(ROWS):
    y, z = SY + row * STEP, SZ + row * DEEP
    for bay in range(bays):
        x0, x1 = lerp(SX0, SX1, bay / bays), lerp(SX0, SX1, (bay + 1) / bays)
        aisle = bay in (4, 11)
        cx, w = (x0 + x1) / 2, x1 - x0
        if aisle:
            props.box((cx, y - .05, z), (w, .08, DEEP), 'galv')
            continue
        # seat plank, foot plank and riser, with the ribbed aluminium picture on top
        for yy, zz, d in ((y + .42, z + .10, .27), (y - .02, z - .20, .34)):
            quad(props, [V((x0, yy, zz + d / 2)), V((x1, yy, zz + d / 2)), V((x1, yy, zz - d / 2)), V((x0, yy, zz - d / 2))], [kit.rect_uv('plank', u, v) for u, v in ((0, 1), (1, 1), (1, .7), (0, .7))])
            quad(props, [V((x0, yy - .05, zz - d / 2)), V((x0, yy, zz - d / 2)), V((x1, yy, zz - d / 2)), V((x1, yy - .05, zz - d / 2))], [swatch['galv']['uv']] * 4)
        if row % 2 == 0:
            props.box((x0, y + .10, z), (.05, .80, .05), 'steel')
        n = int(w / .52)
        for q in range(n):
            full = .84 if row > 1 else .6
            if rnd.random() < full * (.75 + .25 * math.sin(bay * 1.7 + row * .6)):
                spots.append((x0 + (q + .5) * w / n + rnd.uniform(-.06, .06), y, z, row))
rnd.shuffle(spots)                         # either half alone still fills the whole stand
for i, (x, y, z, row) in enumerate(spots):
    seated = rnd.random() < .84
    person(V((x, y, z + (.0 if seated else -.18))), math.pi, seated, i, (crowd, crowd_more)[i % 2])
top_y, top_z = SY + ROWS * STEP, SZ + ROWS * DEEP
for i in range(bays + 1):                  # legs and braces under the stand
    x = lerp(SX0, SX1, i / bays)
    for r_ in (2, 6, 10, ROWS):
        props.tube([(x, 0, SZ + r_ * DEEP), (x, SY + r_ * STEP - .1, SZ + r_ * DEEP)], .05, 'galv', sides=4, segs=0, caps=False)
    props.tube([(x, SY - .1, SZ - .3), (x, top_y - .1, top_z)], .06, 'steel', sides=4, segs=0, caps=False)
    if i < bays and i % 2 == 0:
        x2 = lerp(SX0, SX1, (i + 1) / bays)
        props.tube([(x, .1, top_z), (x2, top_y - .3, top_z)], .035, 'galv', sides=4, segs=0, caps=False)
panel(props, V((SX0, 0, SZ - .42)), V((SX1, 0, SZ - .42)), .2, SY - .05, 'corrugated', 0, 1, cols=16)
for i in range(3):                         # front rail and back rail
    props.tube([(SX0, SY + .25 + i * .35, SZ - .5), (SX1, SY + .25 + i * .35, SZ - .5)], .022, 'galv', sides=4, segs=0, caps=False)
    props.tube([(SX0, top_y + .2 + i * .4, top_z), (SX1, top_y + .2 + i * .4, top_z)], .022, 'galv', sides=4, segs=0, caps=False)
for i in range(bays + 1):
    x = lerp(SX0, SX1, i / bays)
    props.tube([(x, SY - .1, SZ - .5), (x, SY + .95, SZ - .5)], .024, 'galv', sides=4, segs=0, caps=False)
    props.tube([(x, top_y - .1, top_z), (x, top_y + 1.0, top_z)], .024, 'galv', sides=4, segs=0, caps=False)

# --- press box over the middle of the stand
PX0, PX1, PZ, PY = -16.0, 0.0, top_z + .4, top_y + .9
props.box(((PX0 + PX1) / 2, PY + 1.4, PZ + 1.8), (PX1 - PX0, 2.8, 3.4), 'cream')
panel(props, V((PX1, 0, PZ + .08)), V((PX0, 0, PZ + .08)), PY, PY + .95, 'siding', cols=4)
panel(glow, V((PX1 - .4, 0, PZ + .05)), V((PX0 + .4, 0, PZ + .05)), PY + 1.0, PY + 2.05, 'window', 0, 1, cols=3)
panel(props, V((PX1 - .2, 0, PZ - .02)), V((PX0 + .2, 0, PZ - .02)), PY + 2.15, PY + 4.05, 'name', cols=4)
props.box(((PX0 + PX1) / 2, PY + 2.86, PZ + 1.9), (PX1 - PX0 + .8, .12, 3.7), 'black')
for x in (PX0 + .3, (PX0 + PX1) / 2, PX1 - .3):
    props.tube([(x, 0, PZ + 3.3), (x, PY, PZ + 3.3)], .10, 'steel', sides=5, segs=0)
    props.tube([(x, 0, PZ + .4), (x, PY, PZ + .4)], .10, 'steel', sides=5, segs=0)
for x in (PX0 - .4, PX1 + .4):             # loudspeakers
    props.lathe([(.08, 0), (.12, .18), (.34, .46), (.30, .44), (.05, .2)], (x, PY + 3.1, PZ + .2), (0, -.25, -1), 'grey', segs=10)

# --- flag stand, over the wall at the start line
FY = height(HALF, WALL_T) + WALL_H + 2.35
fz = R_IN + WALL_T + .35
for x in (-1.1, 1.1):
    for z in (fz + .1, fz + 1.7):
        props.tube([(x, 0, z), (x, FY + (3.1 if z > fz + 1 else 1.05), z)], .05, 'steel', sides=5, segs=0)
    props.tube([(x, FY - 1.7, fz + .1), (x, FY, fz + 1.7)], .03, 'steel', sides=4, segs=0)
props.box((0, FY, fz + .8), (2.6, .10, 2.3), 'galv')
panel(props, V((-1.3, 0, fz - .36)), V((1.3, 0, fz - .36)), FY + .02, FY + .92, 'checker', 0, .66)
panel(props, V((-1.3, 0, fz + 1.9)), V((-1.3, 0, fz - .3)), FY + .02, FY + .92, 'checker', 0, .55)
panel(props, V((1.3, 0, fz - .3)), V((1.3, 0, fz + 1.9)), FY + .02, FY + .92, 'checker', 0, .55)
props.box((0, FY + 3.1, fz + .9), (2.9, .08, 2.6), 'red')
for x in (-1.1, 1.1):
    props.tube([(x, FY + 3.05, fz + 1.7), (x, FY + 3.05, fz - .3)], .035, 'steel', sides=4, segs=0)
person(V((.15, FY + .05, fz + .3)), math.pi, False, 901)
crowd.box((.55, FY + 1.45, fz + .1), (.08, .08, .5), 'white')

# --- light poles. Each carries two rows of lamps on a crossarm.
POLES = []
for x in (-38, -8, 20, 44):
    POLES.append((V((x, 0, 65.5)), 23.0, V((x * .96 + 3, 1.0, R_IN + 6.0)), 1.55))
for ang in (52, 95, 138):
    a = math.radians(ang)
    n = V((math.sin(a), 0, math.cos(a)))
    POLES.append((V((HALF, 0, 0)) + n * (R_IN + 23.0), 15.5, V((HALF, 1.6, 0)) + n * (R_IN + 6.5), 1.0))
for x in (30, 0, -30):
    POLES.append((V((x, 0, -R_IN - 23.0)), 15.5, V((x, .8, -R_IN - 6.0)), 1.0))
for ang in (222, 265, 308):
    a = math.radians(ang)
    n = V((math.sin(a), 0, math.cos(a)))
    POLES.append((V((-HALF, 0, 0)) + n * (R_IN + 23.0), 15.5, V((-HALF, 1.6, 0)) + n * (R_IN + 6.5), 1.0))
for i, (p, h, aim, power) in enumerate(POLES):
    head = p + V((0, h, 0))
    props.tube([p, head + V((0, .5, 0))], .19, 'pole', sides=7, segs=0, r_end=.12)
    d = (aim - head).normalized()
    side = d.cross(V((0, 1, 0))).normalized()
    up = side.cross(d).normalized()
    R = Matrix((side, up, d)).transposed()
    for row in (0, 1):
        c = head + V((0, -.2 - row * .95, 0))
        props.box(c, (3.9, .13, .13), 'steel', R)
        for q in range(4):
            lp = c + side * ((q - 1.5) * .98) + d * .25 + up * .1
            props.lathe([(.10, -.18), (.30, .10), (.31, .14)], lp, d, 'black', segs=8)
            glow.lathe([(.29, .12), (0, .13)], lp, d, 'lamp', segs=10)
    e = bpy.data.objects.new(f'pole_{i}', None)
    scene.collection.objects.link(e)
    e.location = mk.to_blender(head + V((0, -.6, 0)))
    t = bpy.data.objects.new(f'aim_{i}', None)
    scene.collection.objects.link(t)
    t.location = mk.to_blender(aim)
    ld = bpy.data.lights.new(f'L{i}', 'SPOT')
    ld.energy = 62000 * power * (h / 15.5) ** 2 / 1.25
    ld.color = (1.0, .86, .68)
    ld.spot_size = math.radians(94 if h < 20 else 74)
    ld.spot_blend = .85
    ld.shadow_soft_size = .9
    lo = bpy.data.objects.new(f'L{i}', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(head + d * .9 + V((0, -.6, 0)))
    lo.rotation_euler = V(mk.to_blender(d)).to_track_quat('-Z', 'Y').to_euler()

# --- infield: marker tires half buried on the inside of the turns, push trucks, a water barrel or two
for c, a0 in ((HALF, 0), (-HALF, math.pi)):
    for i in range(9):
        a = a0 + math.radians(18 + i * 18)
        p = V((c + math.sin(a) * (R_IN - 1.7), 0, math.cos(a) * (R_IN - 1.7)))
        ax = V((math.cos(a), 0, -math.sin(a)))
        rad = .78
        props.lathe([(rad * .56, -.24), (rad * .9, -.26), (rad, -.17), (rad, .17), (rad * .9, .26), (rad * .56, .24), (rad * .56, -.24)], p + V((0, .16, 0)),
                    V((math.sin(a), 0, math.cos(a))), 'white' if i % 2 else 'rubber', segs=16)


def truck(p, face, col):
    R = ry(face)

    def b(c, size, mat, bev=.08):
        props.box(p + R @ V(c), size, mat, R, bevel=bev)
    b((0, .82, 0), (1.95, .62, 5.3), col, .14)
    b((0, 1.42, .35), (1.72, .66, 1.75), 'glass', .2)
    b((0, 1.76, .32), (1.62, .08, 1.45), col, .03)
    b((0, 1.16, -1.62), (1.70, .10, 1.95), 'black', .02)
    b((0, .62, 2.75), (1.95, .30, .20), 'chrome', .04)
    b((0, .72, 3.05), (1.5, .55, .12), 'black', .03)       # push bumper
    for sx in (-1, 1):
        for z in (-1.65, 1.65):
            props.lathe([(0, -.14), (.24, -.14), (.40, -.12), (.42, 0), (.40, .12), (.24, .14), (0, .14)], p + R @ V((sx * .86, .42, z)), R @ V((1, 0, 0)), 'rubber', segs=12)
        glow.lathe([(.12, 0), (0, .01)], p + R @ V((sx * .72, .92, 2.67)), R @ V((0, 0, 1)), 'warm', segs=8)


truck(V((22, 0, 19)), 1.25, 'white')
truck(V((-28, 0, 20.5)), 1.9, 'red')
truck(V((52, 0, 7)), .4, 'yellow')
truck(V((-48, 0, -9)), -2.6, 'blue')
for x, z in ((14, 21.5), (15.1, 21.8), (-20, -20), (-6, 21)):
    props.lathe([(.29, 0), (.29, .88), (0, .88)], (x, 0, z), (0, 1, 0), 'blue', segs=10)

# --- pits behind the back straight: haulers with their awnings lit
WARM = []
for i, x in enumerate((-46, -29, -11, 7, 25, 43)):
    z = -R_IN - WIDTH - 19 - (i % 2) * 2.0
    L = 12.0
    c = V((x, 2.35, z))
    props.box(c, (L, 2.9, 2.6), ('red', 'blue', 'white')[i % 3])
    panel(props, V((x - L / 2, 0, z + 1.32)), V((x + L / 2, 0, z + 1.32)), .9, 3.8, f'hauler{i % 3}', cols=5)
    for q in (-2.0, -1.0):
        props.lathe([(0, -.12), (.42, -.12), (.42, .12), (0, .12)], (x + q, .45, z + 1.15), (0, 0, 1), 'rubber', segs=12)
    # awning on two poles
    quad(props, [V((x - 5, 2.7, z + 4.6)), V((x + 4, 2.7, z + 4.6)), V((x + 4, 3.4, z + 1.35)), V((x - 5, 3.4, z + 1.35))], [kit.rect_uv('stripes', u, v) for u, v in ((0, 1), (1, 1), (1, 0), (0, 0))])
    for q in (-5, 4):
        props.tube([(x + q, 0, z + 4.6), (x + q, 2.7, z + 4.6)], .03, 'galv', sides=4, segs=0)
    glow.box((x - .5, 3.0, z + 1.6), (2.4, .07, .12), 'warm')
    WARM.append(V((x - .5, 2.8, z + 2.2)))
    props.box((x + 2.5, .5, z + 2.2), (1.2, 1.0, .6), 'red', bevel=.03)
    if i % 2 == 0:
        truck(V((x + 9.5, 0, z + 3.5)), .4 + i, ('grey', 'black', 'green')[i // 2])
# --- billboards on posts behind the back straight and in turns 3 and 4
for i, (x, z, a) in enumerate(((-21, -52, 0), (18, -52, 0), (92, -14, -math.pi / 2), (-92, 12, math.pi / 2))):
    R = ry(a)
    l, r_ = V((x, 0, z)) + R @ V((-4.6, 0, 0)), V((x, 0, z)) + R @ V((4.6, 0, 0))
    panel(props, l, r_, 2.6, 7.2, f'board{i}', cols=4, rows=2)
    for q in (-3.6, 0, 3.6):
        b0 = V((x, 0, z)) + R @ V((q, 0, -.2))
        props.tube([b0, b0 + V((0, 7.1, 0))], .11, 'pole', sides=5, segs=0)
# --- scoreboard
panel(props, V((-6.5, 0, -51)), V((6.5, 0, -51)), 3.4, 9.6, 'score', cols=5, rows=3)
panel(glow, V((-6.5, 0, -50.9)), V((6.5, 0, -50.9)), 3.4, 9.6, 'scorebulbs')
for x in (-5, 0, 5):
    props.tube([(x, 0, -51.3), (x, 9.4, -51.3)], .14, 'steel', sides=6, segs=0)
# --- food stand and ticket booth at the turn 1 end of the stand
FX, FZ = 36.0, 58.5
props.box((FX, 1.5, FZ + 2), (9, 3.0, 4), 'cream')
panel(props, V((FX + 4.5, 0, FZ - .02)), V((FX - 4.5, 0, FZ - .02)), 0, 1.05, 'siding', cols=3)
panel(glow, V((FX + 3.9, 0, FZ - .03)), V((FX - 3.9, 0, FZ - .03)), 1.1, 2.25, 'window', cols=2)
panel(props, V((FX + 4.5, 0, FZ - .06)), V((FX - 4.5, 0, FZ - .06)), 2.6, 3.75, 'concession', cols=3)
props.box((FX, 2.45, FZ - .7), (9.4, .06, 1.5), 'red', rx(.25))
WARM.append(V((FX, 2.0, FZ - 1.6)))
for i in range(9):                         # queue
    person(V((FX - 3.4 + i * .8 + rnd.uniform(-.2, .2), 0, FZ - 1.6 - rnd.random() * 1.8)), rnd.uniform(-.5, .5), False, 700 + i)
for i in range(14):                        # string of bulbs from the stand to the food stand
    t = i / 13
    glow.ball((lerp(24, 40.5, t), lerp(4.8, 4.2, t) - 1.0 * math.sin(math.pi * t), lerp(51, 57.5, t)), .06, 'warm', 5, 4)
for i in range(16):                        # people along the infield and pit fence
    x = rnd.uniform(-40, 40)
    person(V((x, 0, -R_IN - WIDTH - 11.5 - rnd.random())), rnd.uniform(-.4, .4), False, 800 + i)
for w in WARM:
    ld = bpy.data.lights.new('warm', 'POINT')
    ld.energy, ld.color, ld.shadow_soft_size = 260, (1.0, .72, .42), .3
    lo = bpy.data.objects.new('warm', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(w)
for x in (PX0 + 3, PX1 - 3):               # floodlit track name
    ld = bpy.data.lights.new('sign', 'POINT')
    ld.energy, ld.color, ld.shadow_soft_size = 160, (1.0, .84, .62), .2
    lo = bpy.data.objects.new('sign', ld)
    scene.collection.objects.link(lo)
    lo.location = mk.to_blender(V((x, PY + 3.4, PZ - 1.6)))

# ---------------------------------------------------------------- the car's marks for the turn view
S_CAR = 2 * HALF + ARC * 36 / 180
p, along, up, left = frame_at(S_CAR, 10.2)
yaw = math.radians(33)                     # nose toward the infield
nose = (along * math.cos(yaw) + left * math.sin(yaw)).normalized()
carx = up.cross(nose).normalized()
m = Matrix((carx, up, nose)).transposed()
e = bpy.data.objects.new('spot_car', None)
scene.collection.objects.link(e)
e.location = mk.to_blender(p)
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))       # game axes to Blender axes
e.rotation_mode = 'QUATERNION'
e.rotation_quaternion = (C @ m @ C.inverted()).to_quaternion()
for name, q in (('spot_travel', p + along * 10),):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = mk.to_blender(q)

# ---------------------------------------------------------------- meshes and baking
objs = {}
for part in (props, crowd, crowd_more, glow, mesh_part):
    o = mk.make_object(part, [(0, 0, 0, 1)] * len(part.verts), None, M_PROP)
    me = o.data
    me.uv_layers.remove(me.uv_layers['Detail'])
    me.color_attributes.remove(me.color_attributes['Color'])
    col = me.color_attributes.new('Light', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = col
    if part in (crowd, crowd_more):
        me.set_sharp_from_angle(angle=math.radians(85))   # soft shoulders and heads
    objs[part.name] = o
    print(f'{part.name:8s} tris {part.tri_count()}')
print('people', len(spots), 'poles', len(POLES), 'lap', round(LAP, 1), 'm')
print('clay tris', len(clay.data.polygons) * 2, 'car at', tuple(round(c, 2) for c in p))
objs['fence'].visible_shadow = False
objs['glow'].hide_render = True

scene.render.engine = 'CYCLES'
cy = scene.cycles
cy.device = 'CPU'
cy.samples = SAMPLES
cy.use_adaptive_sampling = False
cy.max_bounces = 2
cy.diffuse_bounces = 2
cy.sample_clamp_indirect = 4
scene.world = bpy.data.worlds.new('night')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.35, .45, .75, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .012
bk = scene.render.bake
bk.use_pass_direct, bk.use_pass_indirect, bk.use_pass_color = True, True, False

import time  # noqa: E402
t0 = time.time()


def select(*os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:
        o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]


SCALE = 6.0                                # irradiance that maps to 1.0
bk.target = 'VERTEX_COLORS'
for name in ('props', 'crowd', 'crowd_more', 'fence'):
    select(objs[name])
    if name == 'fence':
        objs[name].data.materials[0] = principled('fence', (.4, .4, .4))
    bpy.ops.object.bake(type='DIFFUSE')
    me = objs[name].data
    a = np.empty(len(me.loops) * 4, np.float32)
    me.color_attributes['Light'].data.foreach_get('color', a)
    a = a.reshape(-1, 4)
    lum = a[:, :3].max(1)
    print(name, 'light mean', lum.mean().round(3), 'p99', np.percentile(lum, 99).round(3), 'max', lum.max().round(3), round(time.time() - t0), 's')
    a[:, :3] = np.sqrt(np.clip(a[:, :3] / SCALE, 0, 1))
    a[:, 3] = 1
    me.color_attributes['Light'].data.foreach_set('color', a.ravel())
me = objs['glow'].data
me.color_attributes['Light'].data.foreach_set('color', [1.0] * (len(me.loops) * 4))

W, H = (1024, 820) if QUICK else (2560, 2048)
img = bpy.data.images.new('light', W, H, float_buffer=True, alpha=False)
img.colorspace_settings.name = 'Non-Color'
for mat in (M_CLAY,):
    nt = mat.node_tree
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = img
    uvn = nt.nodes.new('ShaderNodeUVMap')
    uvn.uv_map = 'Light'
    nt.links.new(uvn.outputs[0], n.inputs[0])
    nt.nodes.active = n
for o in (clay, soil, apron):
    o.data.uv_layers.active = o.data.uv_layers['Light']
bk.target = 'IMAGE_TEXTURES'
bk.margin = 3
bk.use_clear = False
objs['fence'].visible_shadow = False
for o in (clay, soil, apron):
    select(o)
    bpy.ops.object.bake(type='DIFFUSE', margin=3, use_clear=False)
    print(o.name, 'baked', round(time.time() - t0), 's')
px = np.empty(W * H * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)[:, :, :3]
lum = px.max(2)
print('ground light mean', lum.mean().round(3), 'p99', np.percentile(lum, 99).round(3), 'max', lum.max().round(3))
enc = (np.sqrt(np.clip(px / SCALE, 0, 1)) * 255 + .5).astype(np.uint8)[::-1]
os.makedirs(OUT, exist_ok=True)
enc.tofile(os.path.join(OUT, 'light.raw'))
json.dump({'w': W, 'h': H}, open(os.path.join(OUT, 'light.json'), 'w'))
for o in (clay, soil, apron):
    o.data.uv_layers.active = o.data.uv_layers['UVMap']

for o in list(scene.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o, do_unlink=True)
objs['glow'].hide_render = False
bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(OUT, 'track-raw.glb')), export_format='GLB', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False)
print('done', round(time.time() - t0), 's')

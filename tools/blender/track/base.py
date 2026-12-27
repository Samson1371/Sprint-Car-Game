"""What the whole track shares: signs and swatches, and the shape of the oval."""
import json
import math
import os
import random
import sys

import mesh_kit as mk
from mathutils import Matrix, Vector as V, noise
from mesh_kit import lerp, smooth

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in argv
TIRES = '--tires' in argv          # bakes and saves the marker tires alone, for swap_tires.mjs to put into the finished track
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

# --- the shape of the track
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
    """How much higher the wall side is than the inside edge. One curve from turn to straight, level at both ends, so no car is thrown off it."""
    d = s % (2 * HALF + ARC) - 2 * HALF        # metres past the end of the straight
    into_turn = min(d, ARC - d) if d > 0 else -min(-d, d + 2 * HALF)
    return lerp(1.9, 3.8, smooth(-35, 20, into_turn))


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
for a, b, n in ((0, 2 * HALF, 34), (2 * HALF, 2 * HALF + ARC, 44), (2 * HALF + ARC, 4 * HALF + ARC, 34), (4 * HALF + ARC, LAP, 44)):
    SS += [lerp(a, b, i / n) for i in range(n)]
SS.append(LAP)

EXT = (-100.0, 100.0, -78.0, 82.0)         # x0, x1, z0, z1 covered by the ground light map


def light_uv(p):
    return ((p.x - EXT[0]) / (EXT[1] - EXT[0]), 1 - (p.z - EXT[2]) / (EXT[3] - EXT[2]))

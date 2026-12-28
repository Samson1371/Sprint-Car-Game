"""What every part of the car shares: paint swatches, the contract's sizes, and the lines the frame is built along."""
import json
import math
import os
import sys

import mesh_kit as mk
from mathutils import Matrix, Vector as V
from mesh_kit import curve, lerp

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
LOW = '--low' in argv
OUT = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(HERE, '..', '..', 'scratch', 'art', 'car-raw.glb')

atlas = json.load(open(os.path.join(HERE, 'atlas.json')))
sw = atlas['swatches']
swatch = {}
for i, (name, (r, m, mud)) in enumerate(sw['list'].items()):
    cx = sw['origin'][0] + (i % sw['cols'] + 0.5) * sw['cell']
    cy = sw['origin'][1] + (i // sw['cols'] + 0.5) * sw['cell']
    swatch[name] = {'uv': (cx / mk.ATLAS, 1 - cy / mk.ATLAS), 'r': r, 'm': m, 'mud': mud}
kit = mk.Kit(LOW, swatch, atlas['rects'])
rx, ry, rz = (lambda a: Matrix.Rotation(a, 3, 'X')), (lambda a: Matrix.Rotation(a, 3, 'Y')), (lambda a: Matrix.Rotation(a, 3, 'Z'))


def both(fn):
    fn(1)
    fn(-1)


# --- contract
FR_Y, RL_Y, RR_Y = 0.344, 0.38, 0.42
HUB = {'fl': (0.66, FR_Y, 1.10), 'fr': (-0.66, FR_Y, 1.10), 'rl': (0.65, RL_Y, -1.10), 'rr': (-0.855, RR_Y, -1.10)}
TIRE = {'fl': (0.344, 0.20), 'fr': (0.344, 0.20), 'rl': (0.38, 0.38), 'rr': (0.42, 0.41)}


def axle_y(x):
    return lerp(RR_Y, RL_Y, (x - HUB['rr'][0]) / (HUB['rl'][0] - HUB['rr'][0]))


CARRIER = {1: .405, -1: .455}    # the rear hub carriers, out from the middle. The left tire sits closer to the frame

# --- frame
f = kit.part('frame', (0, 0, 0))
T, t2 = 0.019, 0.0135   # main and brace tube radius


def rail_y(z):   # upper rail height
    return curve([(-1.30, .60), (-0.85, .70), (0.08, .73), (0.95, .52), (1.30, .43)], z)


def rail_x(z):
    return curve([(-1.30, .24), (-0.85, .29), (0.10, .30), (0.95, .25), (1.30, .22)], z)


def low_y(z):
    return curve([(-1.30, .32), (-0.80, .205), (0.9, .165), (1.32, .20)], z)


TOP_A = math.radians(22)
TOP_C = (1.715, -.45)            # top wing centre height and z, tight over the cage with highest point at 2.40 m
RAIL = -.155                     # slider rails, below the wing's chord line
RAM = -.192                      # slider cylinder, between the rails and lined up with them


def slider_y(z):
    return TOP_C[0] + RAIL / math.cos(TOP_A) - math.tan(TOP_A) * (z - TOP_C[1])


def from_wing(x, y, z):
    """A point given on the top wing's own axes, in car coordinates."""
    c, sn = math.cos(TOP_A), math.sin(TOP_A)
    return V((x, TOP_C[0] + y * c - z * sn, TOP_C[1] + y * sn + z * c))


def upper_rail(s):
    return [(s * rail_x(z), rail_y(z), z) for z in (-1.30, -0.85, 0.08, 0.95, 1.32)]


def rear_brace(s):
    return [(s * .25, 1.33, -.80), (s * .24, .92, -1.16), (s * .24, rail_y(-1.28), -1.29)]

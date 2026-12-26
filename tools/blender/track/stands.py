"""The grandstand and its crowd, the press box and the flag stand."""
import math

from mathutils import Vector as V
from mesh_kit import lerp
from people import person

from track.base import HALF, R_IN, WALL_H, WALL_T, WIDTH, height, kit, rnd, swatch
from track.parts import crowd, crowd_more, glow, panel, props, quad

# --- grandstand
SX0, SX1, SZ, SY = -40.0, 24.0, R_IN + WIDTH + 8.0, 2.1
ROWS, DEEP, STEP = 13, .78, .42
bays = 16


# The grandstand shot in src/view/track/shots.ts sits among these people, so the nearest get faces, hands and folds.
STAND_CAMERA, STAND_LOOK = V((-22, 10.4, 61.8)), V((42, -9.8, -33.8)).normalized()


def near_camera(p):
    away = p + V((0, .9, 0)) - STAND_CAMERA
    return away.length < 9 and away.normalized().dot(STAND_LOOK) > .55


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
            quad(props, [V((x0, yy, zz + d / 2)), V((x1, yy, zz + d / 2)), V((x1, yy, zz - d / 2)), V((x0, yy, zz - d / 2))],
                 [kit.rect_uv('plank', u, v) for u, v in ((0, 1), (1, 1), (1, .7), (0, .7))])
            quad(props, [V((x0, yy - .05, zz - d / 2)), V((x0, yy, zz - d / 2)), V((x1, yy, zz - d / 2)), V((x1, yy - .05, zz - d / 2))],
                 [swatch['galv']['uv']] * 4)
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
    at_seat = V((x, y, z + (.0 if seated else -.18)))
    person((crowd, crowd_more)[i % 2], at_seat, math.pi, seated, i, fine=near_camera(at_seat))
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
        gy = height(HALF + x, z - R_IN)
        props.tube([(x, gy, z), (x, FY + (3.1 if z > fz + 1 else 1.05), z)], .05, 'steel', sides=5, segs=0)
        props.box((x, gy + .06, z + (.06 if z < fz + 1 else 0)), (.50, .34, .50), 'grey', bevel=.03)          # poured concrete footing
        props.box((x, gy + .24, z), (.24, .03, .24), 'steel')                                                # base plate
    props.tube([(x, FY - 1.7, fz + .1), (x, FY, fz + 1.7)], .03, 'steel', sides=4, segs=0)
for z in (fz + .1, fz + 1.7):                                           # cross braces, side to side
    gy = height(HALF, z - R_IN) + .42
    props.tube([(-1.1, gy, z), (1.1, FY - .3, z)], .022, 'steel', sides=4, segs=0)
    props.tube([(1.1, gy, z), (-1.1, FY - .3, z)], .022, 'steel', sides=4, segs=0)
props.box((0, FY, fz + .8), (2.6, .10, 2.3), 'galv')
panel(props, V((-1.3, 0, fz - .36)), V((1.3, 0, fz - .36)), FY + .02, FY + .92, 'checker', 0, .66)
panel(props, V((-1.3, 0, fz + 1.9)), V((-1.3, 0, fz - .3)), FY + .02, FY + .92, 'checker', 0, .55)
panel(props, V((1.3, 0, fz - .3)), V((1.3, 0, fz + 1.9)), FY + .02, FY + .92, 'checker', 0, .55)
props.box((0, FY + 3.1, fz + .9), (2.9, .08, 2.6), 'red')
for x in (-1.1, 1.1):
    props.tube([(x, FY + 3.05, fz + 1.7), (x, FY + 3.05, fz - .3)], .035, 'steel', sides=4, segs=0)
person(crowd, V((.15, FY + .05, fz + .3)), math.pi, False, 901, fine=True)

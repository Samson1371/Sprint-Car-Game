"""The wall with its signs, the fence posts, cables and mesh."""
import math

from mathutils import Vector as V
from mesh_kit import lerp

from track.base import HALF, LAP, R_IN, WALL_H, WALL_T, at, kit, path, rnd, swatch
from track.parts import mesh_part, props, quad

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
        top = [at(s0, WALL_T) + V((0, WALL_H, 0)), at(s1, WALL_T) + V((0, WALL_H, 0)),
               at(s1, WALL_T + .28) + V((0, WALL_H, 0)), at(s0, WALL_T + .28) + V((0, WALL_H, 0))]
        quad(props, top, [swatch['white']['uv']] * 4)
        back = [at(s1, WALL_T + .28) + V((0, -.3, 0)), at(s0, WALL_T + .28) + V((0, -.3, 0)),
                at(s0, WALL_T + .28) + V((0, WALL_H, 0)), at(s1, WALL_T + .28) + V((0, WALL_H, 0))]
        quad(props, back[::-1], [kit.rect_uv('concrete', u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])
    # fence post with the top bent in over the track
    base = at(a, WALL_T + .16)
    inward = (at(a, WALL_T - 1) - at(a, WALL_T))
    inward.y = 0
    inward.normalize()
    H = 4.0
    props.tube([base + V((0, WALL_H - .1, 0)), base + V((0, H - .6, 0)), base + V((0, H + .1, 0)) + inward * .75],
               .045, 'galv', sides=5, bend=.4, segs=2)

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
        quad(mesh_part, [fp(a, f0), fp(b, f0), fp(b, f1), fp(a, f1)],
             [(i * L / .8, y0 / .8), ((i + 1) * L / .8, y0 / .8), ((i + 1) * L / .8, y1 / .8), (i * L / .8, y1 / .8)])

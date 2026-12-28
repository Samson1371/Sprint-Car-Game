"""The top wing with its braces and rails, and the nose wing."""
import math

from mathutils import Matrix, Vector as V, noise
from mesh_kit import curve, lerp, smooth

from car.base import LOW, RAIL, RAM, TOP_A, TOP_C, kit, rx


# --- wings
def wing_frame(center, attack):
    """Local wing axes: x left, y off the chord line, z forward. Positive attack drops the nose."""
    return Matrix.Translation(V(center)) @ Matrix.Rotation(attack, 4, 'X')


EDGE = .005
wt = kit.part('wing_top', (0, 1.630, -.45))
wt.xform = wing_frame((0, *TOP_C), TOP_A)
DENTS = 0 if LOW else 1


def dent(x, z, amp, seed):
    """Small dents and the slight oil-canning of thin sheet."""
    q = V((x * 3.1 + seed, z * 3.1, seed * 1.7))
    big = noise.noise(q) * .55
    ding = max(0, noise.noise(q * 2.7) - .38) * 2.2
    return -(big + ding) * amp


def foil(part, attack, half_span, chord, thick, nose, dish, kick, rect, under, spans, wicker, dents):
    """Sheet-metal wing: rounded nose, top flat from `nose` metres back, square corners, belly underneath."""
    tn = nose / chord
    n = 9 if LOW else 18
    ts = [(i / n) ** 1.6 for i in range(n + 1)]
    look, _ = part._look('paint')
    lip = -thick * .42                                 # how far the leading edge sits below the flat top

    def top(t):
        if t < tn:
            return lip * (1 - math.sqrt(1 - (1 - t / tn) ** 2))
        k = (t - tn) / (1 - tn)
        return -dish * math.sin(math.pi * k) ** 1.5 + kick * k ** 3

    def bottom(t):
        end = top(1) - .006
        if t < .24:
            return lerp(lip, -thick, math.sqrt(1 - (1 - t / .24) ** 2))
        k = (t - .24) / .76
        return lerp(-thick, end, k * k * (3 - 2 * k))
    prof = [(chord * (.5 - t), top(t), t, 0) for t in reversed(ts)] + [(chord * (.5 - t), bottom(t), t, 1) for t in ts[1:]]
    rows = []
    for i in range(spans + 1):
        x = lerp(-half_span, half_span, i / spans)
        edge = min(1, (half_span - abs(x)) / (half_span * .15))
        rows.append([part._v((x, y + dents * edge * min(1, t * 6) * dent(x, zz, .006, 3 + 9 * sd), zz), look) for zz, y, t, sd in prof])
    for i in range(spans):
        u0, u1 = 1 - i / spans, 1 - (i + 1) / spans
        for j in range(len(prof) - 1):
            r = rect if j < n else under
            uv = [kit.rect_uv(r, u0, prof[j][2]), kit.rect_uv(r, u0, prof[j + 1][2]),
                  kit.rect_uv(r, u1, prof[j + 1][2]), kit.rect_uv(r, u1, prof[j][2])]
            part._f((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]), uv)
    # wicker bill: a strip of angle, standing straight up whatever the wing's angle
    y1 = top(1)
    part.box((0, y1 + wicker / 2 * math.cos(attack), -chord / 2 + .002 - wicker / 2 * math.sin(attack)), (half_span * 2, wicker, .003), 'alu', rx(-attack))
    part.box((0, y1 + .0015, -chord / 2 + .012), (half_span * 2, .003, .022), 'alu')
    return top, bottom


wt_skin, wt_belly = foil(wt, TOP_A, .76, 1.52, .165, .14, .022, .05, 'foil_top', 'foil_under', 6 if LOW else 20, .038, DENTS)


def board(part, s, x, front, rear, top, bot, clip, rects, nz, ny, dents):
    """Side board: one flat sheet of aluminium, edge trim, no ribs or vents. clip: how far the lower front corner is cut up,
    or the whole lower edge as a list of (z, y)."""
    def pt(u, v):
        z = lerp(front, rear, u)
        lo = curve(clip, z) if isinstance(clip, list) else bot + clip * (1 - smooth(0, .34, u)) ** 1.6
        hi = top - .05 * (1 - smooth(0, .10, u)) ** 2
        inside = min(1, min(u, 1 - u) * 9, min(v, 1 - v) * 6)
        return (s * (x + dents * inside * dent(z + s * 4, lerp(lo, hi, v), .007, 21)), lerp(lo, hi, v), z)

    def ov(u, v):
        return kit.rect_uv(rects[0], u if s > 0 else 1 - u, (top - pt(u, v)[1]) / (top - bot))

    def iv(u, v):
        return kit.rect_uv(rects[1], 1 - u if s > 0 else u, (top - pt(u, v)[1]) / (top - bot))
    part.sheet(pt, nz, ny, .003, 'paint', 'paint_in', ov, iv, flip=s < 0)
    m = 8 if LOW else 18
    loop = [pt(i / m, 0) for i in range(m + 1)] + [pt(1, 1)] + [pt(1 - i / m, 1) for i in range(1, m + 1)]
    part.tube(loop + [loop[0]], EDGE, 'alu', segs=0, caps=False, sides=4 if LOW else 6)


for s in (1, -1):
    # Asymmetrical 410 top wing: left (inside) board sits high above the foil to catch side air,
    # right (outside) board sits low below the foil so clean air flows over the top and seals underneath.
    sb_top, sb_bot, sb_clip = (.50, -.26, .08) if s > 0 else (.20, -.56, .22)
    board(wt, s, .764, .915, -.915, sb_top, sb_bot, sb_clip, ('sb_l' if s > 0 else 'sb_r', 'sb_in'), 14 if LOW else 34,
          4 if LOW else 14, DENTS)
    # four braces a side above the wing, from the top skin out to just under the board's top edge
    for z, foot_z in ((.825, .690), (.366, .366), (-.275, -.275), (-.825, -.680)):
        t = .5 - foot_z / 1.52
        foot = V((s * .56, wt_skin(t) + DENTS * min(1, t * 6) * dent(s * .56, foot_z, .006, 3), foot_z))
        head = V((s * .757, sb_top - .044, z))
        way = (head - foot).normalized()
        wt.tube([foot + way * .003, head], .009, 'alu', segs=0)
        wt.box(foot + V((-s * .012, .0015, 0)), (.066, .004, .034), 'alu')
        wt.box(head + V((s * .004, -.012, 0)), (.004, .060, .034), 'alu')
        if not LOW:
            for q in (-.036, .013):                                     # rivets
                wt.lathe([(.0045, 0), (.0045, .002), (0, .004)], foot + V((s * q, .003, 0)), (0, 1, 0), 'bolt', segs=6)
            for q in (-.034, .012):
                wt.lathe([(.0045, 0), (.0045, .002), (0, .004)], head + V((s * .002, q, 0)), (-s, 0, 0), 'bolt', segs=6)
    # rods below, from belly to board
    rod_y = sb_bot + .06 if s > 0 else sb_bot + .10
    for z in (.42, -.05, -.52):
        foot = V((s * .47, wt_belly(.5 - z / 1.52) + .006, z))
        wt.tube([foot, (s * .760, rod_y, z)], .0085, 'steel', segs=0)
        wt.box(foot + V((s * .010, -.009, 0)), (.050, .004, .034), 'alu')
    # slider rails, hung off the belly on brackets
    wt.box((s * .25, RAIL + .014, -.06), (.026, .022, .92), 'alu', bevel=.004)
    for z in (.36, .10, -.18, -.46):
        wt.box((s * .25, RAIL + .045, z), (.006, .055, .05), 'alu')
wt.box((0, RAM + .034, .235), (.05, .096, .02), 'alu', bevel=.003)      # where the cylinder's rod pins on

FW_C = (0, .755, 1.30)            # just high enough for the front tires to pass under it at full steering, and no higher: the driver looks over it
FW_A = math.radians(30)
# The boards' lower edge arches over the tires as they steer and rise. (z, y) on the wing's own axes, back to front.
FW_ARCH = [(-.346, -.170), (-.29, -.150), (-.20, -.095), (-.10, -.050), (0, -.044), (.10, -.068), (.19, -.120), (.255, -.180), (.314, -.215)]
wf = kit.part('wing_front', (0, .66, 1.255))
wf.xform = wing_frame(FW_C, FW_A)
_, fw_belly = foil(wf, FW_A, .455, .61, .060, .08, .012, .02, 'fw_top', 'foil_under', 4 if LOW else 10, .020, DENTS * .5)
for s in (1, -1):
    # 0.66 m boards. With the edge trim they stop 0.021 m past the wing's front edge
    board(wf, s, .459, .314, -.346, .085, -.215, FW_ARCH, ('fsb_l', 'fsb_l') if s > 0 else ('fsb_r', 'fsb_r'), 12 if LOW else 22, 2 if LOW else 5,
          DENTS * .5)
    # mounts: the front pair clamps to the torsion tube, the rear pair to the shock mount
    for back, foot in ((.10, V((s * .262, .470, 1.33))), (-.13, V((s * .253, .650, 1.115)))):
        foot = wf.xform.inverted() @ foot
        wf.tube([(foot.x, fw_belly(.5 - back / .61) + .012, back), foot], .009, 'steel', segs=0)
        wf.box(foot, (.030, .058 if back > 0 else .036, .058 if back > 0 else .036), 'alu', bevel=.005)

"""The five meshes that hold everything standing up, and flat pictures to put on them."""
from mathutils import Vector as V
from mesh_kit import lerp

from track.base import TIRES, kit

# --- everything standing up
props = kit.part('props', (0, 0, 0))
crowd = kit.part('crowd', (0, 0, 0))
crowd_more = kit.part('crowd_more', (0, 0, 0))   # left out on Low
crowd.beats, crowd_more.beats = [], []
glow = kit.part('glow', (0, 0, 0))
mesh_part = kit.part('fence', (0, 0, 0))
markers = kit.part('marker_tires', (0, 0, 0)) if TIRES else props
props.tints = {}                           # paint and dirt mixed into the baked light, by corner number: (red, green, blue)
markers.tints = {} if TIRES else props.tints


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

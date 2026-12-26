"""Finds tube ends that touch nothing solid, so no bar on the car hangs in open air."""
from mathutils.bvhtree import BVHTree

SLACK = 0.003      # a gap the eye cannot find
LOOK = 0.45        # how far to search for the nearest neighbour
SKIN = ('panel_', 'hood')      # thin sheets a bar may pass through but cannot be bolted to


def _shapes(part):
    """One number per face: faces that share points belong to the same shape."""
    parent = list(range(len(part.verts)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for face in part.faces:
        for i in face[1:]:
            parent[root(i)] = root(face[0])
    return [root(face[0]) for face in part.faces]


def _touches(tree, owner, tips, own, point, radius):
    """The nearest other shape to a tube end, whether it touches one, and whether that one could hold it up."""
    nearest = {}
    for spot, normal, index, dist in tree.find_nearest_range(point, LOOK):
        shape = owner[index]
        if shape != own and (shape not in nearest or dist < nearest[shape][0]):
            nearest[shape] = (dist, (point - spot).dot(normal) < 0)
    touching = [shape for shape, (dist, inside) in nearest.items() if inside or dist - radius <= SLACK]
    # Two bars that only meet tip to tip do not hold each other up, unless they run on as one.
    held = [s for s in touching if not s[0].startswith(SKIN)
            and not any((at - point).length < 3 * max(radius, r) for at, r in tips.get(s, ()))]
    return min((dist - radius for dist, _ in nearest.values()), default=LOOK), bool(touching), bool(held)


def _floating(tree, owner, verts, polys):
    """Lists whole shapes that neither cross nor sit within a hair of any other shape."""
    joined = {owner[a] for a, b in tree.overlap(tree) if owner[a] != owner[b]}
    corners = {}
    for shape, face in zip(owner, polys):
        if shape not in joined:
            corners.setdefault(shape, set()).update(face)
    for shape, points in corners.items():
        near = min((dist for i in points for _, _, index, dist in tree.find_nearest_range(verts[i], .05) if owner[index] != shape), default=.05)
        if near > SLACK:
            at = [sum(verts[i][k] for i in points) / len(points) for k in range(3)]
            print(f'FLOATS {shape[0]:13s} {near * 1000:4.0f} mm away, centre {at[0]:.3f} {at[1]:.3f} {at[2]:.3f}')


def report(parts, everything=False):
    """Prints and counts the ends in open air. `everything` also lists ends held only by a panel or by another tip."""
    verts, polys, owner, tips = [], [], [], {}
    for p in parts:
        base = len(verts)
        verts += [tuple(v) for v in p.verts]
        polys += [tuple(i + base for i in face) for face in p.faces]
        shapes = [(p.name, s) for s in _shapes(p)]
        owner += shapes
        p.end_shapes = [shapes[face] for _, _, face in p.ends]
        for (at, radius, _), shape in zip(p.ends, p.end_shapes):
            tips.setdefault(shape, []).append((at, radius))
    tree = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
    rows = []
    for p in parts:
        for (at, radius, _), shape in zip(p.ends, p.end_shapes):
            gap, touching, held = _touches(tree, owner, tips, shape, at, radius)
            if not touching or (everything and not held):
                rows.append((not touching, gap, p.name, at))
    for loose, gap, name, at in sorted(rows, key=lambda r: (not r[0], -r[1])):
        print(f"{'LOOSE' if loose else 'WEAK '} END {name:13s} gap {gap * 1000:4.0f} mm at x {at.x:.3f} y {at.y:.3f} z {at.z:.3f}")
    if everything:
        _floating(tree, owner, verts, polys)
    count = sum(r[0] for r in rows)
    print('LOOSE ENDS', count)
    return count

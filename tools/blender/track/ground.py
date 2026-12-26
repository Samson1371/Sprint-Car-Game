"""The clay, the infield and the ground outside the wall."""
import bpy
import mesh_kit as mk

from track.base import LAP, SS, WIDTH, at, light_uv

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

"""Where the car sits for the turn view."""
import math

import bpy
import mesh_kit as mk
from mathutils import Matrix

from track.base import ARC, HALF, frame_at
from track.ground import scene

# --- the car's marks for the turn view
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

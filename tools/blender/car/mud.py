"""Where the clay lands on the car."""
import math

from mesh_kit import smooth


def mud_bias(p, n, mult, part):
    """How much clay lands here, 0..1. The tires throw it back and up: thick behind each wheel and low on the panels,
    thin on the wings, next to nothing up high."""
    if part.startswith('tire'):
        return .9
    side = smooth(.10, .30, abs(p.x))
    low = 1 - smooth(.16, .72, p.y)
    high = 1 - smooth(.62, 1.15, p.y)
    # behind the front tires: a plume that climbs as it goes back, and thins out
    back = .95 - p.z
    front_plume = 0
    if back > -.05:
        climb = .34 + .26 * back
        front_plume = math.exp(-((p.y - climb) / (.20 + .10 * back)) ** 2) * math.exp(-max(0, back) / .85) * smooth(-.05, .15, back) * side
    # behind the rear tires, which throw the most
    back = -1.25 - p.z
    rear_plume = 0
    if back > -.12:
        rear_plume = math.exp(-((p.y - .45) / .30) ** 2) * smooth(-.12, .10, back) * (.45 + .55 * side)
    v = .06 + .50 * low + .88 * front_plume * high + .66 * rear_plume + .10 * max(0, -n.y) * high
    if p.z > 1.0:                                # nothing throws clay on its own nose
        v = .10 + .22 * low
    if part.startswith('wing_top'):
        v = .035 + .11 * (1 - smooth(1.15, 1.45, p.y)) * smooth(.6, -.9, p.z)
    if part == 'wing_front':
        v = .10 + .10 * (1 - smooth(.55, .72, p.y))
    if part.startswith('wheel'):
        v = .09 + (.04 if part.startswith('wheel_r') else 0)
        if part == 'wheel_rl' and p.x < .490:    # the cover on its back
            v = .20
    if part.startswith('axle_front'):
        v = .16 + .10 * max(0, -n.y)
    if part == 'steering_wheel':
        v = .07
    if part == 'driver':
        v = .20 + .12 * smooth(.70, .95, p.y) * smooth(-.70, -.50, p.z)
    if part.startswith(('bumper', 'nerf')):
        v *= .62
    if part == 'frame' and p.z > .92:
        v = .15
    return max(0.0, min(1.0, v * (.6 + .4 * mult)))

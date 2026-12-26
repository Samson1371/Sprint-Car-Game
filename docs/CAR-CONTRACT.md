# Car contract

Owner: Lead. The Developer and Artist both build to this. Only the Lead changes it.

**Units and axes:** metres, kilograms, seconds. +Y up, +Z forward, +X to the car's left. The car's origin is
on the ground, midway between the axles.

**Sizes below are starting values.** The Lead confirms them before the first BUILD.

| Part name | What it is | Pivot (origin) | Can come off (later stages) |
|---|---|---|---|
| `frame` | Tube chassis, cage, engine, tank | Car origin | No |
| `hood` | Hood and nose panels | Front mount | Yes |
| `panel_left`, `panel_right` | Side panels | Front edge | Yes |
| `wing_top` | Top wing with side boards, about 1.5 x 1.5 m | Center mount | Yes |
| `wing_front` | Nose wing, about 0.9 x 0.6 m | Center mount | Yes |
| `bumper_front`, `bumper_rear` | Bumpers | Center mount | Yes |
| `nerf_left`, `nerf_right` | Side bars | Front mount | Yes |
| `axle_front`, `axle_rear` | Solid axles | Axle center | Bends |
| `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` | Rims | Hub center | Yes |
| `tire_fl`, `tire_fr`, `tire_rl`, `tire_rr` | Tires, child of the wheel | Hub center | Goes flat, yes |
| `steering_wheel` | Steering wheel | Hub | No |
| `driver` | Suited driver with helmet | Seat | Climbs out |

| Size | Start with |
|---|---|
| Wheelbase | 2.20 m |
| Overall width at rear tires | 2.00 m |
| Height to top of wing | 2.10 m |
| Front tire radius | 0.32 m |
| Left rear / right rear radius | 0.41 m / 0.46 m |

**What the simulation gives the view each step:** position and rotation of the car; steer angle; each
wheel's spin, travel, slip and load; each part's state; engine speed; throttle; speed; surface under each
wheel; and the list of events since the last step.

# Car contract

Owner: Lead. The Developer and Artist both build to this. Only the Lead changes it.

**Units and axes:** metres, kilograms, seconds. +Y up, +Z forward, +X to the car's left. The car's origin is
on the ground, midway between the axles.

**Sizes below are confirmed for stage 0** (Lead, 2026-12-25).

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

| Size | Value |
|---|---|
| Wheelbase | 2.20 m (front hubs z = +1.10, rear hubs z = -1.10) |
| Overall width at rear tires | 2.00 m, right rear set out further than left rear |
| Height to top of wing | 2.10 m, the highest point of `wing_top` with side boards included |
| Front tire | radius 0.32 m, width 0.22 m |
| Left rear tire | radius 0.38 m, width 0.36 m |
| Right rear tire | radius 0.42 m, width 0.41 m |
| Hub x: front left / front right | +0.66 / -0.66 m |
| Hub x: rear left / rear right | +0.76 / -0.855 m |
| Hub y | equal to that tire's radius, so every tire touches y = 0 |
| Top wing side boards | up to 0.76 m tall, 1.83 m long |

Tire change from the first draft: right rear 0.46 to 0.42 m and left rear 0.41 to 0.38 m. A real 105/16.0-15
right rear is listed at 33.1 in across and 16 in wide (0.42 m radius, 0.41 m). No spec was found for the left rear
or the fronts; those are estimates for the owner to correct.

**Model file (stage 0):** `public/models/car.glb`, one object per part, named exactly as above. Each `tire_*` is a
child of its `wheel_*`. All other parts are children of one root object named `car`. Wheels spin about local X;
front wheels steer about local Y. Pivots not given as numbers above are set by the Artist to match the table's
wording, reported in READY, and then written in here by the Lead.

**What the simulation gives the view each step:** position and rotation of the car; steer angle; each
wheel's spin, travel, slip and load; each part's state; engine speed; throttle; speed; surface under each
wheel; and the list of events since the last step.

Stage 0 has no simulation, so none of this is sent yet. The car is posed by the view.

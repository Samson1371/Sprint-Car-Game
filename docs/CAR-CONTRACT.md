# Car contract

Owner: Lead. The Developer and Artist both build to this. Only the Lead changes it.

**Units and axes:** metres, kilograms, seconds. +Y up, +Z forward, +X to the car's left. The car's origin is
on the ground, midway between the axles.

**Sizes come from the owner:** Part A of `docs/REAL-CAR-SPECS.md`, copied in full at the end of this file. If this
file and Part A disagree, Part A wins. Updated 2026-12-25.

| Part name | What it is | Pivot (origin) | Can come off (later stages) |
|---|---|---|---|
| `frame` | Tube chassis, cage, engine, tanks, torsion bars, wing slider posts and cylinder | Car origin | No |
| `hood` | Hood and nose panels | Front mount | Yes |
| `panel_left`, `panel_right` | Side panels, with the pointed panel beside the headrest | Front edge | Yes |
| `wing_top` | Top wing with side boards and wicker bill, 1.52 x 1.52 m | Center mount | Yes |
| `wing_front` | Nose wing with side boards and wicker bill, 0.91 x 0.61 m | Center mount | Yes |
| `bumper_front`, `bumper_rear` | Bumpers | Center mount | Yes |
| `nerf_left`, `nerf_right` | Side bars | Front mount | Yes |
| `axle_front`, `axle_rear` | Straight solid axles; `axle_rear` includes the quick-change rear end | Axle center | Bends |
| `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` | Rims | Hub center | Yes |
| `tire_fl`, `tire_fr`, `tire_rl`, `tire_rr` | Tires, child of the wheel | Hub center | Goes flat, yes |
| `steering_wheel` | Steering wheel | Hub | No |
| `driver` | Suited driver with helmet | Seat | Climbs out |

| Size | Value |
|---|---|
| Wheelbase | 2.20 m (front hubs z = +1.10, rear hubs z = -1.10) |
| Overall width at rear tires | 1.98 m |
| Height to top of wing | 2.40 m, the highest point of `wing_top` with side boards included (Part A gives no height; the owner chose 2.40 m on 2026-12-25) |
| Top wing angle | 22 degrees to the ground, measured along the side boards, front edge low, back edge high (owner, 2026-12-25) |
| Front tires, 85/8.0-15 | radius 0.344 m, width 0.20 m |
| Left rear tire, 94/15-15 | radius 0.38 m, width 0.38 m |
| Right rear tire, 105/16.0-15 | radius 0.42 m, width 0.41 m |
| All wheels | 15 inch (0.381 m) diameter |
| Hub x: front left / front right | +0.66 / -0.66 m (Part A gives no front width) |
| Hub x: rear left / rear right | +0.73 / -0.855 m |
| Hub y: front / rear left / rear right | 0.344 / 0.38 / 0.42 m, so every tire touches y = 0 |

**Lead's readings of Part A**
- "Must not stick out past the rear tires" covers the sides and the back: all of `wing_top` stays between x = -1.06
  and +0.92, and no further back than z = -1.52.
- The slider's posts and cylinder belong to `frame`. The rails on the underside of the wing belong to `wing_top`.

**Model files:** `public/models/car.glb` (High) and `public/models/car-low.glb` (Low), with the same 22 parts, names and
pivots, one object per part. Both are packed with meshopt, so a loader needs three's MeshoptDecoder. Each `tire_*` is a
child of its `wheel_*`. All other parts are children of one root object named `car`. Wheels spin about local X; front
wheels steer about local Y.

**Pivots** (x, y, z in metres, car coordinates). Set by the Artist, accepted by the Lead for stage 0. Wheel and tire
pivots are the hub positions above.

| Part | Pivot |
|---|---|
| `frame` | 0, 0, 0 |
| `hood` | 0, 0.52, 1.36 |
| `panel_left` / `panel_right` | +0.325 / -0.325, 0.66, 0.14 |
| `wing_top` | 0, 1.630, -0.45 |
| `wing_front` | 0, 0.66, 1.255 |
| `bumper_front` | 0, 0.36, 1.36 |
| `bumper_rear` | 0, 0.52, -1.32 |
| `nerf_left` / `nerf_right` | +0.31 / -0.31, 0.27, 0.50 |
| `axle_front` | 0, 0.344, 1.10 |
| `axle_rear` | 0, 0.398, -1.10 |
| `steering_wheel` | 0, 0.905, -0.14 |
| `driver` | 0, 0.36, -0.62 |

**What the simulation gives the view each step:** position and rotation of the car; steer angle; each
wheel's spin, travel, slip and load; each part's state; engine speed; throttle; speed; surface under each
wheel; and the list of events since the last step.

Stage 0 has no simulation, so none of this is sent yet. The car is posed by the view.

## Part A, word for word

The car is a modern winged 410 sprint car.
TIRES AND WHEELS
- Fronts, both sides: 85/8.0-15. Radius 0.344 m, width 0.20 m. Front hub height 0.344 m.
- Left rear: 94/15-15. Radius 0.38 m, width 0.38 m.
- Right rear: 105/16.0-15. Radius 0.42 m, width 0.41 m.
- All wheels are 15 inch diameter.
CHASSIS
- Wheelbase 2.20 m.
- Overall width at the rear tires 1.98 m. Left rear hub at x = +0.73, right rear hub at x = -0.855.
- Straight axle front and rear, torsion bar suspension, quick-change rear end. Model them where they can be seen.
TOP WING (wing_top)
- Center foil 1.52 x 1.52 m, square corners, up to 0.23 m thick. The top surface goes flat within 0.15 m of the front edge.
- Side boards 1.83 m long, 0.76 m tall.
- Wicker bill on the back edge, 0.038 m high, standing straight up.
- Must not stick out past the rear tires.
- Sits on a slider so it can move forward and back. Model the slider and its cylinder.
NOSE WING (wing_front)
- Center foil 0.91 m wide, 0.61 m long, up to 0.09 m thick, square corners.
- Side boards 0.66 m long, 0.30 m tall, no more than 0.025 m past the front edge.
- Wicker bill on the back edge, up to 0.05 m high.
- Front edge no more than 0.51 m ahead of the front of the front axle, and at least 0.025 m behind the front of the bumper.
WING LOOK
- Thin sheet aluminum with rivets and small dents. No vents or ridges. Not a thick plastic slab.
ENGINE LOOK (part of `frame`)
- Small-block V8, cast aluminum block and heads, on the car's centerline.
- Mechanical fuel injection: eight intake stacks in two rows of four, out in the open. People notice these first.
- Magneto, fuel lines, and headers running out both sides.
- Dry sump oil system, with the tank and lines where they can be seen.
- No turbo, no supercharger, no hood scoop.
- Worn metal, heat color on the headers, some oil and dirt. Not shiny toy chrome.
If time is short, do them in this order: tires and stance, top wing, nose wing, intake stacks and headers, then everything else.

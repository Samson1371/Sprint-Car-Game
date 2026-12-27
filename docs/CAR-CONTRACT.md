# Car contract

Owner: Lead. The Developer and Artist both build to this. Only the Lead changes it.

**Units and axes:** metres, kilograms, seconds. +Y up, +Z forward, +X to the car's left. The car's origin is
on the ground, midway between the axles.

**Sizes come from the owner:** Part A of `docs/REAL-CAR-SPECS.md`, copied in full at the end of this file. If this
file and Part A disagree, Part A wins. Updated 2026-12-27: the owner moved the left rear hub from +0.73 to +0.65.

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
| `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` | Rims. `wheel_rl` includes a thin round aluminum mud cover that closes its back, facing the frame | Hub center | Yes |
| `tire_fl`, `tire_fr`, `tire_rl`, `tire_rr` | Tires, child of the wheel | Hub center | Goes flat, yes |
| `steering_wheel` | Steering wheel | Hub | No |
| `driver` | Suited driver with helmet | Seat | Climbs out |

| Size | Value |
|---|---|
| Wheelbase | 2.20 m (front hubs z = +1.10, rear hubs z = -1.10) |
| Overall width at rear tires | 1.90 m |
| Height to top of wing | 2.40 m, the highest point of `wing_top` with side boards included (Part A gives no height; the owner chose 2.40 m on 2026-12-25) |
| Top wing angle | 22 degrees to the ground, measured along the side boards, front edge low, back edge high (owner, 2026-12-25) |
| Front tires, 85/8.0-15 | radius 0.344 m, width 0.20 m |
| Left rear tire, 94/15-15 | radius 0.38 m, width 0.38 m |
| Right rear tire, 105/16.0-15 | radius 0.42 m, width 0.41 m |
| All wheels | 15 inch (0.381 m) diameter |
| Hub x: front left / front right | +0.66 / -0.66 m (Part A gives no front width) |
| Hub x: rear left / rear right | +0.65 / -0.855 m. The left rear tire spans x = +0.46 to +0.84 |
| Nose wing angle | 30 degrees to the ground, measured along the side boards, front edge low (owner, 2026-12-27: "about 30") |
| Hub y: front / rear left / rear right | 0.344 / 0.38 / 0.42 m, so every tire touches y = 0 |

**Lead's readings of Part A**
- "Must not stick out past the rear tires" covers the sides and the back: all of `wing_top` stays between x = -1.06
  and +0.84, and no further back than z = -1.52.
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

## The track

World coordinates are the ones in `public/models/track.glb`: metres, +Y up, origin in the middle of the infield. The front
straight runs along +X at z > 0, and the infield is on the driver's left.

**The model is the truth.** The driving surface is the `clay` mesh in `track.glb`. The simulation reads its heights from data
taken out of that file, not from the formula, because the loose ridge has noise in it. If the Artist ever changes the
clay or the wall, the data is taken again in the same commit round.

| Thing | Value |
|---|---|
| Shape | Two straights joined by two half circles centered at x = +42 and x = -42, z = 0 |
| t | Metres outward from the inside edge. The inside edge is 26 m from the center line of the oval (26 m radius in the turns) |
| Lap | 384.8 m, measured at t = 8.5 |
| Clay | t = 0 to 17, banked: 1.9 m of rise in the middle of the straights, 3.8 m in the turns |
| Change of banking | One smooth curve, level at both ends, from 20 m inside each turn's end to 35 m down the straight, measured at t = 8.5 (Lead's ruling, 2026-12-26). The first model had a kink where turn meets straight that threw the car into the air |
| Inside berm | A 0.22 m hump at t = -0.9 |
| Loose ridge | 0.17 m, at about t = 14.7 |
| Wall face | t = 17.3, top 0.95 m above the clay's outer edge, catch fence above it. Nothing gets past it |
| Start/finish line | x = 0 on the front straight, under the flag stand |
| Grip | Tacky t = 0 to 5.5, slick 5.5 to 13, loose 13 to 17, blended over about 1 m. Loose dirt is drawn from t = 12.6 to 14.4 up |
| Infield (t < -1.6) | Thin grass over dirt, near y = 0. Drivable, with low grip |

**Solid things on the infield.** Use simple round-cornered shapes, so a car slides off them.
- Marker tires: nine in each turn at t = -1.7, one every 18 degrees starting 18 degrees into the turn. Each stands facing
  the track, half buried: 1.56 m wide along the track, 0.52 m thick, top about 0.94 m up.
- Push trucks, 1.95 x 5.3 m, as x, z, heading in radians: (22, 19, 1.25), (-28, 20.5, 1.9), (52, 7, 0.4), (-48, -9, -2.6).
- Barrels, 0.29 m radius, as x, z: (14, 21.5), (15.1, 21.8), (-20, -20), (-6, 21).

## Between the simulation, the app and the view

The Developer writes these types in `src/shared/`. The app owns the state, the simulation and the input devices. The view
owns everything drawn or heard, except the tuning panel and the test lap report, which are the app's.

```ts
// Changes to view.ts
type ScreenId = 'menu' | 'garage' | 'track' | 'settings' | 'race' | 'pause'
type RaceCameraId = 'chase' | 'helmet'
interface Settings { quality: Quality; volume: number; steeringHelp: number }   // steeringHelp 0..1
interface AppState { /* as before, plus */ raceCamera: RaceCameraId; settingsBack: 'menu' | 'pause' }
type Intent = /* as before, plus */ { type: 'raceCamera'; raceCamera: RaceCameraId }   // sent by C; the view may send it too
interface View { draw(state, input, dt, race: Readonly<RaceFrame> | null): void /* the rest as before */ }

// New
type SurfaceId = 'tacky' | 'slick' | 'loose' | 'infield'
interface Vec3 { x: number; y: number; z: number }
interface WheelFrame {
  angle: number        // radians turned about local X. Positive rolls forward. Keeps counting past a full turn
  spinSpeed: number    // radians a second
  travel: number       // metres up toward the body. 0 when the car stands still
  slip: number         // metres a second between the tire and the ground
  load: number         // newtons
  surface: SurfaceId
  onGround: boolean
}
interface CarFrame {
  position: Vec3                                       // the car's origin
  rotation: { x: number; y: number; z: number; w: number }  // roll and pitch of the body included
  velocity: Vec3                                       // metres a second. Its direction is where the car is going
  speed: number                                        // metres a second
  slideAngle: number   // radians from where the car goes to where it points. Positive: nose to the left, a normal slide
  steer: number        // front wheels, radians. Positive steers left
  throttle: number     // 0..1, after any help
  brake: number        // 0..1
  engineRpm: number
  scrape: number       // 0..1, how hard it is rubbing on something right now
  wheels: readonly [WheelFrame, WheelFrame, WheelFrame, WheelFrame]   // fl, fr, rl, rr
}
interface LapFrame { current: number | null; last: number | null; best: number | null }   // seconds
type RaceEvent =
  | { type: 'hit'; speed: number; at: Vec3 }   // metres a second into the wall or object
  | { type: 'reset' }                          // the car jumped: cut the camera, drop the dust trail
interface RaceFrame { car: CarFrame; lap: LapFrame; events: readonly RaceEvent[] }
```

- **Blending is the app's job.** `race` is already blended between two steps. The view draws it as it is. The app reuses the
  object, so the view reads it during `draw()` and doesn't keep it. `events` holds what happened since the last draw.
- `race` is null when there is no drive. It stays there, frozen, on the pause screen and in Settings opened from pause.
- **Moving between screens:** `goto race` starts a drive from the menu and carries on from pause. `goto menu` ends the drive.
  Settings goes back to `state.settingsBack`. During `race` the app keeps Esc, Start, C, R, F2 and F8 for itself and
  passes the view no menu actions, only `device`. On the pause screen Start carries on by itself, and the view handles
  `back` as carry on.
- **Placing the car:** the `car` root takes `position` and `rotation`. Wheels then move by `travel` along the body's up.
  Each axle is solid, so the view lays `axle_front` and `axle_rear` through their two hubs.
- **Rolling radius** in the simulation: left rear 0.380 m (94 inches around), right rear 0.4245 m (105 inches around),
  which is the owner's 11 inches of stagger. Hub heights stay as in the table above.
- Parts coming off, and each part's state, wait for the damage stage.

**Ways in for tests.** These use the same code the player's game uses, never a copy of it.
- `ViewStats` also has `quality`: the quality the last frame was really drawn at. It differs from `settings.quality` while High
  is loading. The test lap waits until the two match, and its report shows this one.
- `window.__game.race` is the `RaceFrame`, or null when there is no drive. It is read-only: changing it doesn't change the
  drive. `window.__game.goto` also takes `'race'` and `'pause'`.
- `src/core` can be driven from Node with no browser. The Developer picks the names and lists them in `src/core/README.md`:
  - start a drive from a seed, the steering help and the tuning, with the car placed where Drive places it
  - take one step of 1/120 s with steering -1 to 1 (positive is left), gas 0 to 1 and brake 0 to 1, or with keys held down,
    which go through the same ramp the player's keys do
  - read the `RaceFrame` after a step
  - R
  - the F8 test driver

## Part A, word for word

The car is a modern winged 410 sprint car.
TIRES AND WHEELS
- Fronts, both sides: 85/8.0-15. Radius 0.344 m, width 0.20 m. Front hub height 0.344 m.
- Left rear: 94/15-15. Radius 0.38 m, width 0.38 m.
- Right rear: 105/16.0-15. Radius 0.42 m, width 0.41 m.
- All wheels are 15 inch diameter.
CHASSIS
- Wheelbase 2.20 m.
- Overall width at the rear tires 1.90 m. Left rear hub at x = +0.65, right rear hub at x = -0.855.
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

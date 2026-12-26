# VERIFY stage 0, attempt 1: PASS

Commit checked: `4f8fdcf51ca35786774dc4e47110f8444aabdd9c`, from a new clone outside the repository, built with
`VITE_BUILD_SHA` set the way the publish workflow does it. Dec 25, 2026. By the Verifier, from my own runs only.

Machine: this laptop, Intel UHD Graphics 620 (Direct3D 11 through Chrome), Chrome 159, visible window, 1280x720,
served from `/Sprint-Car-Game/` with exact letter case. Scripts are in `verify/checks/`; each row's full output is in the
JSON files in `verify/evidence-0-1/`.

| AC | Command | Expected | Got | Result |
|---|---|---|---|---|
| 0.1 | `01-clean-build`, `15-rough-play` | Pinned versions, layout, five scripts, clean install, no Rapier in package.json, code or build | `npm ci`, typecheck, 67 of 67 tests and build all exit 0; dev and preview serve; clone stays clean | PASS |
| 0.2 | `10-views` | All files load from the subfolder, no outside host | 35 requests, all local, none missing | PASS |
| 0.3 | `11-input`, `15-rough-play` | Each device alone does everything; switching works | Mouse, keyboard and simulated controller each reach every control and go back; every switching order works | PASS |
| 0.4 | `12-settings`, `11-input` | Kept after reload; bad data gives defaults, no error | Kept for four pairs and for each device; 21 kinds of bad data and missing data handled | PASS |
| 0.5 | `10-views`, `14-frame-rate` | Hook tells the truth and jumps anywhere | Build id 4f8fdcf; draw calls, triangles, card name and frame count match my own readings | PASS |
| 0.7 | `02-car-parts`, close-ups | Parts, names, sizes, parenting, Part A items | Both models: 147 rows, 0 FAIL. Part A items seen in the garage on High | PASS (parts) |
| 0.8 | `13-garage-camera`, `11-input` | Spin and zoom with each device; never through car or floor | 73 camera places, seed 1: nearest 0.85 m from the car, lowest 0.09 m above the floor | PASS |
| 0.11 | `10-views` | Grandstand, low in turn, inside helmet | Three different views; turn camera 0.62 m up; helmet camera at the driver's head | PASS |
| 0.13 | `10-views`, `12-settings` | Quality changes the picture; volume changes a sound | 21 to 48% of pixels change; sound level 0.130 at full, 0.037 at half, silent at 0 | PASS |
| 0.14 | `14-frame-rate` | 30 or better, never under 30 for 3 s | See below | PASS |
| 0.15 | `10-views`, `15-rough-play`, pictures | High loads and draws in six views | All six drawn, looked at one by one; starting with High saved also works | PASS |
| 0.16 | every browser script | No errors or failed requests | None in any run | PASS |

## Low frame rate (AC-0.14)

20 s per view after 5 s warm-up, three rounds, other seats idle, plugged in, no stray input. Middle run:

| View | Average | Slowest 1% | Longest frame | Time under 30 | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Menu | 60.0 | 59.2 | 16.9 ms | 0 s | 35 | 170,069 |
| Garage | 60.0 | 59.1 | 17.0 ms | 0 s | 25 | 51,380 |
| Grandstand | 60.0 | 59.1 | 17.0 ms | 0 s | 35 | 170,069 |
| Turn | 60.0 | 59.3 | 16.9 ms | 0 s | 35 | 170,069 |
| Helmet | 60.0 | 59.3 | 17.0 ms | 0 s | 29 | 161,981 |
| Settings | 60.0 | 59.2 | 16.9 ms | 0 s | 35 | 170,069 |

60 is the screen's limit. A separate run confirmed that every frame is really drawn, at the full 1280x720, in about 8 to
12 ms of graphics chip time. The longest frame in any of the three rounds was 18.6 ms (menu, round 1).

Not judged, for information: High on this laptop ran at 42 (helmet) to 60 frames a second over 2.5 s per view. Low at
1920x1080 ran at 60 in garage, turn and helmet over 3 s.

## Rough play

220 mixed key presses, clicks, controller presses and quality flips (seed 1), focus lost with a key held, a drag let go
outside the window, eight quality flips in a row, a start with High saved. No errors, nothing stuck, script memory steady
at 52 to 54 MB. There is no driving this stage, so there are no bots and no laps.

## Seen, not blocking my ACs (passed to the Reviewer, who judges the look)

1. Garage, rear close-up: the upper rear bumper bar and a cage bar end in open air against the tail tank.
2. Garage on Low, zoomed fully in from the front and low: rods beside the hood end in mid-air.
3. Grandstand view: the flag stand legs show no shadow or footing.

## Can't judge here

- A real controller. Mine was simulated.
- Whether the sound is pleasant and loud enough. I measured the signal, not the speakers.
- With a controller only, Chrome keeps the sound off until a key or click. Measured on this build; a known limit.
- High speed on the owner's other PC.
- AC-0.6, 0.9, 0.10, 0.12, 0.17 to 0.19 and 0.21 to 0.24 are the Reviewer's. AC-0.20 comes after the push.

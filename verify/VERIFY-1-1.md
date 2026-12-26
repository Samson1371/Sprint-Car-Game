# VERIFY stage 1, attempt 1: PASS

Every AC of mine passes. AC-1.45 (web link) comes after the push.

Commit checked: `08f40bd12af48023f59b3d94927126d0e2db24f6`, from a new clone outside the repository. Dec 26, 2026.
By the Verifier, from my own runs only. Nothing is carried over from earlier commits.

Machine: this laptop, Intel UHD Graphics 620 (Direct3D 11 through Chrome), visible window, 1280x720.
Scripts are in `verify/checks/`; full output and pictures are in `verify/evidence-1-1/`.

Clean build: install, type check, 209 of 209 tests and build all pass; the clone stays clean.

## Stage 1 ACs

| AC | Command | Got | Result |
|---|---|---|---|
| 1.1 Drive | `35-drive` | 8 m behind the line, facing the right way, engine at 1700 rpm, rolling 0.22 s after the first press. Second drive the same | PASS |
| 1.2 Physics | `30-physics`, `35`, `36` | Same inputs, same result, also at 13 and 57 frames a second (paths 3 mm apart). 642 kg at rest, at most 260 kW used, no gears | PASS |
| 1.3 Entry | `30` | Lifting steps the back out more in 6 of 6 cases, e.g. 20.6 degrees against 12.2 | PASS |
| 1.4 Throttle steers | `30` | 8 of 8 slides: more gas 12.9 to 13.3 degrees, same gas about 10, less gas 8.9. Also 8 of 8 against the starting angle | PASS |
| 1.5 Steer right | `32-bots --only=test` | Front wheels 7.1 to 10.7 degrees right of the centerline in the middle of the turns | PASS |
| 1.6 Slow and fast | `30` | 1.97 times the grip at 40 m/s against 12 m/s (2.33 g, 1.18 g). Expected 1.3 or more | PASS |
| 1.7 Low-speed spin | `30` | Spins every time, in 1.4 to 1.8 s | PASS |
| 1.8 Forgiving | `32 --only=beginner` | 10 of 10 finish, 31.4 to 36.1 s, no spins, no R | PASS |
| 1.9 Steering help | `30`, `38-screens` | Changes the driving at once; kept after a reload with each device | PASS |
| 1.10 Surface, walls | `31-ground-wall` | Ground: worst 2.6 cm off, 99% within 1.1 cm (limit 3). Wall: within 5 cm (limit 10). Solid things are solid | PASS |
| 1.11 Three grips | `30` | Tacky 1.58, middle 1.07, loose 0.94 | PASS |
| 1.12 Wall | `31`, `32` | All 22 hits under 45 degrees drive off in 0.9 to 2 s, without R | PASS, see rulings |
| 1.13 R | `31 --only=reset`, `35` | 62 of 62 tries, and from wall, infield and a spin in Chrome: 17 ms | PASS |
| 1.14 Controls | `35 --only=controls` | Arrows, WASD, Space, stick, triggers, C; taking turns works | PASS |
| 1.15 Pause | `35` | Esc, Start and lost focus: nothing moves, the clock stops, it carries on from the same spot | PASS |
| 1.16 Laps | `35`, `32 --only=laps` | Lap time within 0.01 s of my own clock. Cut, reversed and wrong-way laps never count | PASS |
| 1.17 Tuning panel | `36-panel-testlap` | 9 sliders, work while driving; driving keys leave them alone; reset and copy work | PASS |
| 1.18 Test lap | `36` | Same path and same lap times twice, with other settings and frame rate. Report and copy agree; settings come back | PASS |
| 1.19 Test driver | `32 --only=test` | 20 laps, 13.8 s, slide 17.6 to 21.2 degrees, no spin, no wall | PASS |
| 1.20 Bots | `32 --only=bots` | 200 of 200, see below | PASS, see rulings |
| 1.21 Test hook | `35` | Everything in the contract, read-only | PASS |
| 1.30 Track sound | `33-sound-files`, `34-running-mix` | No high tone, nothing that stands out and comes round again within a minute; hum down as asked | PASS |
| 1.31 Same car | `37-car-camera` | Garage car, and its paint, in all three schemes | PASS |
| 1.32 Moving parts | `37` | Wheels, steering, suspension and body within 0.03 degrees and 1 mm of the simulation | PASS |
| 1.33 Chase camera | `37` | 1.8 m up, 5.4 m back; 0.6 degrees from where the car goes in a slide; never outside the wall or underground | PASS |
| 1.34 Helmet camera | `37` | Stays at the driver's head, looks forward, the track can be seen | PASS |
| 1.35 Dirt | `37 --only=dirt` | None standing, a few clods at small slip, clouds and clods in a big slide | PASS |
| 1.36 Engine sound | `34` | Pitch follows the engine; 6.7 dB louder and harsher on the gas; pops on a lift, none on steady gas; no whine; silent when paused | PASS |
| 1.37 Other sounds | `34`, `31 --only=rub` | Tires at least 10.3 dB and wall 16.0 dB under the engine; silent when paused; no silent wall contact | PASS |
| 1.39 Screens | `38` | Drive, pause, Settings, steering help 0 to 100%, quit: all with mouse, keyboard and controller | PASS |
| 1.40 Low speed | `39-drive-frame-rate` | F8 chase drive 60 fps, helmet drive 59.8, never under 30. Expected 30 or better | PASS |
| 1.41 High | `37`, `39 --high` | Loads during a drive and draws correctly. F8 on High: 37.9 fps, reported, not judged | PASS |
| 1.42 Console | every browser script | No errors, page errors or failed requests in any normal run | PASS |

AC-1.38, 1.43 and 1.44 are the Reviewer's. AC-1.45 comes after the push.

## Frame rate, alone on the machine (AC-1.40, 1.41)

Plugged in, every other seat stopped, window in front, no stray input. Card: ANGLE (Intel, Intel(R) UHD Graphics 620, Direct3D11).

| Run at 1280x720 | Average | Slowest 1% | Longest frame | Time under 30 | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Low, F8 chase, warm-up, not counted | 60 | 59.2 | 17.0 ms | 0 s | 57 | 295,298 |
| Low, F8 chase, three runs | 60 / 60 / 60 | 59.2 / 59.2 / 59.1 | 17.2 ms | 0 s | 57 | 295,298 |
| Low, helmet, 30 s | 59.8 | 44.8 | 33.4 ms | 0 s | - | - |
| High, F8 chase, one run, not judged | 37.9 | 19.7 | 133 ms | 0.5 s | 72 | 821,068 |

60 is the screen's limit. The game's own report agrees with my average within 5% on every run.

## Hard hits

| | Hits | Speed | Highest | Most tipped | Longest with all wheels off |
|---|---|---|---|---|---|
| Nose first into marker tires | 56 | 9 to 21 m/s | 0.20 m | 22.6 degrees | 0.12 s |
| Flat out into the wall | 128 | up to 43 m/s | 0.42 m | 26.7 degrees | 0.33 s |

## Bots

200 runs of 60 s, 120 wild and 80 into the wall: no failures. Highest 0.51 m (wild:41), most tipped about 23 degrees (wall:31),
fastest 43.7 m/s (wall:74), hardest hit 32.0 m/s (wild:49). R was needed 135 times: 110 at the wall, 25 on the infield.

Rulings these passes rest on (Lead, task #10, comment 7e620bf8):
- 17 of the 110 wall stops followed a hit under 45 degrees by travel, but 45 or more by the nose. The Lead's ruling counts the
  larger, so they are passes. List: `evidence-1-1/wall-nose-turned-in.txt`.
- 21 of the 25 infield stops were on the corner of a solid thing. My script first failed one of them (wild:109) as stuck: the
  corner of a marker tire was 40 degrees off one face and 50 off the other. No gas or steering I tried frees the car; R does.
  I now count a corner hit as nose-in. The Lead confirmed the rule.

## Earlier ACs (stage 0)

`02` to `04`, `10` to `13` and `15` to `18`: 0 FAIL in the final runs.
`14` (AC-0.14), one 20 s run a view on Low: all six views average 60, slowest 1% 57.4 to 59.3, never under 30.

## My own script faults, fixed and run again

**No old FAIL row is open.** The FAIL rows in `11-input.json`, `34-running-mix*.json` and `35-drive.json` are my script's faults and
are replaced by `11-input-controller.json`, `34-lifts-judged-again.txt` and `35-drive-controls.json`.

- `11`, `15`: could not leave a drive, now that Drive on the menu is live. The first runs showed 21 and 1 FAIL. The 7 rows left in `11` came from pressing B
  where the game, by the spec, uses Start.
- `34`: the car stood still where I meant it to lift. Then the lift limit was 0.70 gas, and steering help holds it at 0.69.
  The same recording was judged again with 0.60.
- `35`: the trigger test ran with steering help on, which eases the gas. With help off a full pull gives 1.00.
- `37`: the first slide picture was taken after the slide had ended.

## Seen, not blocking

- With default steering help an ordinary slide throws only a few clods. The big clouds came with help at 0.
- Pops are clear when lifting on a straight (1.7 to 4.2 a second in six lifts). In four short lifts along the wall there were
  0 to 0.8.

## Can't judge here

- Whether it's fun, and whether the sounds are pleasant. I measured signals, not speakers.
- A real controller. Mine was simulated.
- High speed on the owner's gaming PC.

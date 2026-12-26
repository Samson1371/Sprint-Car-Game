# Early review: the physics, the new wall and the Artist's fixes

To: the Lead. Task #8. This is an early review, not a CHECK and not a pass.
Commit: 0c0a0a736248888a68d3a266908bb859bc836fc7, read from git, not from the shared folder.
How: read the code, tests, config and log, looked at the five attached pictures, and ran three small calculations of my own. No browser,
build or test run, so nothing here says how the car feels or that the tests pass. Steering, steering help and the F8 wait were left out,
as ordered.

## Blocking

**None found in the game code, the wall or the Artist's fixes.**

**Will block the CHECK if it isn't committed by then (Developer).** At 0c0a0a7 no test covers the numbers in AC-1.2 (weight, power, one axle speed, stagger,
wing grip), the test driver's 20 laps and slide angle (AC-1.19) or the 200 bot runs (AC-1.20). My mandate blocks "an AC with no real
test where one is possible". Files with fitting names are in the shared folder (`tests/car.test.ts`, `tests/drivers.test.ts`,
`tests/roughPlay.test.ts`, `tests/bots/`), but git has never had them. I did not review them.

## 1. Physics against AC-1.2: matches

| AC-1.2 says | In the code |
|---|---|
| 646 kg with driver | 646, and the body shape adds no weight of its own |
| About 900 hp | Peak is 737 Nm at 8,700 rpm = 671 kW = 900 hp |
| No gears | One fixed ratio, 7.9. No clutch |
| Both rear wheels at one axle speed | One number, `rearSpin`, drives both (`car.ts:254-259`) |
| 11 inches of stagger | Radii 0.4245 and 0.38 m: 0.280 m, 11.0 inches around |
| Wing grip grows with speed | With speed squared (`wings.ts:18`). At 40 m/s the wings press with about two thirds of the car's weight |
| 120 steps a second | `STEP` is 1/120, always |
| Same seed and inputs, same result | The core has no clock and no chance except the seeded one, and `tests/boundaries.test.ts` guards that |
| A slow frame doesn't change it | Tested with even, slow and uneven frames (`tests/drive.test.ts:27`) |

- Help at 0% does nothing: pedal and steering go straight to the car (`gasHelp.ts:15`, `steering.ts:31-38`).
- The car is pushed upright past about 9 degrees of lean. That is assumption 3 in PLAN.md, and it is off in normal driving.
- No divide by zero found, including at a standstill, going backward, and with every F2 slider at either end.
- The two automatic drivers read the same `RaceFrame` as the view and use only the player's controls.

## 2. The wall (AC-1.12, 1.13): no way through and no way to get stuck found

- **Through or over:** the wall only curves around the car, so checking the outline's own corners is exact. The face goes on upward and downward
  without end. The car's speed into the wall is taken out before each step, with the step's own forces counted.
- **Stuck:** no joints or edges left to catch on. A slow car gets less friction, so it can work free. It is moved out of the wall at 0.5 m/s at most,
  so it can't be thrown.
- **Bad numbers:** if one appears, or the car's middle passes the wall, the car is put back and `recoveries` counts it.
- **R:** works from a nose-in stop, the infield, a spin and at speed, by test. It puts the car where it left the clay, so it never gains ground.
- **A hit that isn't reported:** one case, N1.

## 3. Lap rules (AC-1.16): OK

I wrote the lap rules out again and drove a made-up car for 400 runs of 3 minutes: laps, reversing, cutting across the infield, R. A
separate judge used only the car's place. Of 3,457 counted laps, none was a cut, reversed or wrong-way lap. The judge first objected to
two; I traced both, and the trip over the grass belonged to the lap before.

## 4. The Artist's fixes

| Item | Commit | Now |
|---|---|---|
| N1 dirt vanishing in slow spins | 5543819 | **Settled.** At 3 m/s, full slide on loose: clods last 0.67 s, not 0.24, and dust 1.7 s, not 0.6. More slide still makes more dirt at every speed I tried. What is left is N2 |
| N2 helmet view on Low | 0c0a0a7 | **Settled.** Gauge rims and wheel are round, the gauges read, the wing lettering is sharper, the hands are hands. See N3 |
| N4 unused lap math | 79b0b8d | **Settled.** Removed, and nothing used it |
| N5 `track.glb` row | 79b0b8d | **Settled.** Names the seven pickups, drums and marker tires |
| Pops on a lift (AC-1.36) | 5d424e8 | **Settled in the code.** 4 to 7 bangs after full gas, uneven gaps, never the same recording twice in a row, silent after a short breath off the gas. I have not heard it |
| `ViewStats.quality` | 540b8c1 | **Settled for the view.** It is set after each frame is drawn, so it names what was on screen. My #7 R1 closes when F8 uses it |

**Rights (AC-1.43): OK.** The five replaced car files have correct rows: what changed, the script, our own work, the date, in the same
commit. All 44 files in `public/` have a row, matched by script.

**Pictures:** all five hold up. The garage car shows no damage from the new files on Low or High. Dust in the slow spin is thick
and soft, and the car sits in it. In the 60 mph slide the clods read well and the dust is light.

## Notes

- **N1 (Developer). `src/core/car/touch.ts:46`.** A light touch hides a harder one for 0.2 s, and the harder one is never reported later. Example from
  my sketch of a nose touch followed by the tail: 1.25 m/s, then 3.8 m/s less than 0.1 s later. The player hears a tap for the bigger hit.
  It is rare, and the scrape sound still plays. A hit clearly harder than the last one should count at once.
- **N2 (Artist). `src/view/race/dirt.ts:30`.** At about 8 m/s (18 mph), with every tire at full slide on the loose, clods last 0.52 s and just under half go
  before they land, still in front of the camera. It takes the hardest spin there is. Look at it moving before changing anything.
- **N3 (Artist).** On the red car, the pale ribs on the dark glove look a little like finger bones. The colors stay, as you ruled. Wider ribs
  with less dark between them would cure it.
- **N4 (Developer).** `car.ts` is 373 lines, and our guide says to split past about 300. The tires' and wheels' part would come out cleanly. `car.ts` and
  `wallContact.ts` also make small objects 120 times a second. That only matters if the Verifier sees stutter.

## For the owner

- **O1.** After a long trip over the grass, that lap doesn't count, even if R puts the car back where it left. It fits AC-1.16.

## Still to check at the CHECK

The game moving on Low and High, the sound by ear, the steering help, the F8 wait, and the tests named at the top.

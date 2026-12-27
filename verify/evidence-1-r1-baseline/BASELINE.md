# Round 1 baseline, by the Verifier

Dec 27, 2026. Old build 257ab01 in a clean clone of my own, `npm ci`, Node only, no browser. Keys only, help 80%, unless a row says otherwise.
Scripts: `verify/checks/42-keys.mjs`, `43-round1-car.mjs`, with 02, 04, 30 and 32. Full numbers: the JSON files next to this one.
A FAIL here is what we want: the check sees the owner's fault.

## 257ab01

| AC | Limit | 257ab01 | Result |
|---|---|---|---|
| 1.7, help 80% | no spin in the 1.5 s, or in the 1 s after with left let go and gas held | Spins from 3, 6 and 9 m/s at all 3 places, after 1.56 to 1.98 s. From 11 and 14 only on the back straight, after 2.3 to 2.35 s | FAIL |
| 1.7, largest slide in the 1.5 s | reported | 3 m/s 71, 6 m/s 81, 9 m/s 72, 11 m/s 31, 14 m/s 29 degrees | - |
| 1.7, help 0 | from 3, 5 and 6 m/s, 15 of 18 runs or more left (ruled after this run) | 18 left, all 18 spin. See the next table | PASS |
| 1.46 Hub | +0.65, 1.90 m wide | 0.73 in the simulation and both models, 1.98 m, old numbers in the files. The wheel loads give 0.731 | FAIL |
| 1.47 Cover | back of the wheel closed | Open from 7 cm out | FAIL |
| 1.48 Nose wing | 30 +-2 degrees, clear of the tires | 13.0 degrees, touches both front tires at 0.75 rad standing still. From the helmet it hides clay up to 5.6 m away | FAIL |
| 1.50 R | all 0 one step later | Steering 0.07 of full, gas 0.93, brake 0.92. Steering then climbs to 0.54 to 0.62 in the next half second | FAIL |
| 1.51 Gas held | 0.5 m, 2 degrees, 3 s | From Drive: nose 4.4 to 5.0 degrees right, 0.25 to 0.57 m right. After R with gas held before it: up to 11.2 degrees, 3.7 m right | FAIL |
| 1.51 Gas tapped | the same | From Drive: 19.1 to 19.9 degrees, 2.4 to 2.5 m left. **After 5 s: 11.6, 11.6 and 11.9 m left** | FAIL |
| 1.51 Stop near the turn, x -38 | 1 m, 3 degrees | Held: 6.5 degrees, 0.5 m. Tapped: 20.1 degrees, 2.5 m | FAIL |
| 1.51 No trim | wheels straight at rest | 0 degrees | PASS |
| 1.52 Tap, 0.1 s | toward the key, up to 0.15 m in 1 s | Always toward the key, 0.27 to 0.88 m, left and right | FAIL |
| 1.52 Press, 0.3 s | 5 degrees, or 3 more than without it if it slides over 2 degrees by itself; 12 of 16 of the first kind | 7.4 to 17 degrees. First kind: 9.4 and 12.1. Only 2 of 16 are the first kind, because this car slides by itself | FAIL |
| 1.52 Build-up | 0.4 s or more to full steering | 0.29 to 0.30 s at 0, 5, 8, 12, 18 and 27 m/s | FAIL |
| 1.53 Catch | no slower than this | **1.208 s on average, 32 of 32 caught. This is the limit** | - |
| 1.54 Whole-turn slide | 10 of 10 turns, no spin (ruled after this run) | **All four of my drivers: 10 of 10**, both ends, no spin, no wall. Average slide in the middle third 13 to 20.6 degrees | PASS |
| 1.55 Rear peakAcross | 0.28 to 0.30 | 0.36 (front 0.24) | FAIL |
| 1.57 a) Letting go of left | 3/4 of this | **23.5 degrees at 8 m/s, 18.4 at 14, 18.8 at 16.** So the new build needs 17.6, 13.8 and 14.1 | - |
| 1.57 b) Tap in a turn | toward the key | Always, 0.27 to 1.87 m, 48 of 48 | PASS |
| 1.8 Beginner without the low-speed exception | a lap without R | 10 of 10 seeds, 31.5 to 34.6 s, no R, no spin | PASS |
| Earlier ACs | | 30: 26 rows, 0 FAIL. 04: 36 rows, 0 FAIL on both models. 02: only the new hub, width and wing numbers fail | |

AC-1.52, not judged, stick let go only 0.2 s before: tap 0.43 to 0.85 m, press 8.8 to 15.5 degrees.

## Help 0: highest speed up to 8 m/s from which full gas spins it before it touches anything (257ab01)

Nine speeds at each place: 3, 5, 6, 6.5, 7, 7.25, 7.5, 7.75 and 8 m/s. The steering is what was holding the turn.

| Place, metres from the inside edge | Highest | Speeds that spin |
|---|---|---|
| Turn 1, 4.5 | 8.0 | 5 of 9 |
| Turn 1, 6 | 8.0 | 9 of 9 |
| Turn 1, 11 | 6.0 | 3 of 9 |
| Turn 2, 4.5 | 8.0 | 5 of 9 |
| Turn 2, 6 | 8.0 | 9 of 9 |
| Turn 2, 8.5 | 7.0 | 5 of 9 |

From 3, 5 and 6 m/s it spins in all 18 runs, and no run is left out. Highest anywhere: 8.0 m/s.

Measured again at 10:43 after a fix in my setup. Before it, my driver reached the spot in turn 1, 4.5 m out, before it had settled, and came in
up to 0.2 m/s off. That caused the one miss I reported at 5.85 m/s. Now every run comes in within 0.05 m/s.

## The owner's faults

All of them show up: right on the gas, 11.6 m left when tapping, spins from 3 and 6 m/s, old keys after R. One difference: the 0.95 steering
after R is the key's own value. The front wheels lag behind it, so the car itself shows 0.07 after one step and 0.54 to 0.62 a moment later.

## Can the checks fail?

- Every row marked FAIL above failed on 257ab01.
- 1.53 fails with `--tuning=steeringSpeed:0.5`: 3.04 s, 10 not caught. 1.54 fails with `rearGrip:1.3` and with `rearGrip:0.7`.
- 1.7 at help 0 fails with `rearGrip:1.3` (8 runs left, none spins) and `rearGrip:1.6` (18 left, none spins). Those cars only drift wide.
- 1.57 fails on the Developer's early commit ba409dc, below.

## ba409dc, only to prove the checks. Not a CHECK, and not the Developer's READY build

| AC | ba409dc |
|---|---|
| 1.7, help 80% | Back straight only: spins from 11 and 14 m/s at 2.28 and 2.32 s, after left is let go. 9 m/s reaches 85 degrees. No spin in the turns |
| 1.50 | PASS |
| 1.51 | Tapped PASS, 0.1 m after 5 s. Held FAIL: up to 0.64 m and 2.4 degrees from a stop, 0.58 m after R |
| 1.52 | FAIL: tap up to 0.18 m, and two taps right, off the gas, end 0.03 to 0.04 m to the left. Press up to 11.3 degrees. Full steering in 0.26 to 0.28 s up to 12 m/s, 0.33 at 18, 0.43 at 27 |
| 1.54 | FAIL by the new ruling: the best driver holds 9 of 10 turns, no spin. The others 7, 4 and 1 |
| 1.56, 1.47 | `44-pictures`: High draws, no errors. From behind, the left rear corner and the mud cover: the pictures are here |
| 1.57 | FAIL: letting go changes the course 4.2, 4.4 and 5.5 degrees. In the 10 clean drives of 12, 12 of 40 taps go the wrong way, by up to 1.27 m |

I did not run 1.46 to 1.48, 1.53 or 1.55 on it.

## What I can't fully check by running

- 1.51 "front wheels only, no force of its own": only the code shows it. I show that the wheels stand straight at rest.
- 1.47 "aluminum", and how the nose wing's mounts look: the Reviewer.
- 1.55 "none loosened": 42 prints every changed line of the tests, and it has to be read.

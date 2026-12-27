# VERIFY stage 1, attempt 4 (round 1 of the owner's notes): PASS

Every AC I check passes. The beginner on the keys gets around again on 10 seeds of 10. Two points for the owner: short taps to the right just out of a
corner are uneven, and the held slide is still thinner than on 257ab01.

Commit checked: `64f652d78f823be643dd05fb03dfb365cf2d19a8`, from a new clone outside the repository. Dec 27, 2026.
By the Verifier, from my own runs only. Machine: this laptop, Intel UHD Graphics 620, visible Chrome window, 1280x720.
Scripts are in `verify/checks/`, output and pictures in `verify/evidence-1-4/`.

Clean build: install, type check, 287 of 287 tests and build all pass; the clone stays clean.

## AC-1.8, the beginner on the keys

**Expected:** a full lap within 60 s on 10 seeds of 10 in Node. **Got:** 10 of 10, 32.7 to 40.7 s, no spin, no R. PASS (`32-bots-beginner.json`).

| | 257ab01 | 6cbd945 | 64f652d |
|---|---|---|---|
| Seeds 1 to 10, judged | 10 | 5 | 10 |
| 40 seeds, laps finished | 39 | 28 | 37 (misses 18, 29, 32) |
| Swings across the track a minute (4 m or more, then back) | 9.6 | 14.2 | 10.4 |
| Spins, R used, over 40 seeds | 0, 0 | 1, 14 | 0, 3 |
| In Chrome on real keys, seeds 1 to 10, reported | 9 (misses 5) | not run on 10 | 8 (misses 4 and 6) |

The Chrome runs took the two builds in turns, with nothing else running. Every miss left the track, touched the wall and needed R once. 8 against 9 is
too few runs to call a difference. It does mean a real beginner can still lose the car now and then, on both builds.

## What a player feels just out of a corner, next to 257ab01

Reported, not judged (assumption 21). Node: 120 spots per build, two corners, 4 to 35 m past them, 10 to 19 m/s, hands off for 0.2 to 0.7 s before the
tap. Metres toward the key after 1 s, against the same drive without the tap: least, middle, most (`out-of-a-corner.txt`).

| | 257ab01 | 6cbd945 | 64f652d |
|---|---|---|---|
| Hands off for 1 s, degrees the car goes on turning left | 6.8, 8.3, 12.2 | -2.2, 0.1, 12.1 | -1.9, 2.1, 12.1 |
| Tap left, 0.1 s | 0.23, 0.38, 0.47 | 0.05, 0.11, 0.39 | 0.13, 0.46, 1.23 |
| Tap right, 0.1 s | 0.24, 0.36, 0.51 | -0.08, 0.15, 0.55 | **-0.42**, 0.26, 0.74 |
| Right taps of 0.1 s that end left of no tap | 0 of 120 | 4 of 120 | 8 of 120 |
| Press right, 0.2 s | 0.68, 1.21, 1.95 | 0.09, 0.59, 1.23 | 0.32, 0.87, 1.74 |

**Let go.** On 257ab01 the car always kept curving left, all the way down the straight, and you had to steer right to go straight. Now it still curves
left for the first 10 m or so, about as much as before, and after about 20 m it usually runs straight by itself. That is better.

**Tap left.** It answers more than the same tap to the right, and sometimes a lot: up to 1.2 m from a tenth of a second.

**Tap right.** It is weaker and less even. Usually the car moves a little to the right. Now and then a quick tap feels like nothing happened, or the car
keeps drifting left, because the tap starts the one-second wait again. A press of 0.2 s always works. On 257ab01 both sides answered evenly.

**The worst case is larger than assumption 21 says:** a right tap ended 0.42 m left of the same drive without it, not 0.26 m. The worst are 20 to 35 m past the
corner. In Chrome on real keys, at 13 and 16 m/s, right taps all moved the car right, by about 0.2 m (257ab01: 0.5 to 0.7), and left taps left
(`45-keyboard-corner.json`, `45-keyboard-corner-257ab01.json`).

## The held slide

| | 257ab01 | 6cbd945 | 64f652d |
|---|---|---|---|
| Keys-only drivers that hold 12 degrees or more in 10 of 10 turns | 4 of 4 | 1 of 4 | 2 of 4: low 10, fast 10, middle 3, small 1 |
| What 30% more gas adds to a steady slide | 1.8 to 4.0 degrees | 1.0 to 2.7 | 1.0 to 2.7 |

Better than attempt 3 and still thinner than 257ab01. On real keys in Chrome neither driver spun or touched the wall in 40 s. One averaged
11.5 to 15.5 degrees through the middle of its turns, the other 12.5 to 18.7.

## Round 1 ACs

| AC | Command | Got | Result |
|---|---|---|---|
| 1.7 Help 80% | `42 --only=spin`, `45 --only=start` | No spin from 3, 6, 9, 11 or 14 m/s. Largest slide by speed 33, 38, 47, 51, 60 degrees. On real keys, also from two stops: 30 to 77 | PASS |
| 1.7 Help 0 | `42 --only=spin0` | 15 of 18 runs left, all 15 spin. The three left out touch the wall at 67 to 86 degrees of slide, so they fit assumption 14 | PASS |
| 1.46 Left rear tire | `02`, `43` | +0.65 and -0.855. 6.8 cm clear at rest, 4.5 cm through the travel used | PASS |
| 1.47 Mud cover | `43`, `44` | Closed, round, part of `wheel_rl` | PASS |
| 1.48 Nose wing | `43`, `44` | 7 mm clear of the tires at full steering with a wheel up 0.13 m. Hides clay to 6.9 m, its side boards to 8.9 m (limits 6.9 and 8.9) | PASS |
| 1.50 R clears the keys | `42 --only=reset`, `45 --only=reset` | Steering, gas and brake 0. A key still held counts from zero | PASS |
| 1.51 Straight on the gas | `42 --only=straight`, `45 --only=straight` | Held: up to 0.41 m and 1.7 degrees from straight stops, 0.48 m and 1.8 after R (limits 0.5 and 2). On real keys 0.26 m, 1.6 degrees; tapped 0.04 m | PASS |
| 1.51 Crooked stop | `42 --only=straight` | 0.77 m, 2.3 degrees (limits 1 m, 3 degrees) | PASS |
| 1.52 Key steering | `42 --only=taps`, `build` | At 27 m/s: tap 0.08 to 0.12 m, always toward the key. Press at most 4.7 degrees on a straight car; adds 2.8 at most to one already sliding (limit 3). Full steering in 0.41 to 0.54 s | PASS |
| 1.53 Catching a slide | `42 --only=catch` | 1.190 s on average (limit 1.208), all 32 caught | PASS |
| 1.54 Hold a slide | `42 --only=hold`, `45 --only=slide` | Two drivers 10 of 10 | PASS |
| 1.55 Rear grip | `42 --only=grip`, `01` | 0.30. The tests changed since attempt 3 are all new ones, none was loosened | PASS |
| 1.56 Pictures | `44` | `owner-*.jpg` | Lead |
| 1.57 Letting go | `42 --only=letgo`, `turntaps` | 22.6, 18.1 and 18.2 degrees (limits 17.6, 13.8, 14.1). Taps in a turn go toward the key | PASS |

The Developer's 3 stops of 94 over the limits of AC-1.51 are not in my set. My own stops all pass, none left out. Two from other lanes are only
reported: one 0.57 m to the side, one that stood 12 degrees crooked and 0.8 m.

## Bots

200 runs of 60 s, 120 wild and 80 into the wall. 199 are fine. The other is the one run assumption 19 allows:

- **wall 22:** ends nose in at the wall after a hit at 41.6 degrees, and drives away 2.4 s after R (`wall-22.txt`). My script still shows FAIL for it.
- **Excused by an old hit:** none. **Used the extra 6 s:** none.
- R was needed 151 times: 121 at the wall, 30 on the infield. It was 144 in attempt 3.
- 11 of those stops went to the wall at less than 45 degrees with the nose at 45 or more. That is the ruling of attempt 2.
- Highest 0.51 m (wild 21), fastest 43.9 m/s (wall 20), hardest hit 38.6 m/s (wild 115).

## Earlier ACs

| Scripts | ACs | Result |
|---|---|---|
| `01` to `04`, `10` to `13`, `15` to `18` | stage 0 | 0 FAIL |
| `30` | 1.1 to 1.6, 1.9, 1.11 | PASS. 1.4 in 12 of 12 slides, 1.6 at 1.89 times |
| `31`, `32` | 1.5, 1.10, 1.12, 1.13, 1.16, 1.19 | PASS. Test driver 20 laps, 13.6 s, slide 15.8 to 20.7 degrees |
| `33`, `34` | 1.30, 1.36, 1.37 | PASS |
| `35`, `36` | 1.1, 1.13 to 1.18, 1.21 | PASS |
| `37`, `38`, `40` | 1.31 to 1.35, 1.39, 1.41 | PASS |
| every browser script | 1.42 | No errors in any normal run |

A controller press that falls inside the wait after a change of quality still gets lost, as before (`41-pad-freeze.txt`).

## Frame rate

Measured last, alone on the machine. Card: ANGLE (Intel, Intel(R) UHD Graphics 620, Direct3D11).

| Low, F8 lap in the chase camera | Average | Slowest 1%, mine | Slowest 1%, the game's report | Longest frame | Under 30 |
|---|---|---|---|---|---|
| Warm-up, not counted | 59.9 | 49.5 | 41.3 | 33.5 ms | 0 s |
| Run 1 | 60 | 59.4 | 59.4 | 16.9 ms | 0 s |
| Run 2 | 60 | 59.4 | 59.4 | 17.0 ms | 0 s |
| Run 3 | 60 | 59.3 | 59.3 | 17.0 ms | 0 s |
| Helmet camera, 30 s | 58.9 | 29.9 | - | 33.5 ms | 0 s |

AC-1.40 PASS (limit: 30 on average, never under 30 for 3 s). 57 draw calls and 327,146 triangles in the chase camera.

**The gap I saw in attempt 3 is explained.** On the first run after loading, two slow frames of 66 and 33 ms come 0.2 s after F8. The game counts them; my
count leaves out the first moments. In the three judged runs both counts are the same. So the owner should run F8 twice and send the second report.

**Compared with f2f026f,** which had 30,800 fewer triangles: the chase camera is the same. The helmet run went from 60 to 58.9 on average, and its slowest 1%
from 58.8 to 29.9. High went from 38.7 to 34.1. That is one run each, so I can't say how much of it is chance. All of it is within the limits.

**High, one run, reported only (AC-1.41):** it loads and draws. Average 34.1, slowest 1% 18.7, longest frame 116.5 ms, on this laptop. The owner measures High
on the gaming PC.

**AC-0.14, script 14, Low: PASS.** All six views average 60, slowest 1% 56.1 to 59.3, never under 30. In two rounds of the menu and garage somebody moved
the mouse over the test window and clicked into the race, so I don't count those and measured both views again: four clean rounds of the menu, three of
the garage. Two "test was fair" rows still say FAIL for that reason (`14-frame-rate.json`, `14-frame-rate-again.json`).

## The web link, AC-1.45 and AC-0.20: PASS

Checked after the push, Dec 27, 2026, 4:08 PM Central, with `20-web-link`: 25 rows, 0 FAIL.

- The start screen shows 64f652d. All 49 served files are identical to my own clean build of this commit (`20-web-link-files.txt`).
- On a fresh visit, Enter starts a drive and the car goes and steers on the keys. A whole lap counts: 25.96 s on Low, 26.16 s on High.
- No console errors, and no request to any other host.

## Not checked here

- AC-1.38, 1.43, 1.44 and 1.49 are the Reviewer's.
- Whether it is fun, whether it hangs out enough for the owner, and how the sounds are.
- A person's hands. All keys were pressed by a script. A real controller, and High speed on the owner's gaming PC.

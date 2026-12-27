# VERIFY stage 1, attempt 3 (round 1 of the owner's notes): FAIL

AC-1.8 fails: a beginner on the keys can't get around reliably any more. Everything else I ran passes, with one point on the nose
wing for the Lead to rule on.

Commit checked: `6cbd945c4374fa360354ebd8076a92d8bfeccd90`, from a new clone outside the repository. Dec 27, 2026.
By the Verifier, from my own runs only. Machine: this laptop, Intel UHD Graphics 620, visible Chrome window, 1280x720.
Scripts are in `verify/checks/`, output and pictures in `verify/evidence-1-3/`.

Clean build: install, type check, 279 of 279 tests and build all pass; the clone stays clean.

## The failure: AC-1.8, forgiving

**Expected:** a scripted beginner (keys only, 0.25 s late, default settings) finishes a full lap within 60 s on 10 seeds of 10.
**Got:** 5 of 10. Seeds 4, 5, 6, 7 and 8 fail. By the game's lap counter alone it is 6 of 10, because the car left the clay in seed 5.
The beginner is the one that passed 10 of 10 in attempt 2. Evidence: `32-bots-beginner.json`.

| Over 40 seeds, reported | 257ab01 | 6cbd945 |
|---|---|---|
| Laps finished | 39 | 28 |
| Swings across the track a minute (4 m or more, then back) | 9.6 | 14.2 |
| Spins | 0 | 1 |
| R used | 0 | 14 |

- **In Chrome on real key events it is the same.** Of seeds 4, 7 and 2, only 7 finished a lap within 60 s (38.2 s). The other two left the
  track and needed R (`45-keyboard-beginner.json`).
- **What it looks like:** the car swings from one side of the track to the other, a little further each time, until it runs onto the
  infield or into the wall.
- **It isn't one odd driver.** Nine other ways of driving, such as longer or shorter presses, don't get 10 of the first 10 here
  either. Five of the nine do on 257ab01.
- **Where to look:** with the old key steering and no straight hold, 37 of 40 finish. No single change put back does that. This is a pointer,
  not proof. Tables: `beginner-other-styles.md`.

## For the Lead to rule on: AC-1.48, the nose wing in the helmet view

**Assumption 15:** the wing may hide the clay closer than about 6.6 m. **Got:** the wing itself hides it out to 6.6 m straight ahead and 6.9 m
toward its corners. The top edges of
its side boards hide it out to 8.4 to 8.9 m, in two thin strips 15 to 17 degrees left and right of straight ahead. On 257ab01 the boards
hid it out to 5.9 m.

In my pictures the track, the wall and the turn stay open, and the boards are seen edge-on, so I don't count this as blocking the view. The
number in the assumption is passed, though, and my script says FAIL for it (`43-round1-car.json`, `owner-helmet.jpg`).
My advice: accept it and correct the number.

**Corrected after the verdict:** I first wrote 6.2 to 6.4 m for the wing itself. That came from a scratch script that looked only at the model's corner
points and missed the wing's top edge. Two other methods, along the edges and with rays, agree on the numbers above. The 8.9 m was right.
`43-round1-car.mjs` now measures it along the edges; the JSON here is from before that.

## Round 1 ACs

| AC | Command | Got | Result |
|---|---|---|---|
| 1.7 Help 80% | `42 --only=spin`, `45 --only=start` | No spin from 3, 6, 9, 11 or 14 m/s. Largest slide by speed 34, 42, 47, 49, 71 degrees. On real keys, also from two stops: 30 to 70 | PASS |
| 1.7 Help 0 | `42 --only=spin0` | 15 of 18 runs left, all 15 spin. See below | PASS |
| 1.46 Left rear tire | `02`, `43` | +0.65 and -0.855 in the simulation and both models. 6.8 cm clear at rest, 4.7 cm through the travel used. No file still uses the old place | PASS |
| 1.47 Mud cover | `43`, `44` | Closed, round, part of `wheel_rl` | PASS |
| 1.48 Nose wing | `43`, `44` | 5 to 7 mm clear of the tires at full steering with a wheel up 0.13 m. Wing numbers unchanged | PASS, see above |
| 1.50 R clears the keys | `42 --only=reset`, `45 --only=reset` | Steering, gas and brake 0 after every key combination, also in Chrome. A key still held counts from zero | PASS |
| 1.51 Straight on the gas | `42 --only=straight`, `45 --only=straight` | Held: up to 0.41 m and 1.8 degrees from straight stops, 0.47 m after R. On real keys: held 0.26 m, 1.6 degrees; tapped 0.04 m | PASS |
| 1.51 Crooked stop | `42 --only=straight` | 0.81 m, 2.3 degrees (limits 1 m, 3 degrees) | PASS |
| 1.52 Key steering | `42 --only=taps`, `build` | Tap 0.08 to 0.12 m, always toward the key. Press 3.3 to 4.4 degrees on a straight car; adds 1.9 at most to one already sliding. Full steering in 0.40 to 0.56 s | PASS |
| 1.53 Catching a slide | `42 --only=catch` | 1.190 s on average (limit 1.208), all 32 caught | PASS |
| 1.54 Hold a slide | `42 --only=hold`, `45 --only=slide` | One driver 10 of 10. The other three: 9, 1 and 1 | PASS, thin |
| 1.55 Rear grip | `42 --only=grip`, `01` | 0.30, every test passes. I read the test changes: nothing looser than the Lead's rulings | PASS |
| 1.56 Pictures | `44` | `owner-*.jpg` | Lead |
| 1.57 Letting go | `42 --only=letgo`, `turntaps` | 22.3, 16.3 and 18.3 degrees (limits 17.6, 13.8, 14.1). Taps go toward the key | PASS |

**The three runs left out of AC-1.7 at help 0** all fit assumption 14: each touches the wall with its slide already past 45 degrees.

| Place | Speed | Slide just before the touch |
|---|---|---|
| Turn 1, 4.5 m out | 6.04 m/s | 68 degrees |
| Turn 1, 11 m out | 6.00 m/s | 86 degrees |
| Turn 2, 4.5 m out | 6.03 m/s | 68 degrees |

Highest speed up to 8 m/s from which it spins before touching anything, 257ab01 then now. Turn 1: 8.05 and 8.05, 8.01 and 7.51, 6 and 5.
Turn 2: 8.03 and 8.03, 8.01 and 7.75, 7 and 6.5.

**Not judged, for AC-1.51:** if right and gas are still held when R is pressed and let go just after, the car is already rolling at 1.2 m/s with the nose
1.3 degrees off when the 3 s begin. It then ends up to 0.34 m and 2.6 degrees off (`45-keyboard-straight.json`).

## The held slide, which the Developer calls the weakest part

It holds, but there is less of it than before.

| | Before | 6cbd945 |
|---|---|---|
| Keys-only drivers that hold 12 degrees or more in 10 of 10 turns | 4 of 4 (257ab01) | 1 of 4 |
| What 30% more gas adds to a steady slide | 1.8 to 4.0 degrees (257ab01) | 1.0 to 2.7 degrees |
| Test driver, middle third of the turns | 17.6 to 21.2 degrees (f2f026f) | 15.8 to 20.7 degrees |

On real keys in Chrome, no spin and no wall in 40 s for either driver I tried. One averaged 13.5 to 21 degrees through the middle of
its turns, the other 9.2 to 12.5.

## Bots

200 runs of 60 s, 120 wild and 80 into the wall. 199 are fine. The other is the one run assumption 19 allows:

- **wild 50:** ends nose in at the wall after a hit at 43.99 degrees, and drives away 2.4 s after R (`wild-50.txt`). My script still shows FAIL.
- **Excused by an old hit:** none. **Used the extra 6 s:** none.
- R was needed 144 times: 117 at the wall, 27 on the infield (19 tires, 5 trucks, 3 barrels). It was 135 in attempt 2.
- 8 of the wall stops came from cars going at less than 45 degrees to the wall with the nose at 45 or more. That is the ruling of attempt 2.
- Highest 0.54 m (wild 87), fastest 43.9 m/s (wall 20), hardest hit 34.9 m/s (wild 73).

## Earlier ACs

| Scripts | ACs | Result |
|---|---|---|
| `01` to `04`, `10` to `13`, `15` to `18` | stage 0 | 0 FAIL |
| `30` | 1.1 to 1.6, 1.9, 1.11 | PASS. 1.4 in 12 of 12 slides, 1.6 at 1.89 times |
| `31`, `32` | 1.5, 1.10, 1.12, 1.13, 1.16, 1.19 | PASS. Ground: 99% within 1.7 cm. Wall within 5 cm. Test driver 20 laps, 13.6 s |
| `33`, `34` | 1.30, 1.36, 1.37 | PASS |
| `35`, `36` | 1.1, 1.13 to 1.18, 1.21 | PASS |
| `37`, `38`, `40` | 1.31 to 1.35, 1.39, 1.41 | PASS |
| every browser script | 1.42 | No errors in any normal run |

A controller press that falls inside the wait after a change of quality still gets lost, as in attempt 2 (`41-pad-freeze.txt`).

## Frame rate: an early look, one F8 run on Low

| | f2f026f | 6cbd945 |
|---|---|---|
| Average | 60 | 60 |
| Slowest 1% | 58.9 to 59.2 | 59.1 |
| Longest frame | 18.8 ms | 17.1 ms |
| Draw calls | 57 | 57 |
| Triangles | 295,298 | 327,146 |

**The game's own report on this same run says 59.7 and a slowest 1% of 37.4.** My count leaves out the first and last moments of the run, so a few slow
frames there would explain it, but I have not proved that. In attempt 2, mine and the game's were 58.4 / 54.1, 59.2 / 59.2, 58.9 / 58.9, 59.1 / 59.1.
The report is what the owner reads, so I will compare the two in the three judged runs.

Card: ANGLE (Intel, Intel(R) UHD Graphics 620, Direct3D11). No other seat was running anything.
The wait after a load (1.7 to 2.2 s), a change to High (1.8 to 1.9 s) and to Low (1.0 s) is the same on both builds, measured in turn.

**Not done, as the Lead ordered:** the three judged runs, the helmet run, High and script 14 come on the next commit. So AC-1.40 and AC-0.14 are not
settled here. AC-1.45 and AC-0.20 come after a push.

## My own scripts: rows that said FAIL and were my mistake

I fixed each one and ran it again on this commit.

- **30, AC-1.4:** it froze the front wheels, which the help now moves, so no slide was steady. It now freezes the driver's stick and uses only
  slides that stay within 2.5 degrees when nothing changes. 257ab01 passes it too.
- **36, AC-1.17, Steering speed on the keys:** it timed each run against its own peak. Measured 0.25 s after the press, the wheels are at 11 degrees with the
  slider at its lowest and 27 at its highest.
- **43, AC-1.46:** it took a sentence in the contract about the move for the old number.
- **45, new:** its first run didn't start a new drive each time. Only the later runs count.
- **40, AC-1.41:** too few frames were drawn while another seat's work ran. On a quiet machine it passes.

## Can't judge here

- Whether it is fun, whether it hangs out enough for the owner, and how the sounds are.
- A person's hands. All keys were pressed by a script.
- A real controller, and High speed on the owner's gaming PC.

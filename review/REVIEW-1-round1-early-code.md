# Early read of the round 1 driving code

Order: task #7. Commit read: 1d6873e, against ba409dc and 257ab01. Not a CHECK.
Not run, as ordered: browser, full suite, bots. All numbers come from a clean clone, steering help 80%.

## Blocking

None.

## Not blocking

**N1 `src/core/car/car.ts:173-174`: a standing car leaves a false "slide lately" behind.**
At a standstill the slide angle is noise. `slide` and `slideGrowth` are faded out below 0.8 m/s before the help uses
them, `slidBefore` is not. After a stop it can read 180 degrees, and it fades over about a second. The swing-back steering
then works on the first turn after a stop.

- Expected, `config/help.ts:22`: "Throwing the car in from straight is left alone." `config/help.ts:12`: a car slower
  than `still` "has no slide to steer against".
- Actual: from a stop, gas held and left held for 3 s, largest slide before any wall contact, in degrees. "Faded" is
  a throwaway copy where `slidBefore` gets the same fading as `slide`.

| Stop | 1d6873e | Faded |
|---|---|---|
| Light brake (0.12), 10 places on both straights | 34 to 61, over 45 in 6 of 10 | 33 to 35 |
| Full brake, the same 10 places | 34 to 54, over 45 in 1 of 10 | 34 to 35 |
| After R, 2 seeds | 34, 35 | 32, 32 |

No run spun before contact, and nothing differed with right held for up to 1.5 s. AC-1.7 starts at 3 m/s and AC-1.51
steers nothing, so no AC covers this. It is the move in the owner's note: "every time I leave a stop and turn".
With the faded copy tests/keys and tests/car still pass, 75 of 75. The bots and the rest of the suite were not run on it.

**N2 `tests/wall.test.ts:195`: the AC-1.46 test does not notice the old hub.** With the left rear hub back at 0.73 it
passes, because it allows 0.1 m and the move was 0.08 m. `verify/checks/43-round1-car.mjs:100` does check 0.65.

**N3 `tests/keys.test.ts`: no test guards the line that turns with a light press.** With a copy where any key drops the
held line, all 25 tests for AC-1.52 and 1.57 pass. `verify/checks/42-keys.mjs --only=taps` fails it: a 0.1 s tap moves
the car from -0.32 to +0.68 m. As committed: 0.077 to 0.124 m, all toward the key. So `lineTurn` and `moveLine` are
needed. The tests use other places and speeds than the check does.

**N4 `src/core/car/car.ts`: 391 lines, the guideline is about 300.** `push()` reads the motion, keeps the slide memory,
runs the help and adds up the forces. The part from `slide` to `motion` is one job and could be its own file.
`StraightHands.step` is long, but it is one job and its comments are right.

## The five questions

1. **Front wheels only: yes.** `swingBack`, `farLimit`, `farGain`, `still`, `helpedReach` and `lineTurn` end in the
   steering angle, limited to the lock. Apart from that the help only takes gas away. Wings and trim are unchanged since 257ab01.
   Nothing in the hold knows the track: it gets position, nose, course, turning and slide of the car. Its one import
   from `track/shape` is `wrapAngle`, plain angle math. No timer or state turns the help off.
2. **P1 and P2 are gone.** `42-keys.mjs`: course change after letting go 22.3, 16.3 and 18.3 degrees from 8, 14 and
   16 m/s (needed 17.6, 13.8, 14.1). Every tap in a turn puts the car to the side of the key.
3. **AC-1.55: met on reading.** Rear `peakAcross` 0.30. No test skipped, deleted or loosened. The only replaced one is the
   help-0 spin at 5.5 and 6 m/s, as ruled. Type check passes; wall 25 of 25, car 17 of 17, keys 58 of 58.
4. **Tests against broken copies.** N2 and N3 are the two that were not caught.

| Broken on purpose | Caught |
|---|---|
| `farGain` 0 | yes, AC-1.7 from 9 m/s |
| `swingBack.gain` 0 | yes, the whip test |
| Hold takes a line in the middle of a turn | yes, 13 failures, AC-1.57 |
| `noseGain` 0 | yes, 18 failures |
| Old key build-up rates | yes, 7 failures |
| Outline back to 1.0 | yes, AC-1.10 |
| Left rear hub back to 0.73 | **no** |
| Any key drops the held line | **no** |

5. **Clean code.** No unused settings, no leftovers of the old slide catch. `src/core/README.md` matches. The comment on
   `swingBack` is the one that doesn't hold, see N1.

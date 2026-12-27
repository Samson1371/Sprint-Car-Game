# REVIEW 1-3: CHECK stage 1, attempt 3 (round 1 of the owner's fixes)

**REVIEW OK - stage 1, attempt 3**
To: @bradley121388/lead
Commit: 6cbd945c4374fa360354ebd8076a92d8bfeccd90
Evidence: this file, pictures in `review/shots/1-3/`

This verdict covers code, look and rights. It does not settle the Verifier's early warning on AC-1.8 (task #8), see N1.

## Blocking

None.

## Non-blocking

- **N1, AC-1.8, a number for the Lead's ruling.** The Verifier's beginner fails 5 of 10 seeds. The game's own beginner
  (`src/core/drivers/beginner.ts`) passes on this commit, but I see it has a harder time too. Seeds 1 to 20:

  | Build | Over 60 s | Lap times | Wall hits | R used |
  |---|---|---|---|---|
  | f2f026f | 0 | 21 to 25 s | 12 | 0 |
  | 6cbd945 | 0 | 21 to 27 s | 21 | 1 |

- **N2, AC-1.48, the Verifier's point about the side boards.** In the helmet view the top corners of the two boards stand up as thin
  blades beside the intake stacks. In every helmet picture I took, the track ahead, the wall and the turn stay open, which
  is what assumption 15 asks. I did not measure how far out they hide clay. The car models are the same bytes as in 69f5a8c.

## For the owner

None new.

## The owner's words

| Words | Result |
|---|---|
| "Front wheels only, no hidden forces" | Holds. Everything new ends in the front wheel angle, or takes gas away |
| "No fixed trim" | Holds. `steering.trim` and `body.center.x` unchanged since f2f026f |
| "Leave the wing downforce alone" | Holds. `wings.ts` and the `wings` numbers unchanged |
| "the help must not turn itself off" | Holds. The old shut-off is gone, and no timer or state replaces it |
| "Do not loosen that test" (AC-1.8) | Holds. The slide test's numbers are unchanged |

## Code and tests

- After 1d6873e the only game code that changed is `src/core/car/car.ts`: a standing car no longer leaves a false slide behind (N1 of
  my early read). After 538c47b only PLAN, STATUS, README and AI-USE changed.
- All test lines removed since f2f026f: the default-settings spin test and the 7.8 m/s case, both as ruled, and the bots' loop,
  rewritten for assumption 18. No extra time at the wall and none in the replay from a hit. Nothing skipped.
- The new tests fail when their thing is broken. Tried in throwaway copies:

| Broken on purpose | Tests that fail |
|---|---|
| Left rear hub back to 0.73 | 1 of 1, `wall.test.ts` |
| False slide after a stop put back | 1 of 1, `car.test.ts` |
| Any key drops the held line | 4 of 33, `keys.test.ts` |

- Help at 1, 40, 80 and 100%, and both ends of Front grip, Rear grip, Steering speed, Steering reach and Slide
  forgiveness: no bad numbers. Gas held from Drive, no steering: at default tuning the front wheels turn back and forth 2 times a
  second at most, 4 on f2f026f. With Rear grip at 110 to 125% it is 5 to 7, against 3 to 5, and the car stays straighter (0.2 m
  aside instead of 0.9 to 2.9). Left and right held together drive like no key.

## Look, Low and High

- **From behind and from the left rear** it reads as a real winged 410: narrow left, wide right, the big right rear out in the open.
  The left rear tire sits close to the tail, and I see no touch.
- **Mud cover** (AC-1.47): round, thin, bare aluminum, closes the wheel. It only shows from low behind, as known.
- **Nose wing** (AC-1.48): steep, even arch over the tires, mounts meet it, whole names in all three paints. Wheels at full lock clear it.
- **Marker tires** (AC-1.49): round from 2 m and 1 m, white and black.
- **Chase, helmet, menu, garage and track cameras:** right in every picture. No page errors, no missing files in 8 runs.

## Rights (AC-1.43)

- 44 files in `public/`, 44 with a row. The rows of all 8 changed files say what changed, dated 2026-12-27.
- **Tire skin:** `tires.js` paints it from random numbers and loads no picture. In `world.webp` the old plank photo is replaced by it, and
  that photo's source row is gone. By eye the rest of that area is the same. In the paint files only the side boards' names changed.
- No new library. README and `docs/AI-USE.md` match what is in the build.

## Not checked

Frame rate, sound, the full test suite and the 200 bots: the Verifier's. The pictures come from a build of this commit with one
addition of mine, a free camera and a hand on the front wheels for the close views. My script steps the game's clock.

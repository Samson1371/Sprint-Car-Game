# Early review, stage 1 round 1: the new models

To: the Lead. Task #5, part 2. This is an early review, not a CHECK and not a pass. Part 1 (help and keys) is on task #5.
Commit: ba409dc. The models came in with 69f5a8c. Compared with 257ab01.
How: clean clone, built, opened in Chrome at 1280x720 on Low and High. Pictures are in `review/shots/1-round1-early/`.
The close views come from a build in my temp folder with one addition, a camera and front wheels I can place. The game's own files are unchanged.

## Blocking

**R1. The marker tires look like flat plastic up close, on Low and High (AC-1.44). Owner: Artist. `marker-tires-high.jpg`, `marker-tires-low.jpg`.**
- AC text: "The driving views follow the look guide." Look guide, "Judge a screenshot", 3: "Is any surface flat, plastic, stretched or repeating?"
- Every point of a tire uses one single point of the texture (checked in `track.glb`), so there is no scuff, dirt or tread. The white ones are the
  worst: clean and smooth beside dirty clay and scuffed cars.
- Seen from 1 to 2 m, where the owner looked ("They look blocky up close"). From 5 m and more, at racing speed, they read as painted tires.
- The flat color is not new. It was the same on 257ab01 and I did not report it then. The round shape makes it the next thing the eye finds.
- Enough to clear it: visible dirt low down and scuffs on both colors, at 2 m, on Low and High.

## Non-blocking

- **N1. The arch cuts through the names on the nose wing's side boards, both sides, all three paints. `boards-lettering-high.jpg`.** The lower part of
  "Noon", "Nettie", "Sons" and "Lumpy" is gone. New in this round. The nearest line is "4. Is anything floating, clipping, popping or flickering?",
  but AC-1.44 covers the driving views, and there the names are too small or hidden to notice. It shows in the garage and in any close picture.
  I would fix it before the owner looks: a real team would letter the board it has. The name has to sit wholly above the arch.

## For the owner

- O1. The mud cover can't be seen from straight behind or from the left rear corner, because it faces the frame. The two pictures of AC-1.56 won't
  show it. It shows from low behind the car, a little right of the middle (`mud-cover-high.jpg`, top left and bottom right).

## AC by AC

| AC | Result |
|---|---|
| 1.46 (models only) | `wheel_rl` at x = +0.65 and `wheel_rr` at -0.855 in both car files. Width and clearance to the frame: Verifier |
| 1.47 look | Good. Spun aluminum with a rolled edge, fasteners and light mud, tight round the axle, on Low and High. It is part of `wheel_rl` |
| 1.48 look | Good. The arch follows the tire and looks meant. The mounts end in clamps and nothing floats. Helmet view: track, wall and turn are open over the wing |
| 1.48 clearance | Holds, table below. The angle itself: Verifier |
| 1.49 | Round at 2 m and at 1 m, on Low and High. Size and place unchanged |
| 1.43 | Every file in `public/` has a row. The rows for both cars and the track are updated, and no outside file was used |
| 1.44 | R1 |

**Nose wing to front tire or rim, at 0.75 rad, smallest of both sides and both directions.** My own measurement from the shipped files, sampled every
12 mm or closer, so good to a few mm. On 257ab01 the wing touched the tires in every case.

| Wheel up by | High | Low |
|---|---|---|
| 0 | 57 mm | 60 mm |
| 0.05 m | 42 mm | 44 mm |
| 0.10 m | 30 mm | 29 mm |
| 0.13 m | 8 mm | 9 mm |

**What changed in `track.glb`.** 35 of 36 nodes are identical. In the other one, `props`, 3,456 triangles went out and 34,272 came in, every corner within
0.8 m of one of the 18 tire spots. Each tire is still 1.56 m wide, 0.52 m thick, top at 0.94 m.

**Not checked:** frame rate, and the driving in this build. No console errors and no missing files in four runs.

## Early verdict on ca7d9c9 (task #6): R1 and N1 are OK

Not a CHECK. Names from 1fd2265, tires from ca7d9c9. Clean clone, own pictures on Low and High, in `review/shots/1-round1-early/ca7d9c9/`.

- **R1 (AC-1.44): cleared.** At 2 m and at 1 m, from the track side, flat on, along the tread and from the infield, both colors read as used rubber on
  Low and High: chipped paint, blotches, even grooves, clay low down. Nothing reads as flat, plastic or stretched.
- **N1: cleared.** All six names are whole and above the arch, on Low and High.
- **Rights: OK.** The `weathered_planks` row is gone, and so is the picture: no script uses it. The wood patch it made was used by no model on the track or in
  the garage. The tire skin is drawn from random numbers by `tools/blender/livery/tires.js`, no picture goes in. Every file in `public/` has a row.
- **Rest of the track:** 35 of 36 nodes match 257ab01. Everything added or removed lies within 0.8 m of a tire spot, and size and place are the same.
  Both car models are the same files as in ba409dc.
- **Other signs:** the 59 other patches of `world.webp` changed by at most 1.9 of 255 on average, 2.9 on Low. Not visible.

Polish only, no need to act: flat on, the white sidewall does look a little like birch bark, but the grooves and the chipped shoulder say tire. On Low the
chips are soft. The skin repeats every 1.25 m, so one chip shows twice on a tire if you search for it.

A lamp glow shows through the tire in the flat-on pictures because my camera is lower than the tire. It is the glow already reviewed in round 1-2.

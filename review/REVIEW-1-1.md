# REVIEW 1-1: CHECK stage 1, attempt 1

**REVIEW CHANGES (REVIEW FIX) - stage 1, attempt 1**
To: @bradley121388/lead
Commit: 08f40bd12af48023f59b3d94927126d0e2db24f6
Evidence: this file, pictures in `review/shots/1-1/`

One blocking finding, for the Artist. Everything else I was asked to check passes.

## Blocking

**R1. Lamp glow shines through the car in the helmet view (Artist).**
`src/view/track/glare.ts:30`, pictures `r1-glow-close-up.jpg`, `low/4-mid-corner-helmet.jpg`,
`low/r1-glow-on-bar.jpg`, `low/r1-glow-top.jpg`, `low/r1-glow-infield-helmet.jpg`,
`high/r1-glow-on-bar.jpg`, `high/r1-glow-on-wing.jpg`.

- **What's wrong:** the glow round each bank of lamps is drawn over everything, whatever is in front of it.
  In the helmet view, lamps behind the wing or the roll cage show as soft white or pink balls stuck on the
  wing's underside, the cage bars and the plate at the top right. They slide across the metal as the car turns.
- **How often:** plain to see in 8 of my 11 helmet pictures on Low and 10 of 16 on High, taken at even steps
  round a full lap.
- **Breaks:** AC-1.44, look guide: "Is anything floating, clipping, popping or flickering?" On High also
  AC-1.41, "High loads and draws correctly while driving".
- **Expected:** when the wing or a bar hides a lamp, its glow is hidden too. A glow that spills a little past the
  edge of a lamp you can still see is fine, and the chase view has that right.

## Non-blocking

- **N1 (Artist).** On the grass, the chase camera can go right up to a parked truck, which then fills a quarter of
  the picture (`low/n1-truck.jpg`). AC-1.33 names only the wall and ground, and `raceCamera.ts` checks only those,
  so from the code it can also pass through a truck. I didn't catch it inside one.
- **N2 (Artist).** On High, close beside the wall, the motion blur shows as separate stripes on the boards and
  steps along the wall top (`high/6-wall.jpg`, right side).
- **N3 (Artist).** On the red car the pale glove ribs still look like finger bones. Carried over; the suit colors
  themselves are ruled fine.
- **N4 (Developer).** In the F2 panel all sliders read 100% at the start, but the knobs of Steering speed, Steering
  reach, Wing grip and Brake power sit in other places than the rest. It is right, since their ranges differ, but
  looks like something was moved.
- **N5 (Developer).** Carried over: High picked, then Low again before High has loaded, then F8, lets High load
  during the timed lap. Rare.

## For the owner

- **O1.** In a slide the wheel is turned so far that the right hand drops out of the picture in the helmet view.
  It is still on the wheel.
- **O2.** Carried over: a lap with a long trip over the grass doesn't count, even after R.

## What I checked in Chrome

Clean clone, `npm ci`, `npm run build`, installed Chrome at 1280x720 on this laptop's Intel UHD 620. The game's
clock was stepped by my script so pictures come at exact places. That says nothing about frame rate, and sound
was not judged. No page errors and no missing files in any run.

| AC | Result | Seen |
|---|---|---|
| 1.17 look | Pass | 9 plain sliders in the game's lettering, readable. Car and track stay in view, and the car drives on the keys with the panel open. Reset and Copy are there |
| 1.18 report | Pass | Build 08f40bd, quality, graphics card, average, slowest 1%, Copy report, Done. The fps in my picture come from my stepped clock: ignore them |
| 1.32 | Pass | Wheels steer against the slide, the body leans in the turns, and the wheel travel numbers change with it |
| 1.33 | Pass | Low and close all the way round. The car points across the picture in a slide. Beside the wall it stays inside, and never under the ground. No snaps in pictures 0.05 s apart |
| 1.34 | Pass, but see R1 | Works for a full lap, at the wall and on the grass. In the cage, wing above, hands on the wheel |
| 1.35 | Pass | None at rest, a little on the straight, more in a slide, a cloud in a spin |
| 1.38 | Pass | Speed, lap, last, best, nothing else. A dash when there is no lap |
| 1.39 look | Pass | Drive, pause (carry on, settings, quit) and Settings with steering help. Esc goes back to pause. Driven by keyboard only: mouse and controller are the Verifier's |
| 1.41 | **Fix, R1** | High loads, and apart from R1 draws right in both cameras all the way round |
| 1.44 | **Fix, R1** | Warm pools of light, dark behind the fence, wet and dusty clay, tall scuffed cars, race program screens. Nothing from the "Never" list |

## What I checked by reading

- **My R1 on the bots (AC-1.20): closed.** R is excused only with the nose within 0.4 m of something and less than
  45 degrees off square. At the wall it also takes a hit of 45 degrees or more, or a replay from the hit that
  drives off (accepted by the Lead).
- **Bump stops 9da77d0 (AC-1.12):** act only past the stop, and only as the spring lets go. They can't pull the car
  down, and normal driving doesn't reach them.
- **Touch height ca1186f (AC-1.12):** the wall and the infield objects stay solid at tire height. No way over or
  under found.
- **Wall sound 2b38728 (AC-1.37):** a clearly harder hit now sounds at once. Read, not heard.
- **Tests:** 20-lap test counts only counted laps now. AC-1.4 against unchanged gas is right, by the Lead's ruling.
- **Rights (AC-1.43): pass.** 44 files in `public/`, each with its row in `docs/ASSETS.md`, and no row without a file.
  Rapier's license text matches the package. No secrets found.

I did not run the tests or the bots: those numbers are the builders' and the Verifier's.

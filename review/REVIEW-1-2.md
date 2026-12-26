# REVIEW 1-2: CHECK stage 1, attempt 2

**REVIEW OK - stage 1, attempt 2**
To: @bradley121388/lead
Commit: f2f026f008e9ed2a0e1f030302a420b80b0d8e6d
Evidence: this file, pictures in `review/shots/1-2/`

## Blocking

None.

**R1 from review 1-1 (AC-1.44, AC-1.41): closed.** No lamp glow shows on the wing, the cage bars or the plate any more.
When the car hides a lamp, its glow fades out with it. A half hidden lamp keeps a small glow on the bulbs still in sight.

| Where I looked in the helmet view | Pictures | Glow through the car |
|---|---|---|
| Low, full lap, same places as review 1-1 | 11 | 0 (was 8) |
| High, full lap, same places as review 1-1 | 16 | 0 (was 10) |
| Low, paint 84Q, full lap | 11 | 0 |
| Low, paint 29H, full lap | 11 | 0 |
| Low, 0.05 s apart, two stretches as wing and bars cross the lamps | 48 | 0, no blinking |
| High, the same | 48 | 0, no blinking |
| After a change to the other quality and back, from Low and from High | 4 | 0 |
| After lost graphics, on Low and on High | 4 | 0 |

## Non-blocking

- **N1 (Artist).** The white patch on the roof panel that the Artist reported. On Low it sweeps over the panel at the top
  edge of the picture for about 0.2 s in both turns (`low/white-patch.jpg`, 0.05 s apart). It is lamp light on the metal,
  with the shadows of the cage bars in it, and it moves across instead of blinking on and off. So it breaks no line of
  the look guide. In the same stretches on High I didn't see it. It is brighter than the dark metal round it, so a
  dimmer patch would look better.
- N1 to N5 of review 1-1 are on the later-stage list.

## For the owner

None new. O1 and O2 of review 1-1 still stand.

## What I checked

- **Only the fix changed.** `git diff --stat 08f40bd f2f026f` shows 5 files in `src/view`; the rest is review, verify and
  STATUS.md. `src/core`, `src/app`, `public/`, tests, `docs/ASSETS.md` and the packages are the same bytes. So the results of
  review 1-1 for AC-1.17, 1.18, 1.20, 1.32 to 1.35, 1.38, 1.39 and 1.43 carry over.
- **The code.** `lampCover.ts` draws the car once as seen from the driver's eye. `glare.ts` reads that picture for each lamp.
  It is drawn before a new quality is shown and again after lost graphics, and it is freed with its track. Paint changes
  only the picture on the car, not its shape. The car goes back to its place after the drawing. Nothing new is created
  per frame. Nothing to report.
- **Other views, on Low and High:** chase, menu, garage and the grandstand, turn one and helmet cameras of the Track
  screen. They look as before. The Track screen's helmet camera doesn't use the fix, as ordered, and shows no glow through
  the car from where the car stands.
- **No page errors and no missing files** in any of the 7 runs.

Clean clone, `npm ci`, `npm run build`, installed Chrome at 1280x720 on this laptop's Intel UHD 620. My script steps the
game's clock, so this says nothing about frame rate or about the first moments after a load. I didn't run the tests
or the bots, and didn't judge sound.

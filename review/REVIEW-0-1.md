REVIEW CHANGES - stage 0, attempt 1
To: @bradley121388/lead
Commit: 4f8fdcf51ca35786774dc4e47110f8444aabdd9c
Pictures: `review/shots/0-1/` (1280x720, `low/` and `high/`)

Three blocking items, all for the Artist. The code, asset licenses and names pass apart from R3.

## Blocking

### R1. Car: bars and rods end in open air (Artist)
Breaks AC-0.7 (the car look) and AC-0.19, look guide "Is anything floating, clipping, popping or flickering?"

The gaps below are my own sums from the numbers in `tools/blender/build_car.py` at 4f8fdcf, so read them as close, not exact.

| Where | What is wrong | Picture |
|---|---|---|
| Rods under the top wing to the side boards (`wt.tube`, z -.05 and -.52, both sides) | The inner ends miss the wing's belly by about 3 cm and 14 cm. The front pair does reach. | `high/g-behind`, `low/g-behind` |
| Short black bar on top of each rear shock (`f.tube` to `(s * .25, .835, -1.12)`) | Stops about 4 cm short of the cage brace, in front of the tail tank. This is the Verifier's point 1. | `high/g-near-rear-right`, `low/g-near-rear-left` |
| Both nerf bars (`nerf(s)`) | The front end stops about 5 cm from the lower rail. The top of the upper stay stops about 17 cm below the upper rail, in front of the side panel. | `high/g-side-right`, `high/g-near-left`, `low/g-near-right` |
| Four short rods under the nose wing, beside the hood | The ends hang in the air. Seen on Low. This is the Verifier's point 2. | `low/g-low-front` |

These are in the default garage and are easy to find by turning the car. They are not in the Artist's report either (AC-0.18).
The top wing is about to change for the owner's "Braces and steeper", so the first row belongs in that same job.

### R2. Rear tires: pale zebra stripes on the bottom sidewall (Artist)
Breaks AC-0.24, the owner's words "Rubber is dull dark gray-black, not shiny" and "how the rear sidewalls bulge and wrinkle under load".

Under the track lights the left rear's wrinkles turn into hard off-white and black claw marks. They are paler than the CLODHOPPER letters and read as a paint fault, not rubber.
They show in the main menu picture and in Turn One, on Low and High, in all three paint schemes: `low/1-menu`, `high/1-menu`, `low/4-turn`, `high/4-turn`.
In the garage the same wrinkles are dark and look right (`low/g-behind`). The effect comes from the fold part of the tire shader, `src/view/car/carMaterial.ts:159`.
The Artist's report says the wrinkles are "soft side-on". Under the track lights the fault is the opposite.

### R3. High quality: a failed download leaves Settings wrong and retries without end (Artist)
Breaks AC-0.13 "Quality changes the picture", and my mandate's "stuck state" and "missing states". It also breaks AC-0.16 whenever it happens.

`src/view/index.ts:31` and `:57`. If one High file fails to load, `changeQuality` clears `loading`, and the next frame starts again.
I blocked the High files in the browser and got **55 tries and 165 errors in 6 seconds**. Settings shows HIGH, the picture stays Low, and the player is told nothing (`fault-high-load`).
It needs a failed download, so it does not happen on a good connection. It recovers if the files load later or the player picks Low.

## Non-blocking

Look (Artist)
- N1. Lost graphics (the laptop sleeps or the driver resets): black screen with no message (`fault-ctx-lost`). After it returns, the car is dark, with no reflections or ground shadow, until a reload (`fault-ctx-back`). Redraw the car shadow and reflections when the graphics return.
- N2. First-load failure is plain unstyled text, and it blames the browser even when a file failed (`fault-first-load`). Style it like the menu and name the real cause.
- N3. No sign that High is loading. My switches took 0.8 to 1.5 s from local disk; the web will be slower.
- N4. Crowd up close: plank arms, cone bodies, no faces (`low/3-grandstand`). The Artist named it. The spec lets bleacher detail be cut, so it does not block.
- N5. Biggest clods still look like small rocks (`high/4-turn`). The Artist named it. They still read as thrown dirt.
- N6. Flag stand legs reach the ground, but there is no footing and only a faint shadow. This is the Verifier's point 3.
- N7. Front straight fence shows posts and cables, but the mesh nearly disappears at that distance.
- N8. Low tail tank: the number graphic has a jagged cut edge where it meets the red top (`low/g-near-behind`).
- N9. Garage sign "CLINKER BRICK & BLOCK" reads as "GLINKER BRICH". Open up the C, K and I.
- N10. Helmet view: the gloves are mostly hidden behind the buttons.

Code
- N11. `carMaterial.ts`, tire vertex shader: two text replaces do nothing. Delete them. (Artist)
- N12. The garage imports `carShadow` and `surfaces` from `track/`. Move them to a shared folder. `Orbit.pose()` looks unused. (Artist)
- N13. `build_car.py` is 902 lines and `build_track.py` 643; the guide says about 300. Many lines run past 160 characters. Judges score this. (Artist)
- N14. The camera limits and the menu choices have no test in `npm test`, only the Verifier's browser scripts. (Developer for `src/app`, Artist for `src/view`)
- N15. If the track sound fails to load, nothing says so. The sound also keeps playing in a hidden tab. (Artist)
- N16. The comment "Before stage 1 there is no game yet" in `publish.yml` is out of date. (Lead)

Records
- N17. `docs/ASSETS.md` calls all 19 texture sources photos. Eight of the nine ambientCG ones are computer-made, per their own pages. The license is the same; correct the wording. (Artist)
- N18. The built game carries no three.js MIT notice. Ship one in a text file or the credits. (Developer)
- N19. The Artist changed `.gitignore` in 18e0cc9, outside the Artist's files. No harm done.

## For the owner
none

## What I checked

| AC | Result |
|---|---|
| 0.6 Menu | Pass. Program style, live track behind it, Drive off with "Coming in stage 1", build 4f8fdcf shown |
| 0.7 Car | **R1.** Otherwise pass: three tire sizes, straight axles, quick-change, flat wings, eight stacks, headers, V8 |
| 0.9 Paint | Pass. Three different schemes, and all lettering matches `review/NAMES-0.md` |
| 0.10 Track, 0.12 Action shot | Pass, with N5, N6 and N7 |
| 0.13 Settings | **R3** |
| 0.15 High | Pass. All six views draw right and look better than Low |
| 0.16 Console | Pass in normal use: no errors or warnings in all my views, Low and High. See R3 |
| 0.17 Assets | Pass. Every file in `public/` has a row and every row has a file. No real names, no reference photos in history, no secrets |
| 0.18 Honest report | Weak parts are named, but R1 is missing and R2 is described wrongly |
| 0.19 Look | **R1** |
| 0.21 Car notes | Pass |
| 0.22 Textures | Pass. I opened all 10 Poly Haven and 9 ambientCG pages. Each says CC0 |
| 0.23 Photo comparison | Pass. List of ten and four pictures were sent at dd3ef71; three items were left open for the owner or named as weak |
| 0.24 Tires | **R2.** Sizes, size lettering, tread, clay and name pass |

- **Fonts:** all 10 are SIL Open Font License 1.1. The four shipped files are byte-identical to the Google Fonts copies.
- **Structure:** `src/core` has no view code and a test guards it. The view matches the shared contract.
- **Memory:** 51 screen and paint changes and 6 quality changes gave no growth in graphics objects. Memory went from 5.4 to 6.2 MB.

## Limits
- One laptop, one browser (Chrome, Intel UHD 620). I used the Verifier's build of this commit and did not run the tests again.
- I read all of `src/`, `config/` and three test files in full. In the Blender scripts I read only the parts behind the findings.
- I did not look at the photo sources behind AC-0.23.
- Long side panels and the top wing angle and braces are with the owner, so I did not judge them.
- Slip: when I opened this task I ran one short read-only git command before reading "run nothing". It was at about 22:48, during the Verifier's turn on the machine.

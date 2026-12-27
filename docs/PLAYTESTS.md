# Playtests

Owner: Lead. The owner's words, copied exactly, with the date, build and test lap report.

## 2026-12-25, stage 0, first car pictures (car at ef6ec84, not a build)

Three test pictures on a plain background. No play, no test lap. Not a GO. The owner's words:

> The car looks great. Keep the shape, stance, wings, intake stacks and lettering style. This is feedback, not my GO. Send these fixes to the Artist, in this order:
> 1. Tires: the tread blocks are far too big and deep. Use small, shallow blocks with thin grooves, worn down, so the tire looks almost smooth from a distance. Fronts have a finer pattern than the rears. Show flex and wrinkle in the rear sidewalls.
> 2. Dirt: it looks like rust spots. Make it clay, thrown back in streaks from the tires. Heavy behind the wheels and low on the panels, light on the wings, almost none up high.
> 3. Driver: add the driver in the seat, with an original suit and helmet, hands on the wheel, belts on.
> 4. Wheels: polished, deep dish, with bolts around the rim. Dirty, but still catching light.
> 5. Paint: glossy clear coat with reflections, plus scuffs and small dents.
> 6. Front end: make sure the straight axle, shocks and steering arms can be clearly seen behind the nose wing.
> Reviewer: search the web for every sponsor name, and for the car number with its lettering, to make sure none match a real business, team or driver. Replace any that do.
> Then show me the car at dusk or under the track lights, not on a plain background.

## 2026-12-25, stage 0, after the pictures under the lights (car at 06114af, not a build)

No play, no test lap. Not a GO. The owner's words:

> I want the car and track as realistic as possible. Send this to the Artist now, to work into the current rebuild. The deadline stays the same.
> 1. FIND REFERENCE PHOTOS ON THE WEB
> Look at real photos of full-size winged 410 sprint cars. Get at least two good ones of each:
> - Full car: front, back, left side, right side, and front three-quarter
> - On track in a slide, at dusk and at night under lights
> - Cockpit: seat, belts, steering wheel, dash, roll cage, and the view from the driver's eyes
> - Engine: injection stacks, magneto, headers, both sides
> - Front end: straight axle, torsion arms, shocks, steering, nose wing mounts
> - Rear end: quick-change, axle, torsion arms, shocks, tail tank, rear bumper
> - Top wing: mounts, slider, cylinder, rivets, side boards, wicker bill
> - Tires: tread up close when new and worn, sidewall wrinkle, wheels with the ring of bolts
> - Dirt: how clay sticks to panels, wings, wheels and the driver after a race
> - Track: wet clay, dry slick, the cushion at the wall, catch fence, light poles, small-town bleachers
> - Driver: suit, helmet, visor with tear-offs, arm restraints
> Do not use toys, micro sprints, midgets, simulator rigs, or pictures from other video games.
> Save any copies in C:\Users\bradl\band\sprint-scratch\reference\look-only. They are for looking at only. Never commit them, trace them, use them as textures or feed them to a generator.
> 2. USE REAL PHOTO TEXTURES THAT ARE FREE TO USE
> Get CC0 textures from ambientCG (ambientcg.com) and Poly Haven (polyhaven.com) for: clay and dirt, wet mud, rubber, scratched aluminum, bare and painted steel, chain-link, wood and concrete, plus night and dusk skies for reflections. Check that each one says CC0 on its own page. Log every one in docs\ASSETS.md with its link.
> 3. COMPARE AND FIX
> Put our car next to the real photos from the same angle. List the ten biggest differences, worst first. Fix them in that order, and stop when time runs short.
> 4. SHOW ME
> Send four pictures: front three-quarter, side, cockpit, and rear, under the track lights. Include the list of what is still different.

## 2026-12-25, stage 0, tires (no new build)

Not a GO. The owner's words:

> Tires, for the Artist and Reviewer. Make ours match real 410 sprint car tires in everything except the branding.
> MATCH THE REAL SPECS
> - Fronts: 85/8.0-15. 27 inches tall, 8 inches wide.
> - Left rear: 94/15-15. About 30 inches tall, 15 inches wide.
> - Right rear: 105/16.0-15. About 33 inches tall, 16 inches wide.
> - Print the size on the sidewall in small lettering, like real ones have.
> MATCH THE REAL LOOK
> - Study photos of the Hoosier dirt tires that 410 sprint cars run: block size, groove width and depth, rounded shoulders, and how the rear sidewalls bulge and wrinkle under load.
> - Rears: wide, soft and slightly squashed at the bottom, with the right rear clearly bigger.
> - Wear: rounded block edges, fine scuffing across the tread, and more wear on the right rear.
> - Rubber is dull dark gray-black, not shiny. Clay packed in the grooves and smeared on the sidewalls.
> OUR OWN BRANDING
> - Big sidewall name: CLODHOPPER if the Reviewer finds it clear. MARSH HEN is the backup. Drop BOGTROTTER and LOAMSTAR.
> - Off-white lettering, scuffed and partly covered in clay.
> - No Hoosier name, logo, colors, compound names or lettering style. Model the tread ourselves. Do not trace it from a photo.
> Send me one close-up of the right rear when it's done.

## 2026-12-25, stage 0, two answers after the realism pictures (car at dd3ef71)

- Lead: "Should we add the long side panels that run from the cockpit to the nose?" Owner:

> Leave them off

- Lead: "Should we change the top wing to match the photos?" Owner:

> Braces and steeper

No angle was given. The Artist takes it from real side-on photos unless the owner sends a number.

- Lead asked how steep and how tall: 22 degrees at 2.40 m, 20 degrees at 2.30 m, or keep 2.10 m with braces only. Owner:

> 22° at 2.40 m

## 2026-12-26, stage 0 result (build ac825a5)

> GO on stage 0. I like the look.

The same message opened stage 1. About the sound, he wrote:

> The background has a high-pitched chirp that is very annoying.

He gave no answers to the four stage 0 questions beyond that, and no test lap report.

## 2026-12-27, stage 1, first fixes (build f2f026f, posted 9:07 AM)

Not a GO. No test lap report in the message. The owner's words:

> MANDATE: stage 1 fixes. Not my GO.
> This replaces my messages about the left rear tire, mud guard, key steering, control, and going right on the gas. My first stage 1 notes still stand. Where they differ, this one wins.
> I play on a KEYBOARD. Real sprint cars have more control than this. All numbers below were measured on 257ab01 with steering help at 80%.
> ROUND 1: DRIVING. Do only this round, then post READY TO PLAY.
> 1. LEFT REAR TIRE (Developer and Artist, first, because it changes the balance)
> - Move the left rear hub from x +0.73 to +0.65. The right rear stays at -0.855. Overall width is then about 1.90 m.
> - The old number is written in all of these, so change them together: docs\CAR-CONTRACT.md, docs\REAL-CAR-SPECS.md, config\car.ts, tools\blender\car\base.py (HUB, and the 1.585 on line 39), src\view\race\dirt.ts, src\view\track\roost.ts, verify\checks\lib.mjs, 30-physics.mjs and selftest\core\index.mjs. Check the wall outline too.
> - Check that the tire clears the frame, shock, torsion arm and panel.
> 2. MUD GUARD AND NOSE WING (Artist)
> - Left rear: a thin round aluminum inner mud cover that closes the back of the wheel, facing the frame. Part of wheel_rl.
> - Nose wing: from 13 to about 30 degrees, clear of the tires and the driver's view.
> - Marker tires beside the track: make them round. They look blocky up close.
> 3. RESET (Developer)
> - Simulation.reset() never resets the KeyRamp. One step after R with no keys held, steering is still 0.95 and gas 0.93. Clear it.
> 4. HELP SHUTS ITSELF OFF (Developer)
> - src\core\car\slideCatch.ts: gas plus steering held from under 10 m/s fades the help out after 0.5 s, and it stays off until I let go. Keys are always full on, so this hits me every time I leave a stop and turn.
> - Gas plus left held 1.5 s from 3 or 6 m/s spins the car. With the shut-off removed it slides 38 and 32 degrees and holds.
> - With help on, the help must not turn itself off. At 0% help the car can still spin.
> - This changes AC-1.7. That is my decision. Update the AC and its tests to match.
> 5. GOES RIGHT WHEN I HIT THE GAS (Developer)
> - Cause, proven: the front straight is banked about 6.5 degrees, so the left rear carries more load and pushes the nose right. With the ground made flat the kick drops from 4.1 degrees to 0.1.
> - Fix: with no steering key pressed and help on, the help holds the car straight, like a driver's hands. Front wheels only, no hidden forces.
> - The same fix must stop the left pull when I tap the gas (0.3 s on, 0.3 s off: 11.6 m left in 5 s).
> - No fixed trim. In a trial, -0.013 made the right pull worse.
> 6. KEY STEERING (Developer)
> - Now a held key reaches full steering in 0.3 s. Make a tap a small correction and let holding build up.
> - Start from: 3.0 per second at 5 m/s down to 1.8 at 25 m/s. Each press starts at 40% of that and reaches the full rate after 0.25 s. Return to center 4.5.
> - Steering into a slide keeps today's rates. A flat slowdown spun the car.
> 7. REAR GRIP (Developer)
> - Rear peakAcross is 0.36 and the front is 0.24. Try 0.28 to 0.30.
> - Keep it a sprint car. I still want to throw it in and hold it with the gas. In trials, 208 of 209 tests passed. AC-1.8 failed because the slide got too small (9.8 degrees, needs 12). Do not loosen that test.
> CHECKS FOR ROUND 1 (Verifier, keys only, help 80%)
> - From a stop on the straight, gas held and gas tapped, no steering: within 0.5 m to either side in 3 s, nose within 2 degrees.
> - Same after R, including when left, right or gas was held before it.
> - Gas plus left held 1.5 s from 3, 6, 9, 11 and 14 m/s: no spin.
> - At 27 m/s, a 0.1 s tap moves the car no more than 0.15 m within 1 s, and a 0.3 s press slides it no more than 5 degrees.
> - Catching a 20 degree slide is no slower than today.
> - I can hold a slide through a whole turn. All tests pass.
> - Pictures from straight behind and from the left rear corner.
> ROUND 2: UPGRADES. Do not start until I have driven round 1 and said so.
> - Save the best lap, paint choice and F2 tuning, so they are there after quitting or a reload.
> - Show a short note when a lap doesn't count, and why.
> - Key steering slider in Settings, soft to quick, saved.
> - Medium quality, and a pixel limit on High. High has none now, and it averaged 38.7 fps on my laptop.
> - Full screen button in Settings.
> - If a controller or wheel isn't supported, say so on screen.
> - On a phone, say the game needs a keyboard or controller.
> - Keep the chase camera out of the parked trucks (Reviewer note N1).
> - Move old check pictures out of the repo. verify and review are 53 MB of 71 MB. Do not rewrite history.
> Leave the wing downforce alone.
> Deadline for round 1: Sunday, December 27, 8:00 PM Central. If the driving needs longer, tell me and take it.

The Lead found no earlier stage 1 notes from the owner in the rooms it can read, and asked if there were any. Owner's answer:

> Go by today's message

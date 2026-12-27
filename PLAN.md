# Plan

## Stage 1: first drive

Spec: the owner's job message of 2026-12-26, quoted by part and item number below. It is the complete spec. Anything that
is only in `specs/stage-1.md` waits for later. Goal, in the owner's words: "I click Drive, the 410 is sitting on the track
ready to go, and I can slide it around Red Hollow Speedway. It has to be fun with nobody else out there."
First READY TO PLAY: December 26, 6:21 PM. Deadline for the owner's round 1 fixes: Sunday, December 27, 2026, 8:00 PM Central.
If the driving needs longer, the Lead tells the owner and takes it. Aim: three check rounds or fewer.

### Acceptance criteria

"Default settings" means a fresh start with nothing saved. Numbers marked (L) are the Lead's reading of the owner's words.

| AC | What must be true | Build | Check | Spec |
|---|---|---|---|---|
| AC-1.1 Drive | Choosing Drive puts the car on the front straight, a little behind the start/finish line, facing the racing direction, engine running, with the controls live at once. No countdown. Quitting to the menu and driving again works. | Developer | Verifier | 2.1 |
| AC-1.2 Physics | The simulation is in `src/core`, runs in plain Node, and steps 120 times a second. The same seed and inputs give the same result, and a slow frame doesn't change it. 646 kg with driver, about 900 hp, no gears, both rear wheels at one axle speed, 11 inches of stagger, wing grip that grows with speed. | Developer | Verifier, Reviewer | 2.2 |
| AC-1.3 Entry | Lifting and turning in steps the back out more than turning in on steady gas, from the same speed with the same steering. | Developer | Verifier | 2.3 |
| AC-1.4 Throttle steers | In a steady slide, more gas makes the slide angle grow within half a second (L), and less gas makes it shrink. | Developer | Verifier | 2.3 |
| AC-1.5 Steer right | Holding a slide through a left turn takes right steering: through the middle of the turns the test driver's front wheels point right of the car's centerline. | Developer | Verifier | 2.3 |
| AC-1.6 Slow and fast | The car can corner clearly harder at 40 m/s than at 12 m/s: at least 1.3 times the sideways grip (L), because of the wings. If the car can't reach 40 m/s on this track, the test driver's top speed is used and reported. | Developer | Verifier | 2.3 |
| AC-1.7 Low-speed gas | Rewritten on the owner's decision, 2026-12-27. With help on, the help never turns itself off: at 80%, gas plus left held for 1.5 s from 3, 6, 9, 11 and 14 m/s does not spin the car, nor does it spin in the second after letting go of left with the gas still held (L). With steering help at 0, full gas still spins it from 3, 5 and 6 m/s (L) with only the steering that was holding the turn, before it touches anything, at the six places in the Verifier's baseline (assumption 14). | Developer | Verifier | Notes 4 |
| AC-1.8 Forgiving | On default settings, a scripted beginner finishes a full lap within 60 seconds of choosing Drive, on 10 seeds out of 10. The beginner uses on/off keys only and reacts 0.25 s late (L). | Developer | Verifier | 2.4 |
| AC-1.9 Steering help | A steering help value from 0 to 100% changes the driving at once and is kept after a reload. | Developer | Verifier | 2.4 |
| AC-1.10 Surface and walls | The ground the car drives on is within 3 cm of the clay you see, and the wall it hits is within 10 cm of the wall you see, all the way around (L). The car can't drive through the solid things on the infield. | Developer | Verifier | 2.5 |
| AC-1.11 Three grips | Three kinds of grip read at each wheel: tacky at the bottom, slicker in the middle, loose near the wall. | Developer | Verifier | 2.5 |
| AC-1.12 Wall | Hitting the wall slows, scrapes or turns the car. It never sticks to the wall, sinks or flies away: after a hit at less than 45 degrees to the wall (L) it drives off on gas and steering, without R. Only a nose-in stop may need R. No damage. | Developer | Verifier | 2.6 |
| AC-1.13 R | R puts the car back on the track, upright and stopped, facing the racing direction, with controls live, within 1 second, from anywhere. | Developer | Verifier | 2.6 |
| AC-1.14 Controls | Arrows or WASD, Space to brake. A standard controller has analog steering, gas and brake. C changes camera. Either device works at any time. | Developer | Verifier | 2.7 |
| AC-1.15 Pause | Esc or Start pauses, and so does losing window focus. While paused nothing moves and the lap clock stops. (The Artist makes the engine, tire and wall sounds go quiet: AC-1.36, AC-1.37.) | Developer | Verifier | 2.7 |
| AC-1.16 Laps | Current, last and best lap. A lap only counts if the car goes all the way around: cutting the infield, reversing over the line or going around the wrong way never counts. | Developer | Verifier | 2.8 |
| AC-1.17 Tuning panel | F2 opens and closes a panel with 8 to 10 plain-named sliders, including Rear grip, Slide forgiveness, Throttle bite and Steering speed. Changes work while driving, and the driving keys still drive with the panel open. Buttons reset the sliders and copy the settings. | Developer | Verifier, Reviewer (look) | 2.9 |
| AC-1.18 Test lap | F8 runs the same 60-second automatic drive each time, then shows a report with a copy button: build, quality, graphics card, average frame rate, slowest 1%. It always uses the default tuning, default steering help and the chase camera, at the quality the player picked, and puts the player's own choices back afterward. | Developer | Verifier | 2.10 |
| AC-1.19 Test driver | On default settings the test driver finishes 20 laps in a row without a spin or wall hit. Through the middle third of every turn its slide angle averages 12 to 35 degrees (L). | Developer | Verifier | Checks |
| AC-1.20 Bots | 200 runs of 60 seconds: 120 wild, 80 into the wall (L). No stuck cars, bad numbers or cars under the ground. A car is stuck if it breaks AC-1.12's rule, or doesn't drive away after R. | Developer | Verifier | Checks |
| AC-1.21 Test hook | `window.__game` also gives the race state in docs/CAR-CONTRACT.md, read-only, and can start a drive. | Developer | Verifier | needed to check the rest |
| AC-1.30 Track sound | No crickets and no other high tone in their place. Nothing beeps, chirps, whines or repeats in a way people notice. Low crowd murmur and a far-off engine only, with the generator hum turned down. The crowd is a real CC0 recording, unless none fits. | Artist | Verifier (measured), Reviewer (license) | 1 |
| AC-1.31 Same car | The car on the track is the garage car, in the paint picked there. | Artist | Verifier | 3.1 |
| AC-1.32 Moving parts | Wheels spin and steer, the body rolls and pitches, and the suspension moves, all from the simulation's numbers. | Artist | Verifier, Reviewer (look) | 3.2 |
| AC-1.33 Chase camera | Low and close, following where the car is going and not where it points, so a slide looks like a slide. It never goes through the wall or ground. | Artist | Verifier, Reviewer (look) | 3.3 |
| AC-1.34 Helmet camera | The helmet camera works while driving. | Artist | Verifier, Reviewer (look) | 3.3 |
| AC-1.35 Dirt | Dirt and dust come off the tires and grow with the slide. | Artist | Verifier, Reviewer (look) | 3.4 |
| AC-1.36 Engine sound | Follows engine speed and throttle: harsh on the gas, popping on a lift. No whine. Made from CC0 recordings of a real V8, unless none fits. Quiet while paused. | Artist | Verifier (measured), Reviewer (license) | 3.5 |
| AC-1.37 Other sounds | Tire and wall sounds stay lower than the engine, and are quiet while paused. | Artist | Verifier (measured) | 3.5 |
| AC-1.38 On screen | While driving: speed, current lap, last lap, best lap. Nothing else. | Artist | Reviewer | 3.6 |
| AC-1.39 Screens | Drive on the menu is on. A pause screen resumes, opens Settings or quits to the menu. Settings has steering help, 0 to 100%. All work with mouse, keyboard and controller. | Artist | Verifier, Reviewer (look) | 2.1, 2.4, 2.7 |
| AC-1.40 Low speed | On Low, on this laptop at 1280x720, the F8 drive in the chase camera averages 30 frames a second or better: one warm-up run, then the middle of three. A 30-second drive in the helmet camera also averages 30 or better. Neither stays below 30 for 3 seconds or longer. Slowest 1% is reported, not judged. | Artist (Developer if game code is the cause) | Verifier | Checks |
| AC-1.41 High | High loads and draws correctly while driving. Its F8 numbers are reported, not judged. | Artist | Verifier, Reviewer | Checks |
| AC-1.42 Console | No console errors, page errors or failed requests, on Low or High, in the menus or driving. | Both | Verifier | Checks |
| AC-1.43 Rights | Every new asset, sound and library is logged with its license. Nothing copied. | Artist; Developer names any new library | Reviewer | Rules every seat follows |
| AC-1.44 Look | The driving views follow the look guide. A blocking finding quotes the line it breaks. | Artist | Reviewer | 3 |
| AC-1.45 Web link | After the push to `main`, the published link loads, shows the checked build, drives, and has no console errors. | Lead (push) | Verifier | Checks |

Round 1 of the owner's notes of 2026-12-27 (docs/PLAYTESTS.md, "Notes" and an item number below). Round 2 stays closed until
the owner has driven round 1 and says so.

| AC | What must be true | Build | Check | Spec |
|---|---|---|---|---|
| AC-1.46 Left rear tire | The left rear hub is at x = +0.65 in the simulation and in both car models, the right rear stays at -0.855, and the overall width at the rear tires is 1.90 m. No file still uses the old place. The tire clears the frame, shock, torsion arm and side panel: at least 1 cm at rest (L), and no touch through the travel the drive uses (L). What the car touches a wall with follows the new tire (AC-1.10 still holds). | Developer, Artist | Verifier | Notes 1 |
| AC-1.47 Mud cover | A thin round aluminum cover closes the back of the left rear wheel, on the side facing the frame. It is part of `wheel_rl`. | Artist | Verifier (part), Reviewer (look) | Notes 2 |
| AC-1.48 Nose wing | The nose wing sits at 30 degrees, give or take 2 (L). It clears the front tires at full steering (0.75 rad, L) and through their travel, and doesn't block the helmet view. Part A's limits on its size and place still hold. Looks only: its downforce in the simulation doesn't change. | Artist | Verifier, Reviewer (look) | Notes 2 |
| AC-1.49 Marker tires | The marker tires beside the track look round up close, on Low and High. The size and place in the contract stay. | Artist | Reviewer | Notes 2 |
| AC-1.50 R clears the keys | One step after R with no keys held, steering, gas and brake are 0, whatever was held before it. | Developer | Verifier | Notes 3 |
| AC-1.51 Straight on the gas | Keys only, help 80%, no steering key. From a stop on the front straight, with the gas held and with it tapped (0.3 s on, 0.3 s off), the car stays within 0.5 m to either side and its nose within 2 degrees for 3 s. The same after R, including when left, right or gas was held before it. A stop counts if the car stands at least 10 m past the turn and within 2 degrees of the track's direction (assumption 16). The help does it with the front wheels only: no force of its own and no fixed trim. The tapped run is also reported at 5 s. | Developer | Verifier | Notes 5 |
| AC-1.52 Key steering | Keys only, help 80%, at 27 m/s on a straight: a 0.1 s tap moves the car sideways, but no more than 0.15 m within 1 s, against the same drive without the tap (L). A 0.3 s press slides it no more than 5 degrees. Hands off for at least 1 s before either, and a press counts if the same drive without it stays within 2 degrees of slide (assumption 17). Holding builds up to full steering, and outside a slide takes at least 0.4 s at every speed (L). | Developer | Verifier | Notes 6 |
| AC-1.53 Catching a slide | Keys only, help 80%: catching a 20 degree slide takes no longer than on 257ab01 in the same test. | Developer | Verifier | Notes 6 |
| AC-1.54 Hold a slide | Keys only, help 80%: a driver on the keys goes through a whole turn in one slide, without a spin or a wall hit, with a slide that averages 12 degrees or more through the middle third (L) and never swaps sides between entry and exit (L). Met when at least one such driver does it in 10 of 10 turns, as on 257ab01 (L). | Developer | Verifier | Notes 7, Checks |
| AC-1.55 Rear grip | The rear tires' `peakAcross` is between 0.28 and 0.30, with every test passing and none loosened. If that can't be done, the Developer brings the numbers to the Lead. | Developer | Verifier, Reviewer | Notes 7 |
| AC-1.57 Letting go in a turn | Keys only, help 80%. Let go of left in a turn: in the next second the car's course changes by at least three quarters of what it did on 257ab01, from 8, 14 and 16 m/s (L). A tap right of 0.1 or 0.2 s in a turn puts the car to the right of where hands off would have, 1 s later, and a tap left to the left. | Developer | Verifier | Notes 5, 6 |
| AC-1.56 Pictures | Pictures of the car on the track from straight behind and from the left rear corner, for the owner. | Verifier | Lead | Checks |

Stage 0's ACs still hold, except where these replace them: Drive is now on (AC-0.6), the track sound is AC-1.30, and Rapier
is now allowed (AC-0.1).

### Assumptions

1. The physics uses Rapier for the body and its contacts, and our own tire and wing forces, as the project skills set out.
2. No gears means no reverse. A car nosed straight into the wall gets going again with R.
3. Flips are part of wrecks, which are not in this stage, so the car stays right side up.
4. There is no speedometer in a real car. The number on screen is miles an hour.
5. R puts the car back beside the place it left, so it never gains distance. The lap clock keeps running.
6. The lap clock starts the first time the car crosses the line under the flag stand.
7. The tire sizes give 11 inches: 105 inches around the right rear, 94 around the left. The model's right rear is 4 mm
   smaller in radius from rounding, which nobody can see.
8. The owner put the tuning panel and test lap report in the Developer's part, so the Developer builds those two on
   screen, in the game's lettering and colors.

9. The owner asks for real recordings if made-up sound seems fake. No seat can hear, so the crowd and engine start from
   CC0 recordings. If none fits, the Artist says what was searched and makes the sound by code.

10. Round 1: "no steering key" counts for a centered stick too. The help holds the direction the car is traveling, not where the
    nose points. From a stop that is the way the car stands. It takes a new line only when the car is going nearly straight.
    If a key is let go in a turn, the turn eases off by itself as before, and the hold comes in once the car has almost stopped
    turning. It goes by the car's own motion, never by where the track goes. (Corrected Dec 27, 9:41 AM: holding from the
    moment of letting go stopped every turn dead.)
11. Round 1: a key still held through R counts from zero again, as a new press.
12. Round 1: nothing changes the wings' forces. The nose wing's new angle is for the eye only.
13. Round 1: the return to center of 4.5 is for normal driving. In a slide, today's rates count for the whole catch: 6 back to
    center, then 3.4 the other way.
14. Round 1: a spin that starts with a hit on the wall doesn't count as a spin from too much gas (AC-1.7). The old test at
    7.8 m/s passed only because of the wall. 257ab01 spins by itself up to 6 m/s in all 18 of the Verifier's
    runs (first reported as 17: one run was set up badly, fixed in 8f5868e), so 6 is the number now. A run is left out only if the car touches something before it spins with its slide already past
    45 degrees. At least 15 of the 18 must be left, and all of those must spin.
15. Round 1: the nose wing clears the front tires with either wheel up by as much as 0.13 m, 4 cm past the start of the bump
    stop. A touch in harder landings than that is a known limit. In the helmet view it may hide the clay closer than about
    6.6 m, most of which the intake stacks already hid. The track beyond, the wall and the turn stay open. Corrected in
    attempt 3: the wing itself hides it to 6.6 m straight ahead and 6.9 m toward its corners, the edges of its side boards to
    8.9 m, in two thin strips 15 to 17 degrees left and right. More than that fails.
16. Round 1: in the first 10 m out of the turn the banking still pushes a car that stands crooked. Only the front wheels may help, so
    a stop there is reported, not judged against 0.5 m and 2 degrees. It must stay within 1 m and 3 degrees. The owner is told.
17. Round 1: a car that still slides out of the turn on the gas isn't going straight yet. There, a 0.3 s press may add at most
    3 degrees to the slide it has without the press.
18. Round 1, bots (AC-1.20): a car whose nose comes free from something on the infield within the 12 s gets up to 6 s more from then
    to drive off. It isn't stuck: only a nose-in stop may need R (AC-1.12). No extra time at the wall or for any other car.
19. Round 1, bots (AC-1.12, 1.20), ruled before the CHECK: in the 200 runs at most one may end nose in at the wall after a hit of 40 to
    45 degrees, if it drives away after R. It is a known limit, as old as 257ab01: 2 of 600 there, 1 of 600 on eef78e7, at 41 to 43
    degrees. Two such runs, or one after a hit under 40 degrees, fail. The owner is told.
20. Round 1, attempt 4, AC-1.52 and 1.8: up to 20 m/s a key starts at its full rate, 2.45 a second. The owner's own numbers, 40% at the
    start and slower at speed, hold from 25 m/s up, and in between they come in evenly. With a soft start in the corners the beginner
    weaves and leaves the track. About 50 other settings were measured, none kept both the small tap and the beginner. The owner is
    told and asked which way to lean. AC-1.8 is judged in Node on seeds 1 to 10, as before. In Chrome keys arrive later: runs there are
    reported beside 257ab01's. With late keys copied in Node both builds finish 259 of 300.
21. Round 1, attempt 4, AC-1.51 and 1.57: just after a corner, under 18 m/s, the hold waits until the hands have been off for up to a
    second. Until then the car may turn on, at most 14 degrees at 10 m/s and 20 at 12 m/s, where 257ab01 turns 33 and 25. On a straight it holds at once.
    A tap in that second starts the wait again, so a tap right can end up to 0.42 m left of the same drive without it (8 of the
    Verifier's 120, attempt 4), and a tap left can move the car 1.27 m in a second. Reported, not judged: AC-1.52 is at 27 m/s. The owner is told.

### Cut order if time runs short

Helmet camera, tire sounds, third grip area. Never the driving feel or the tuning panel.

### Owner questions (asked at READY TO PLAY)

1. Is it fun with nobody else on the track?
2. Does the back step out and come back like it should?
3. Too easy, too hard or about right?
4. Is the chirp gone, and does the engine sound right?

## Stage 0: look test (passed 2026-12-26)

Spec: the owner's job message of 2026-12-25 (quoted by item number below). Goal, in the owner's words: "I open the web
link and can tell what this game will look like. No driving, no physics, no race."
Deadline for READY TO PLAY: Sunday, December 27, 2026, 6:00 PM Central.

### Acceptance criteria

| AC | What must be true | Build | Check | Spec |
|---|---|---|---|---|
| AC-0.1 Project | Vite + TypeScript + three.js at the versions in the three-rapier-setup skill, that skill's folder layout, npm scripts `dev build preview typecheck test`. A clean clone passes `npm ci`, `typecheck`, `test`, `build`. Rapier is not in package.json, the game code or the build. The copy that `@types/three` pulls into `node_modules` is allowed. | Developer | Verifier | Rules: set up first |
| AC-0.2 Subfolder | The build runs from `/Sprint-Car-Game/` with every file loading and no request to any outside host. | Developer | Verifier | Rules: subfolder |
| AC-0.3 Input | Mouse, keyboard and a standard controller can each, alone, reach and use every control on every screen, and go back. Switching between them works at any time. | Developer | Verifier | 1 |
| AC-0.4 Settings kept | Quality (Low, High) and volume are kept after a reload. Bad or missing saved data falls back to defaults without an error. | Developer | Verifier | 5 |
| AC-0.5 Test hook | `window.__game` gives ready flag, screen, camera, paint scheme, settings, build id, graphics card name, frame times, draw calls and triangles, and can jump to any screen, camera or scheme. | Developer | Verifier | needed to check the rest |
| AC-0.6 Main menu | Race program and pit board style over a live 3D shot of the track at night. Items in order: Drive, Garage, Track, Settings. Drive is visibly off and says "Coming in stage 1". The selected item is obvious. Short build id shown. Readable at 1280x720. | Artist | Reviewer | 1 |
| AC-0.7 Car | One winged sprint car in full 3D, built from the separate parts in docs/CAR-CONTRACT.md with matching names, sizes and parenting, and with everything in Part A of docs/REAL-CAR-SPECS.md. | Artist | Verifier (parts), Reviewer (look) | 2 |
| AC-0.8 Garage | The car can be spun and zoomed with mouse, keyboard and controller; the camera never goes through the car or floor. | Artist | Verifier | 2 |
| AC-0.9 Paint | Three original schemes to switch between, with made-up numbers and sponsors. | Artist | Reviewer | 2 |
| AC-0.10 Track | Dirt oval at night: banked clay, wall, fence, bleachers, flag stand, light poles with real pools of light. | Artist | Reviewer | 3 |
| AC-0.11 Views | Three camera views: from the grandstand, low in the middle of a turn, and from inside the helmet. | Artist | Verifier | 3 |
| AC-0.12 Action shot | In the turn view the car is sideways with dirt coming off the right rear. | Artist | Reviewer | 4 |
| AC-0.13 Settings screen | Low and High quality, and volume. Quality changes the picture; volume changes a sound you can hear. | Artist | Verifier | 5 |
| AC-0.14 Low speed | Low averages 30 frames a second or better on this laptop at 1280x720 in each of: menu, garage, grandstand, turn, helmet, settings, and never stays below 30 for 3 s or longer. 20 s each after 5 s of warm-up, middle of three runs. Slowest 1% is reported, not gated. | Artist (Developer if game code is the cause) | Verifier | Rules |
| AC-0.15 High | High loads and draws correctly in the same six views. Speed not judged. | Artist | Verifier, Reviewer | Rules |
| AC-0.16 Console | No console errors, page errors or failed requests on any screen, Low or High. | Both | Verifier | Rules |
| AC-0.17 Assets | Every asset has a row in docs/ASSETS.md: every file in `public/`, and any texture, model or sound kept in `src/` or generated by code. Nothing copied from other games or real teams. No name, logo or branding of any real series, tire maker, engine builder or team anywhere in the game. | Artist | Reviewer | Rules; REAL-CAR-SPECS.md rules |
| AC-0.18 Honest report | Anything that looks unfinished is named in the builder's report. | Both | Reviewer | Rules |
| AC-0.19 Look | "Follow skills\look-guide. Full 3D. It must not look like a template or a cheap web game." A blocking finding quotes the look guide line it breaks. Haulers and wooden signs are not in the spec's track list, so missing ones do not block. | Artist | Reviewer | Rules |
| AC-0.20 Web link | After the push to `main`, the published link loads, shows the checked build id, and has no console errors. | Lead (push) | Verifier | Goal; Rules |
| AC-0.21 Owner's car notes | All six car fixes in the owner's notes of 2026-12-25 (docs/PLAYTESTS.md) can be seen in the garage. The shape, stance, wings, intake stacks and lettering style stay as they were in ef6ec84, except the top wing, which AC-0.25 now covers. | Artist | Reviewer | Owner's notes |
| AC-0.22 Real textures | The clay, mud, rubber, metal, chain-link, wood, concrete and sky pictures the game uses come from ambientCG or Poly Haven where one fits. Each says CC0 on its own page and has a row in docs/ASSETS.md with that link. No reference photo, or anything traced or generated from one, is in the repository. | Artist | Reviewer | Owner's second notes, 1 and 2 |
| AC-0.23 Photo comparison | A list of the ten biggest differences between our car and real photos from the same angles, worst first, marked fixed or still different. Pictures under the track lights: front three-quarter, side, cockpit, rear. | Artist | Reviewer | Owner's second notes, 3 and 4 |
| AC-0.24 Tires | The tires match the owner's tire notes of 2026-12-25 (docs/PLAYTESTS.md): sizes, size lettering, tread, wear, rubber, clay, squash and sidewall wrinkle. The sidewall carries our own name, passed by the name search, in scuffed off-white. No real tire maker's name, logo, colors, compound names or lettering style. | Artist | Reviewer | Owner's tire notes |
| AC-0.25 Top wing | The top wing sits at 22 degrees with its highest point at 2.40 m. Four straight braces on each side run from the wing's top skin to just under the top edge of the side board, with small end tabs. The slider and the rods below still meet the wing. Nothing cuts into the cage or driver, and the wing doesn't block the helmet view. | Artist | Verifier (sizes, helmet view), Reviewer (look) | Owner's answers, 2026-12-25 |

### Assumptions

1. Rapier is left out until stage 1 ("Physics is not needed yet"). The layout leaves its place.
2. Volume needs something to control, so there is one quiet, original track-ambience loop and nothing more.
3. Sideways means: the oval runs counterclockwise, the nose points toward the infield, front wheels steered right.
4. "Real pools of light" can be baked. The lights never move.
5. The posed car is a still car; dust and flags may move.
6. The menu may show the same posed car in its track shot.
7. Drive may be highlighted or skipped by keyboard and controller. Either passes.
8. A still helmet camera passes.

### Cut order if time runs short

Third paint scheme, helmet view, bleacher detail. Never the car's quality or the lighting.

Within the car, the owner's order is: tires and stance, top wing, nose wing, intake stacks and headers, then
everything else.

### Owner questions (asked at READY TO PLAY)

1. Does the car look like a real sprint car? What's off?
2. Does the track look like a real Saturday night?
3. Which paint scheme do you like best?
4. Does the menu fit the game?

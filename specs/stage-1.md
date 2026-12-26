# Stage 1: one car, one track, and it's fun to drive

**Playtest: Saturday, January 2, 2027.** One question decides this stage: *is just driving it fun?*

A player opens a web link, presses a button and drives a winged sprint car around a dirt oval at night. No
rivals, no damage, no race yet. Finished art comes in stage 2, but the shapes, sizes, light and motion here
already have to be right.

## 1. Project

- 1.1 TypeScript, three.js, Rapier and Vite. `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and
  `npm run preview` all work from a fresh clone on Windows with Node 22.
- 1.2 The build runs from a subfolder as plain files, and makes no request to any other site.
- 1.3 `src/core/` runs in Node with no screen and imports no view code.
- 1.4 The simulation runs at a fixed 120 steps a second. The same seed and inputs give the same result.
- 1.5 The first download is 25 MB or less.

## 2. Track

- 2.1 One counterclockwise dirt oval: 400 m around the center line, 18 m wide, two straights, two banked
  turns of about 12 degrees, a smooth change into the banking, an outside wall and an inside berm.
- 2.2 The surface has a grip map the simulation reads at each wheel. In stage 1 it doesn't change over
  time, but it has at least three areas: a tacky bottom, a slicker middle and a loose cushion near the wall.
- 2.3 The three areas can be told apart by eye while driving.
- 2.4 A start/finish line times laps. A lap only counts if the car went all the way around.

## 3. Car

- 3.1 Built from the separate parts in `docs/CAR-CONTRACT.md`, with matching names, pivots and sizes.
- 3.2 Every part marked "can come off" can be detached by name and becomes a loose body. In stage 1 this
  happens only through a developer control. The rest of the car keeps working when any one part is removed.
- 3.3 Each wheel has its own suspension travel, load, spin and slip. The rear wheels share one axle.
- 3.4 Top and front wing forces rise with speed. With no top wing, cornering grip at speed is clearly lower.

## 4. Driving

Measured with a clean bot or scripted inputs on the default settings:

- 4.1 On the straight at full throttle the car stays within 1 m of its line for 3 seconds with no steering
  help from the player beyond holding straight.
- 4.2 A clean bot laps in 10 to 15 seconds and finishes 20 laps in a row without a spin or wall hit.
- 4.3 Through the middle of a turn the clean bot holds a slide of 12 to 35 degrees between where the car
  points and where it's going.
- 4.4 **The throttle steers.** In a steady slide, adding throttle increases the slide angle within half a
  second, and easing off reduces it.
- 4.5 Lifting and turning in at corner entry moves the rear out more than turning in at steady throttle.
- 4.6 Full throttle with full steering from low speed spins the car.
- 4.7 Load moves: under hard throttle at corner exit, left front load drops by at least half compared with
  the same car sitting still.
- 4.8 Brushing the wall slows and scrapes the car. A hard hit can turn or tip it. It never sticks.
- 4.9 A reset puts the car back on the track, upright and stopped, within 1 second.

## 5. Controls

- 5.1 Keyboard (arrows or WASD, plus Space for brake) and a standard controller (left stick, triggers).
  Either works at any time without a menu change.
- 5.2 Throttle, brake and steering are analog on a controller. Keyboard input ramps instead of jumping.
- 5.3 `C` or a controller button changes camera, `R` resets, `Esc` or Start pauses.
- 5.4 Losing window focus or unplugging the controller pauses the game.
- 5.5 A steering help setting from 0 to 100%. The default suits a first-time player.

## 6. Look and sound

- 6.1 Full 3D at night: light poles, pools of light, dark surroundings, and a shadow under the car.
- 6.2 The car is a simplified model built in Blender with the right stance: tall wing, large right rear,
  open wheels, cage and driver. No bare boxes.
- 6.3 Chase and helmet cameras, as described in the look guide.
- 6.4 The body rolls and pitches, the wheels steer and travel, and the driver's hands follow the wheel.
- 6.5 Rear tires throw dirt and dust that grows with slip.
- 6.6 Engine sound follows engine speed and throttle, with different tone on and off the gas. Dirt, scrape
  and wall sounds play on their events. Volume and mute settings work.
- 6.7 A start screen, pause screen and settings screen in the race program style, usable with a mouse,
  keyboard or controller. On-screen display: speed, last lap, best lap.
- 6.8 **Low** and **High** settings. The game picks one on first run, the player can change it, and the
  choice is kept.

## 7. Tuning panel (for the owner)

- 7.1 `F2` opens a panel with 8 to 12 plain-named sliders, such as "Rear grip", "Slide forgiveness",
  "Throttle bite", "Wing grip" and "Steering speed". Each has one line on what it does.
- 7.2 Changes apply right away while driving. The panel has reset, copy settings and load settings.
- 7.3 Copied settings can be committed as the new default without editing.

## 8. Test lap (for measuring other PCs)

- 8.1 `F8`, or a button in settings, runs the same 60-second automatic drive every time.
- 8.2 It then shows a short report with a copy button: build, quality setting, window size, graphics card
  name, average frame rate, slowest 1%, longest frame, draw calls and triangles.
- 8.3 Nothing is sent anywhere.

## 9. Limits

- 9.1 **Low:** on the build laptop (Intel UHD 620, 1280x720, plugged in, nothing else running) the test lap
  averages at least 30 frames a second, and the slowest 1% stays at or above 22.
- 9.2 **High:** loads and draws correctly. Its speed is measured on the owner's gaming PC and is not a
  pass/fail item in this stage. Target card: not known yet.
- 9.3 500 bot runs of 60 seconds each (100 clean, 250 wild, 100 wall, 50 backwards or idle) with no bad
  numbers, no car under the ground or outside the world, no speed over 90 m/s, and none that stays stuck
  after a reset.
- 9.4 Ten minutes of continuous play and 20 resets with no steady growth in memory and no console errors.

## 10. For tests

- 10.1 `window.__game` gives read-only state (screen, car, lap, build) and accepts a seed. It can't be used
  to change results.
- 10.2 The start screen shows the short commit id.

## Questions for the owner (not pass/fail)

1. Is it fun with nobody else on the track? Would you do another ten laps?
2. Does the back step out and come back the way a real one does?
3. Is it too easy, too hard or about right for someone who has never driven one?
4. Which sliders did you move, and which way?
5. Does the car look like a sprint car from across the room?

## If time runs short, cut in this order

Helmet camera hands, controller menus (keep controller driving), driver detail. Never cut section 4, 7 or 9.3.

## Not in this stage

Rivals, races, mud on the visor, tear-offs, tire wear, wrecks, repairs, changing track, voices.

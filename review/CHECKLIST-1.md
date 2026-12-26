# Review checklist: stage 1 (first drive)

Seat: Reviewer. Written before any stage 1 build existed.
Sources: the owner's message of 2026-12-26, the ACs in `PLAN.md` at 220a714, `docs/CAR-CONTRACT.md`, and the skills `look-guide`,
`code-structure` and `asset-log`. The message wins over `specs/stage-1.md`. The diff is reviewed from `stage-0-pass`.

At CHECK each line is marked OK, blocking (R), non-blocking (N) or for the owner (O), with a file:line or a picture.
**[B]** = blocking if it fails, with the text it breaks. **[N]** = non-blocking.

## 1. Rulings

I raised five AC/spec differences and two questions on task #3. The Lead ruled in commit 220a714:

| # | AC | Ruling |
|---|---|---|
| D1 | 1.30, 1.36 | CC0 recordings for crowd and engine from the start. Sound made by code only if none fits, with the search reported |
| D2 | 1.12, 1.20 | After a hit at less than 45 degrees the car drives off without R. Only a nose-in stop may need R. Anything else is stuck |
| D3 | 1.18 | F8 uses default tuning, default steering help and the chase camera, at the player's quality, then puts the player's choices back |
| D4 | 1.40 | On Low, neither drive stays below 30 for 3 s or longer |
| D5 | 1.7 | Steering help 0: full gas spins it with only the steering that was holding the turn. Default settings: full gas with full steering |
| Q1 | 1.1 | The car starts a little behind the line |
| Q2 | 1.36, 1.37 | Engine, tire and wall sounds go quiet on pause. The track sound may keep playing |

## 2. ACs I check

### AC-1.2 Physics (with the Verifier): read the code
- [ ] [B] Everything that decides motion is in `src/core/`. It imports only `shared`, `config` and Rapier. The boundary test
      still covers it, and was not loosened to let something through.
- [ ] [B] Step is exactly 1/120 s, never scaled by frame time. Leftover time is carried over. The cap on a long frame slows
      the game down and does not make a bigger step.
- [ ] [B] No clock, `Math.random` or frame count in the simulation. All chance comes from the seed. No state is left over
      from the last drive.
- [ ] [B] 646 kg is the total the body really has, with driver, colliders included. Not 646 plus Rapier's own mass.
- [ ] [B] About 900 hp (670 kW). Force is power over speed, limited near zero speed. No gears, shifting or reverse.
- [ ] [B] Both rear wheels take one axle speed. Rolling radius 0.380 m left and 0.4245 m right, so stagger comes from the
      wheels and not from a hidden steering push.
- [ ] [B] Wing force grows with speed squared and adds to tire load. Not a grip number tied to speed.
- [ ] [B] Grip along and across the tire share one budget, times load and surface.
- [ ] [B] Division and roots are safe at zero speed, zero load, a wheel in the air and a car going backward.
- [ ] [B] Any hidden help (yaw damping, speed cap, forced upright) is named in the report. At steering help 0% the player
      gets none of the steering help.

### AC-1.17 Tuning panel (look and code)
- [ ] [B] 8 to 10 sliders with plain names, the four named ones included. No code names or bare units.
- [ ] [B] Game lettering and colors. No browser-default sliders or buttons. Readable at 1280x720.
- [ ] [B] The car and the track ahead can still be seen with the panel open, or he can't tune while driving.
- [ ] [B] Keys go to the car after a slider or button was clicked: arrows don't move the slider, Space doesn't press Reset.
- [ ] [B] Every slider reaches the running simulation, and both ends of its range give good numbers.
- [ ] [B] Copy says whether it worked, also when the browser refuses the clipboard. Reset restores every slider.
- [ ] [N] Copied text can become the new defaults in `config/` without rewriting.

### AC-1.18 Test lap report (look only)
- [ ] [B] Same style as the rest, readable, only the five items asked for plus Copy and a way out.

### AC-1.30, 1.36, 1.37 Sound: licenses, and the generator code
Read, not heard. The Verifier measures.
- [ ] [B] Crickets gone from `tools/audio/ambience.mjs`, from both files in `public/audio/`, from comments and from the log row.
- [ ] [B] Crowd and engine come from CC0 recordings. If one was made by code instead, the report says what was searched and
      why nothing fit.
- [ ] [B] The shipped files are what the scripts make now, not a hand edit. The script names each recording it starts from.
- [ ] [B] No steady tone above about 1 kHz: no fixed high oscillator, no narrow filter that rings, no regular pulse.
- [ ] [B] Nothing recognizable comes back each loop. Today the far-off engine blips at about 7.5 s and 9 s of every 24 s.
      Look for a longer loop, layers of different lengths, or blips at changing times.
- [ ] [B] Generator hum (60 and 120 Hz tones today) turned down against the crowd, by a stated amount.
- [ ] [B] Only crowd murmur and a far-off engine otherwise. Nothing new added.
- [ ] [B] Engine follows `engineRpm` and `throttle` from the simulation. At 9,000 rpm a V8 fires 600 times a second.
- [ ] [B] Whine risks: a short loop played much faster, a high tone that tracks engine speed, aliasing from raw saw waves,
      a narrow filter sweeping with speed, a hard clip with nothing taking the top off.
- [ ] [B] Popping on a lift is irregular, not a steady beat.
- [ ] [B] Tire and wall levels are capped below the engine, also when the driver lifts just before a hit.
- [ ] [B] Engine, tire and wall sounds go quiet on pause and come back on resume.
- [ ] [B] Volume 0 silences every new sound. Quitting and hiding the tab leave nothing droning or stacked up.
- [ ] [B] A recording: I open its own page. It says CC0, the uploader made it, and it is not from a game, film or
      broadcast. No announcer, music or real team, series or track name can be made out.

### AC-1.32 Moving parts (look and code)
- [ ] [B] Wheels, steering, roll, pitch and travel all come from `RaceFrame`. The view invents none of it.
- [ ] [B] Rear wheels turn together. Front wheels point right in a held slide. Rolling direction is right.
- [ ] [B] Tires stay on the clay: no floating, sinking or poking through panels at full travel. Axles stay in both hubs.
- [ ] [B] Tire squash stays at the ground while the wheel spins, and does not turn with it.
- [ ] [B] Garage and Track views are still right after a drive: wheels, steer, body and mud put back.

### AC-1.33 Chase camera (look and code)
- [ ] [B] Low and close. Follows `velocity`, not the nose. In a slide the car's side shows.
- [ ] [B] Sensible when velocity says nothing: standing still, very slow, spinning, rolling backward. No flip or snap.
- [ ] [B] Never through the wall, fence or ground, at the wall and on the banking too.
- [ ] [B] Cuts on a `reset` event instead of flying across the infield.
- [ ] [B] Smooth at uneven frame rates: smoothing uses `dt`.
- [ ] [N] View widens a little with speed. Shake comes only from ruts and hits.

### AC-1.34 Helmet camera (look)
- [ ] [B] Inside the cage, wing above, hands on the wheel. Nothing blocks the way ahead or clips the lens in a slide.
- [ ] If it is cut, the Lead has recorded it. It is first in the owner's cut order.

### AC-1.35 Dirt (look and code)
- [ ] [B] Comes from the tires that slip, most from the right rear. Grows with slip: compare pictures at rest, on the
      straight, in a small slide and in a big one.
- [ ] [B] Stops when the car stands still or a wheel is off the ground.
- [ ] [B] Thrown dirt stays in the world. It does not ride along with the car.
- [ ] [B] Reads as clods and dust, not smoke or squares. The car can still be seen through it.
- [ ] [B] Fixed number of pieces. None created or freed while driving. The trail is dropped on `reset`.
- [ ] [B] The posed Turn One shot still has its spray (stage 0, AC-0.12).

### AC-1.38 On screen
- [ ] [B] Speed (mph), current lap, last lap, best lap. Nothing else: no build id, key hints, gauge, map or messages. The
      F2 panel and the F8 report are the only exceptions, and only when asked for.
- [ ] [B] Readable at 1280x720 over bright clay and black sky, in both cameras. Digits don't jump about as they change.
- [ ] [B] No lap yet reads as empty, not 0.00, NaN or "null".

### AC-1.39 Screens (look)
- [ ] [B] Drive is on. "Coming in stage 1" is gone.
- [ ] [B] Pause: resume, Settings, quit to menu, in program and pit board style, over the frozen race.
- [ ] [B] Settings opened from pause goes back to pause, with the drive still there.
- [ ] [B] Steering help shows 0 to 100% and matches the volume control's style. The selected item is obvious.

### AC-1.41 High (with the Verifier)
- [ ] [B] Draws right while driving, both cameras. Nothing missing, black or flickering that is right on Low.
- [ ] [B] Shadows, reflections and lamp light move with the car all the way round. In stage 0 they were set for one spot.
- [ ] Speed is reported, not judged.

### AC-1.43 Rights
- [ ] [B] Every file in `public/` has a complete row, and every row has a file. Row and file came in the same commit.
- [ ] [B] Same check for sounds, textures and models made by code while the game runs.
- [ ] [B] For every outside item I open the license page itself: allowed in a published game, allowed as a file in a public
      repository, credit given if required.
- [ ] [B] Rapier 0.21.0 is Apache-2.0. Its license text goes in `public/licenses/` with a row, as three.js has. Any other
      new library the same.
- [ ] [B] Nothing copied from another game, simulator, team, series, track or driver. Tire and wing numbers have a stated
      source or are our own tuning.
- [ ] [B] New words on screen use no real names. No secret or personal data in the repository.

### AC-1.44 Look
Each blocking finding quotes the look guide line it breaks.
- [ ] [B] The driving views follow "Picture", "Camera" and "Never" in the look guide.
- [ ] [B] The clay, wall and stands hold up all the way round the lap. Stage 0 judged only a few fixed spots.
- [ ] [B] The car sits on the ground with contact shadow everywhere, not only in turn one.
- [ ] For each picture, the look guide's five questions. If it would not hold up next to a commercial indie game, the worst
      thing is named.

## 3. ACs the Verifier checks: what I look for in the code

- [ ] 1.1 [B] A second drive starts clean: new seed or state, no old listeners, sounds or lap times that shouldn't carry over.
- [ ] 1.3 to 1.7 [B] Come out of the tire, load and wing model. No special case such as "if slow and full gas, spin".
      Their tests run on the default settings, steering help included.
- [ ] 1.8, 1.19 [B] The beginner and the test driver use the same inputs a player has. No grip, power or help of their own,
      and no reading of things a player can't know in a way that hides a hard car.
- [ ] 1.9 [B] Saved data from stage 0, with no steering help in it, loads without losing quality and volume. NaN, text and
      out-of-range values fall back to the default.
- [ ] 1.10 [B] Heights and wall come from `track.glb`, as the contract says, and a test fails if the model changes and the
      data doesn't. Inside, the ground meets the clay at t = -1.6 with no step. All nine marker tires in each turn, four trucks
      and four barrels are solid.
- [ ] 1.11 [B] Surface is read at each wheel, not once per car, and is right in both turns and on both straights.
- [ ] 1.12 [B] Continuous collision is on. Check a full-speed head-on hit, a long scrape, and a hit where a marker tire
      meets the clay. Keeping the car upright (assumption 3) adds no energy.
- [ ] 1.13 [B] R clears speed, spin, wheel speed and engine speed. Works on the infield, against the wall, while spinning, and
      pressed many times fast.
- [ ] 1.14 [B] Keyboard steering ramps. Unplugging a controller or losing focus with a key held leaves nothing stuck on.
- [ ] 1.15 [B] Pausing adds no simulation time. Time spent paused is not caught up in a burst on resume.
- [ ] 1.16 [B] Crossing the infield and then pressing R on the far side gains nothing. Also: rocking over the line, going
      backward over it then forward, spinning on it, and a lap time taken between two steps.
- [ ] 1.18 [B] The F8 drive feeds inputs to the real simulation, as ruled in D3. The player's sliders, steering help and camera
      come back afterward, also when the drive is left or paused in the middle, and the F8 values are never saved over them.
- [ ] 1.20 [B] Bots run the shipped simulation. The run count, seeds and failure rules match the AC, and a failure prints
      its seed.
- [ ] 1.21 [B] Changing what the hook hands out does not change the game.
- [ ] 1.31 [B] Paint picked in the garage is on the car in every drive, after a quality change too.
- [ ] 1.40 I read the Verifier's numbers only.
- [ ] 1.42 [B] No swallowed error that would hide a failure.
- [ ] [B] Each AC above has a real automated test where one is possible (mandate, "Blocking").

## 4. Code

- [ ] [B] Types in `src/shared/` match the contract. Any change was ruled by the Lead.
- [ ] [B] One way only: input, simulation, state, view. The view never decides an outcome and never keeps `race`.
- [ ] [B] Every event reaches the view once, also with several steps in one frame or none.
- [ ] [B] Blending is right for rotation, for wheel angles that wrap, and across a reset.
- [ ] [B] Rapier memory is freed when a drive ends. Many drives, resets and quality changes don't grow memory.
- [ ] [B] Rapier or its data failing to load shows a clear message, not a dead Drive button.
- [ ] [B] Lost graphics while driving pauses or recovers. It doesn't run on blind.
- [ ] [B] The screens and moves in the contract hold: `goto race` from menu and from pause, `goto menu` ends the drive.
- [ ] [B] Stage 0 still holds: the build runs from a subfolder, makes no outside request, and Rapier is pinned at 0.21.0.
- [ ] [N] Nothing created every step or frame. Blocking if it causes an AC-1.40 failure.
- [ ] [N] Tuning numbers live in `config/` with units and a reason. One job per file, about 300 lines at most. No `any`, no
      leftover `console.log`. LF line endings. Commits under seat names, own files only.
- [ ] [N] Carried from stage 0: tail tank collar (N1) and the reflection generator (N2) in REVIEW-0-3. Neither blocks here.

## 5. Scope and honesty

- [ ] [B] None of: other cars, race rules, mud on the visor, tear-offs, tire wear, damage, wrecks, pits, new tracks.
- [ ] [B] Nothing built that is only in `specs/stage-1.md`.
- [ ] [B] Cuts follow the owner's order: helmet camera, tire sounds, third grip area. Never the driving feel or tuning panel.
- [ ] [B] Both builder reports name what is weak or unfinished (mandate, rule 1).
- Whether it is fun, and how it sounds to the ear, go to the owner. I don't claim either.

## 6. Pictures

1280x720, Low and High, same seed and same moment each round, through `window.__game`. The look guide's `2-grid` becomes the
start of a drive, since there is no grid. Only after the Lead gives me the machine.

`review/shots/1-<attempt>/<low|high>/`:
`1-start-screen  2-drive-start  3-mid-corner-chase  4-mid-corner-helmet  5-straight  6-wall`

Extra, Low: each paint scheme in a slide; the other turn; dirt at rest, small slide, big slide; spun backward; on the
infield; right after R; pause; Settings from pause; F2 panel; F8 report. A run of frames through one turn for camera snaps,
flicker and floating tires, which one picture can't show.

## 7. Order of work at CHECK

1. Confirm the commit and a clean checkout. Read both builder reports.
2. Rights and secrets, then code. No browser needed for either.
3. Ask the Lead for the machine. Pictures, then the look.
4. Write `review/REVIEW-1-1.md`, commit it and send the verdict to the Lead.

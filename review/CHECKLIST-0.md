# Review checklist: stage 0 (look test)

Seat: Reviewer. Written against commit a7780382d837620a5e91910dc048f4bb2a20083e, before any build existed.
Sources: the owner's stage 0 spec as quoted in the PREP order, the ACs in `PLAN.md`, `docs/CAR-CONTRACT.md`, and
the skills `look-guide`, `code-structure` and `asset-log`. No stage has passed yet, so the diff is reviewed from
the start of the repository.

Each line is marked at CHECK as OK, blocking (R), non-blocking (N) or for the owner (O), with a file:line or a
screenshot. **[B]** = blocking if it fails, with the text it breaks. **[N]** = non-blocking.

## 1. Where the ACs and the spec disagree

"Until ruled" is how I will check if the Lead gives no ruling.

| # | AC | Spec | Until ruled |
|---|---|---|---|
| D1 | AC-0.14: Low **averages** 30, slowest 1% not gated. | "Low **runs at 30** frames a second **or better**." An average of 30 allows long stretches below 30. | The Verifier gates on the AC. If a view passes on average but dips below 30, I list it under For the owner. |
| D2 | AC-0.14 and AC-0.15 cover five views and leave out **settings**. | "Low runs at 30 ... High loads and draws correctly" has no exception for a screen. | I check the look of settings on Low and High. Its frame rate is not measured by anyone. |
| D3 | AC-0.17 logs every file in **`public/`**. | "**Every asset** is logged." Art, fonts or sound can also sit in `src/` or inside code. | I check every asset in the repository and the build, wherever it sits. |
| D4 | No AC carries the rule. | "Follow skills\look-guide. Full 3D. It must not look like a template or a cheap web game." | I check it as spec text (section 4), and it can block. |
| D5 | AC-0.2 checks a build served from `/Sprint-Car-Game/`. No AC checks the published link. | "I open the **web link**" and "works from the web link's subfolder." | I check the code and config only. Someone needs to open the real link after the Lead pushes. |

### Unclear, not contradictory

| # | Question | Until ruled |
|---|---|---|
| Q1 | AC-0.3 says each device can "reach and use every control", but Drive is off. Can Drive be selected? | Either is fine if "Coming in stage 1" is always visible and pressing Drive does nothing harmful. |
| Q2 | AC-0.10 lists fewer things than the look guide's "Place" (wooden signs, haulers in the pits). | The AC-0.10 list is required. Missing signs or haulers are non-blocking. |
| Q3 | The look guide's helmet view has "small head movement". Assumption 5 says the car is still. | A still helmet camera passes. |
| Q4 | Contract: is 2.10 m "to top of wing" measured to the wing panel or to the side boards? | The highest point of `wing_top`, boards included. |

Beyond the spec, but harmless and already in the plan: the build id (AC-0.6), the test hook (AC-0.5) and the
ambience loop (assumption 2).

## 2. ACs I check

### AC-0.6 Main menu
- [ ] [B] Reads as a race program and pit board (look guide: heavy condensed lettering, off-white paper, one strong
      red, chalk or tape for changing numbers).
- [ ] [B] The track behind it is a live 3D render at night, not a picture or video.
- [ ] [B] Items in order: Drive, Garage, Track, Settings.
- [ ] [B] Drive is visibly off and shows exactly "Coming in stage 1".
- [ ] [B] The selected item is obvious in a still screenshot, by more than a faint color change.
- [ ] [B] A short build id is shown and matches the commit under review.
- [ ] [B] All text is readable at 1280x720 over the brightest and darkest parts of the shot. Nothing clipped or
      overlapping.
- [ ] [B] A loading state exists. No blank or half-drawn screen while the view loads.

### AC-0.7 Car (look; the Verifier checks parts)
- [ ] [B] Obviously a winged sprint car: tall, narrow, nose-down, huge right rear, exposed engine, roll cage, top
      wing with side boards, nose wing.
- [ ] [B] Contract parts are visible and separate: frame, hood, side panels, both wings, both bumpers, both nerf
      bars, both axles, four wheels, four tires, steering wheel, driver.
- [ ] [B] Looks right against the contract sizes: right rear bigger and set out further than left rear, all four
      tires on the ground, no axle or wheel visibly out of line.
- [ ] [B] No placeholder shapes, holes, flipped faces, clipping parts or stretched paint from any garage angle,
      including underneath, behind and close up.
- [ ] [B] Materials read as metal, rubber, paint and cloth. Not glossy plastic (look guide, "Never").
- [ ] [N] Scuffed paint and mud on the front and right side.

### AC-0.9 Paint
- [ ] [B] Three schemes, clearly different, not one design recolored. If the third is cut, the Lead has recorded it.
- [ ] [B] Switching changes the whole car, wings included, with no leftovers from the last scheme.
- [ ] [B] Every number, name and sponsor is made up. I read all lettering in the textures and search the web for
      each sponsor name, and for each number together with its colors and style.
- [ ] [B] Lettering is not mirrored, stretched or cut across panels.

### AC-0.10 Track
- [ ] [B] Present and recognizable: dirt oval, banked clay, wall, fence, bleachers, flag stand, light poles.
- [ ] [B] The banking can be seen in at least one view.
- [ ] [B] Pools of light on the clay line up with the poles, with real darkness between and behind. Baked is fine
      (assumption 4). The car is lit to match where it sits.
- [ ] [B] Clay is not flat, one color or visibly repeating: dark and shiny where wet, pale where dry, tire marks,
      loose dirt up high.
- [ ] [B] No real track name or sponsor on any sign, wall or stand.
- [ ] [N] Hand-painted signs, haulers in the pits (Q2).

### AC-0.12 Action shot
- [ ] [B] Turn view, car clearly sideways: nose toward the infield, front wheels steered right, running
      counterclockwise (assumption 3).
- [ ] [B] Dirt comes off the **right rear**, thrown back and out, and reads as clods and dust, not smoke or squares.
- [ ] [B] The car sits on the banking with contact shadow. No tire floats or sinks.
- [ ] [B] Reads as racing from the still picture alone ("so I can see what racing will feel like").

### AC-0.15 High (with the Verifier)
- [ ] [B] High draws correctly in menu, garage, grandstand, turn and helmet. Settings too (D2).
- [ ] [B] Nothing missing, black, flickering or broken on High that is right on Low.
- [ ] [B] High is visibly better than Low in the pictures.
- [ ] Speed on this laptop is not judged.

### AC-0.17 Assets
- [ ] [B] Every file in `public/` has a row in `docs/ASSETS.md`, and every row has a file.
- [ ] [B] Same check for assets outside `public/` (D3): `src/`, `config/`, inline data, generated art and sound.
- [ ] [B] Each row is complete: file, what it is, made by, tool and plan, license or proof, date.
- [ ] [B] The row came in the same commit as the file (mandate rule 12), checked with `git log`.
- [ ] [B] For every outside item, I open the license itself: allowed in a published game, allowed as a file in a
      public repository, credit given if required.
- [ ] [B] Fonts: Open Font License or equal, license text kept if it is required.
- [ ] [B] AI-made items: the tool, the plan and the right to use the result are stated.
- [ ] [B] The ambience loop is original or licensed, with its source stated.
- [ ] [B] Nothing copied from another game, real team, series, track or driver, in art, names or code.
- [ ] [N] Licenses of the npm packages that ship in the build are compatible and noted.

### AC-0.18 Honest report
- [ ] [B] Both builder reports exist and name what looks unfinished.
- [ ] [B] Every unfinished thing I find is in a report. One that is missing is a finding against AC-0.18, as well as
      any finding for the thing itself.
- [ ] [B] Anything cut follows the owner's order: third paint scheme, helmet view, bleacher detail. The car's
      quality and the lighting are never cut.

## 3. ACs the Verifier checks: what I look for in the code

- [ ] AC-0.1 [B] Versions pinned exactly as in `three-rapier-setup`, lock file committed, five npm scripts, the
      skill's folder layout with a place left for `src/core/`, no Rapier.
- [ ] AC-0.2 [B] `base: './'`, assets loaded through `import.meta.env.BASE_URL`, no path starting with `/`, no
      outside host in the code or the built files (fonts and decoders included).
- [ ] AC-0.3 [B] Presses are one-shot with repeat done by the app. Controller unplugged mid-use, window losing focus
      with a key held, and no controller at all leave nothing stuck.
- [ ] AC-0.4 [B] Saved data is checked field by field: not JSON, wrong type, volume out of 0..1 or NaN, unknown
      quality, storage blocked.
- [ ] AC-0.5 [B] The hook reads real values, not constants. Jumping rejects or ignores an unknown screen, camera or
      scheme without breaking.
- [ ] AC-0.8 [B] Zoom and angle limits hold for big inputs and long frames, so the camera cannot enter the car or
      the floor.
- [ ] AC-0.11 [B] Three cameras match the spec: grandstand, low in the middle of a turn, inside the helmet (cage,
      wing above, hands on the wheel).
- [ ] AC-0.13 [B] Quality changes without a page reload. Volume 0 is silent. Sound starts only after a press.
- [ ] AC-0.14 I read the Verifier's numbers only. See D1.
- [ ] AC-0.16 [B] No swallowed errors or silenced console that would hide a failure.
- [ ] [B] Each AC above has a real automated test where one is possible (mandate, "Blocking").

## 4. Spec rules and look guide

- [ ] [B] Full 3D. Does not look like a template or a cheap web game.
- [ ] [B] None of the look guide's "Never" list: purple or neon gradients, glossy plastic cars, clean gray asphalt,
      daylight-bright night, lens flare on everything, sparkle icons, rounded template cards, emoji, real sponsors,
      filler text.
- [ ] [B] Garage, track view and settings screens match the menu's style. No browser-default sliders or buttons.
- [ ] [B] No driving, physics or race was added (spec goal). Nothing beyond the spec and ACs.
- [ ] For each screenshot, the look guide's five questions: a sprint car race at thumbnail size; car sits on the
      ground; no flat, plastic, stretched or repeating surface; nothing floating, clipping, popping or flickering;
      holds up next to a commercial indie game, and if not, the worst thing named.

## 5. Code

- [ ] [B] `src/core/`, if present, imports no view code or three.js and never touches `window`, with a test for it.
- [ ] [B] The types in `src/shared/view.ts` match the seam in the order. Any change was ruled by the Lead.
- [ ] [B] State flows one way: app owns state and input, view draws and sends intents. The view does not save
      settings or change state itself.
- [ ] [B] `dispose()` frees geometry, materials, textures, render targets, audio, listeners and DOM. Switching
      quality, scheme or screen 50 times does not grow memory.
- [ ] [B] Failed model, texture or sound load, WebGL not available, and lost graphics context each show a clear
      message, not a hang or a blank page.
- [ ] [B] Tab hidden and brought back, very long frame, zero-size window: no bad numbers, no stuck state.
- [ ] [B] No secret, key, token or personal data in the repository or its history.
- [ ] [N] No objects created every frame in the draw loop. Blocking if it causes an AC-0.14 failure.
- [ ] [N] One job per file, about 300 lines at most, named for the job. No `any`, no leftover `console.log`.
- [ ] [N] Comments explain why a number or formula was chosen. Tests check behavior, not just that it runs.
- [ ] [N] LF line endings. Commits under seat names, own files only.

## 6. Screenshots

1280x720, Low and High, taken through `window.__game` so every round uses the same spot. These replace the look
guide's six race views for stage 0. Only after the Lead gives me the machine.

`review/shots/0-<attempt>/<low|high>/`:
`1-menu  2-garage  3-grandstand  4-turn  5-helmet  6-settings`

Extra, Low only: garage in each paint scheme; garage from behind, low and closest zoom; menu with each item selected.

## 7. Order of work at CHECK

1. Confirm the commit and a clean checkout. Read both builder reports.
2. Assets and secrets, then code. No browser needed for either.
3. Ask the Lead for the machine. Screenshots, then the look review.
4. Write `review/REVIEW-0-1.md`, commit it and send the verdict to the Lead.

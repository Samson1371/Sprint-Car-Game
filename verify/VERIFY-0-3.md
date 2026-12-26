# VERIFY stage 0, attempt 3: PASS

The fault from attempt 2 is fixed: Reload works with the mouse, the keyboard and a controller on all three failure cards, and
nothing behind "Lights out" reacts. Every other AC of mine passes again.

Commit checked: `ac825a5a9a8687d4aa820b2aa1e43ae496ee1acc`, from a new clone outside the repository, built with
`VITE_BUILD_SHA` set the way the publish workflow does it. Dec 26, 2026. By the Verifier, from my own runs only.
Every script was run again; nothing is carried over from attempt 2.

Machine: this laptop, Intel UHD Graphics 620 (Direct3D 11 through Chrome), visible window, 1280x720, served from
`/Sprint-Car-Game/` with exact letter case. Scripts are in `verify/checks/`; full output is in `verify/evidence-0-3/`.

## The fix (AC-0.3), `17-card-buttons` and `18-failed-start`

| Input | "Rained out" | "No picture" | "Lights out" | Plain text page |
|---|---|---|---|---|
| Mouse | reloads | reloads | reloads | no button on it |
| Enter; Space | reloads | reloads | reloads | reloads |
| Tab then Enter; Tab then Space | reloads | reloads | reloads | not tried, no button |
| Controller A | reloads | reloads | reloads | reloads |
| Enter or A held through the reload | once only, next press works | once only, next press works | not ordered | not ordered |

- After each reload the game started, once the cause was gone. With graphics off, the card came back, as it should.
- Behind "Lights out": from menu, garage, turn view and settings, arrows, Back, Tab and Accept changed nothing, by keyboard and
  by controller. When the picture is back the menu works, and its picked item has not moved.
- The original error is in the console after a failed download, with graphics off, and on the plain text page.

Can these scripts catch the fault? Yes:
- Script 17 on my stand-in: 0 FAIL on the good one, and all seven planted faults caught. The faults were shown on the
  "Rained out" and "Lights out" cards; the "No picture" card uses the same test code.
- Script 18 on the attempt 2 build: Enter, Space and controller A all FAIL there, and all pass here. Its first run also failed
  on this build. That was my mistake: my planted error stopped the build tool's own first line, before any game code ran.

## All my ACs

| AC | Command | Expected | Got | Result |
|---|---|---|---|---|
| 0.1 | `01-clean-build`, `15-rough-play` | Pinned versions, layout, five scripts, clean install, no Rapier in package.json, code or build | Install, typecheck, 77 of 77 tests and build all exit 0; dev and preview serve; clone stays clean | PASS |
| 0.2 | `10-views` | All files load from the subfolder, no outside host | 35 requests, all local, none missing | PASS |
| 0.3 | `11-input`, `15`, `17`, `18` | Each device alone uses every control on every screen | Menu, Garage, Track, Settings and the failure cards: yes. Switching devices works | PASS |
| 0.4 | `12-settings`, `11-input` | Kept after reload; bad data gives defaults, no error | Kept; bad and missing data handled | PASS |
| 0.5 | `10-views`, `14-frame-rate` | Hook tells the truth and jumps anywhere | Build id ac825a5; draw calls, triangles, card name and frame count match my own readings | PASS |
| 0.7 | `02-car-parts`, close-ups | Parts, names, sizes, parenting | Both rebuilt models: 149 rows, 0 FAIL | PASS (parts) |
| 0.8 | `13-garage-camera`, `11-input` | Spin and zoom with each device; never through car or floor | 73 camera places, seed 1: nearest 0.85 m from the car, lowest 0.25 m above the floor | PASS |
| 0.11 | `10-views` | Grandstand, low in turn, inside helmet | Three different views; turn camera 0.61 m up; helmet camera at the driver's head | PASS |
| 0.13 | `10-views`, `12-settings`, `16-failed-loads` | Quality changes the picture; volume changes a sound | 25 to 46% of pixels change; sound level 0.130 full, 0.038 half, silent at 0; a failed High goes back to Low | PASS |
| 0.14 | `14-frame-rate` | 30 or better, never under 30 for 3 s | See below | PASS |
| 0.15 | `10-views`, `15-rough-play`, pictures | High loads and draws in six views | All six drawn and looked at; starting with High saved also works | PASS |
| 0.16 | every browser script | No errors or failed requests | None in any normal run | PASS |
| 0.25 | `02`, `04-top-wing`, `10-views` | 22 degrees, 2.40 m, braces, clearances, helmet view | See below | PASS (sizes, helmet view) |

`03-assets` (91 rows, 0 FAIL) checks that files have rows in docs/ASSETS.md. AC-0.17 itself is the Reviewer's.

## Low frame rate (AC-0.14)

20 s per view after 5 s warm-up, three rounds, other seats idle, plugged in, no stray input. All 18 runs average 60, the
screen's limit. Slowest 1%: 59.1 to 59.5. Longest frame: 17.2 ms. Time under 30: 0 s. Card: Intel UHD Graphics 620.
A separate run confirmed that every frame is really drawn, at the full 1280x720, in about 8 to 12 ms of graphics chip time.

High, one round of 20 s per view, not judged, for the owner's information:

| View | Average | Slowest 1% | Longest frame | Triangles |
|---|---|---|---|---|
| Menu | 52.0 | 29.8 | 33.6 ms | 535,690 |
| Garage | 59.6 | 35.9 | 33.5 ms | 107,350 |
| Grandstand | 57.2 | 29.9 | 33.5 ms | 664,038 |
| Turn | 45.9 | 29.8 | 33.6 ms | 535,690 |
| Helmet | 40.0 | 29.7 | 33.8 ms | 517,900 |
| Settings | 58.5 | 30.0 | 33.5 ms | 664,038 |

Low at 1920x1080 ran at 60 in garage, turn and helmet over 3 s.

## Top wing (AC-0.25), both models

- Highest point 2.400 m. Both side boards at 22.0 degrees.
- Four straight braces a side. Upper ends on the board, 0.041 to 0.043 m below its top edge.
- `04-top-wing`: 36 rows per model, 0 FAIL, covering joints, slider and clearance to cage and driver.
- Helmet view above level, straight ahead: 17.9 degrees on Low, 17.5 on High. The limit is 5. Same as attempt 2.

## Failed loads

- Each model file the start needs, blocked in turn: styled card, real cause, never blank, never stuck.
- WebGL off: styled card that names the graphics.
- High's model, then a High picture file, blocked: two tries, back to Low, "High didn't download. You're still on Low." in
  Settings, Low still draws, and High works once the file is back.
- Start with High saved and its model blocked: two tries, then the game starts on Low.
- Graphics lost while playing, Low and High: a card, then the same picture comes back, no errors.

## Rough play

220 mixed presses (seed 1), focus lost with a key held, a drag let go outside the window, eight quality flips, a start with
High saved. No errors, nothing stuck. Script memory stayed at or under 69 MB. No driving this stage, so no bots and no laps.

## Seen, not blocking

- The plain text page is one line of small plain type in the top left corner. It doesn't say that Enter, Space or A reloads,
  and there is nothing to click, so a mouse player uses the browser's own reload button. It only shows if the menus
  themselves can't be built, which I had to force.

## Can't judge here

- A real controller. Mine was simulated and visible from the start. The Developer expects a real one may need two presses of A
  on a start-up failure card; the Lead accepted that.
- Whether a failed quality change really frees its graphics memory. I checked that Low comes back and draws.
- Whether the sound is pleasant and loud enough. I measured the signal, not the speakers.
- With a controller only, Chrome keeps the sound off until a key or click. A known limit, measured again.
- High speed on the owner's other PC.
- AC-0.6, 0.9, 0.10, 0.12, 0.17 to 0.19 and 0.21 to 0.24 are the Reviewer's. AC-0.20 comes after the push.

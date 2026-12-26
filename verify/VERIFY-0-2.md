# VERIFY stage 0, attempt 2: FAIL

One fault, AC-0.3: the Reload button on the three failure cards works with a mouse only. Everything else passes.

Commit checked: `8a3612e7adc7198f5fa565cf5225780452663d6d`, from a new clone outside the repository, built with
`VITE_BUILD_SHA` set the way the publish workflow does it. Dec 26, 2026. By the Verifier, from my own runs only.
Every script was run again; nothing is carried over from attempt 1.

Machine: this laptop, Intel UHD Graphics 620 (Direct3D 11 through Chrome), visible window, 1280x720, served from
`/Sprint-Car-Game/` with exact letter case. Scripts are in `verify/checks/`; full output is in `verify/evidence-0-2/`.

## The fault

AC-0.3: "Mouse, keyboard and a standard controller can each, alone, reach and use every control on every screen, and go back."

| Card | Mouse | Keyboard: Enter; Tab, Enter; Tab, Space | Controller A |
|---|---|---|---|
| "Rained out" (a file did not download) | reloads | nothing happens | nothing happens |
| "Lights out" (graphics lost while playing) | not tried | nothing happens | nothing happens |
| "No picture" (WebGL off) | reloads | nothing happens | nothing happens |

On the first two cards I also tried Down then Enter, and Tab twice then Enter: nothing happens.
RELOAD is drawn in red like a picked item, so Enter looks as if it should work. The button is taken out of the Tab order
(its tab index is -1), and focus stays on the page. The cards are new since attempt 1.

To see it: block `models/track.glb` in Chrome's developer tools, reload, then press Enter or Tab and Enter.
Expected: the page reloads. Got: nothing. Output: `reload.txt`, `reload2.txt`, `hands-lost.txt`.

This rests on reading a failure card as a "screen". It is not one of the four screens in the spec's list. If the Lead rules
that AC-0.3 does not cover these cards, nothing else here fails.

## All my ACs

| AC | Command | Expected | Got | Result |
|---|---|---|---|---|
| 0.1 | `01-clean-build`, `15-rough-play` | Pinned versions, layout, five scripts, clean install, no Rapier in package.json, code or build | Install, typecheck, 69 of 69 tests and build all exit 0; dev and preview serve; clone stays clean | PASS |
| 0.2 | `10-views` | All files load from the subfolder, no outside host | 35 requests, all local, none missing | PASS |
| 0.3 | `11-input`, `15-rough-play`, failure cards by hand | Each device alone uses every control on every screen | Menu, Garage, Track and Settings: yes. Failure cards: mouse only | **FAIL** |
| 0.4 | `12-settings`, `11-input` | Kept after reload; bad data gives defaults, no error | Kept; 21 kinds of bad data and missing data handled | PASS |
| 0.5 | `10-views`, `14-frame-rate` | Hook tells the truth and jumps anywhere | Build id 8a3612e; draw calls, triangles, card name and frame count match my own readings | PASS |
| 0.7 | `02-car-parts`, close-ups | Parts, names, sizes, parenting | Both models: 149 rows, 0 FAIL | PASS (parts) |
| 0.8 | `13-garage-camera`, `11-input` | Spin and zoom with each device; never through car or floor | 73 camera places, seed 1: nearest 0.84 m from the car, lowest 0.25 m above the floor | PASS |
| 0.11 | `10-views` | Grandstand, low in turn, inside helmet | Three different views; turn camera 0.61 m up; helmet camera at the driver's head | PASS |
| 0.13 | `10-views`, `12-settings`, `16-failed-loads` | Quality changes the picture; volume changes a sound | 28 to 44% of pixels change; sound level 0.130 full, 0.037 half, silent at 0; a failed High goes back to Low | PASS |
| 0.14 | `14-frame-rate` | 30 or better, never under 30 for 3 s | See below | PASS |
| 0.15 | `10-views`, `15-rough-play`, pictures | High loads and draws in six views | All six drawn and looked at; starting with High saved also works | PASS |
| 0.16 | every browser script | No errors or failed requests | None in any normal run | PASS |
| 0.25 | `02`, `04-top-wing`, `10-views` | 22 degrees, 2.40 m, braces, clearances, helmet view | See below | PASS (sizes, helmet view) |

## Low frame rate (AC-0.14)

20 s per view after 5 s warm-up, three rounds, other seats idle, plugged in, no stray input. All 18 runs average 60, the
screen's limit. Slowest 1%: 59.0 to 59.4. Longest frame: 17.2 ms. Time under 30: 0 s. Card: Intel UHD Graphics 620.
A separate run confirmed that every frame is really drawn, at the full 1280x720, in about 8 to 12 ms of graphics chip time.
The Reviewer reported a short command run too early. It fell during my clean build, before this test began.

High, one round of 20 s per view, not judged, for the owner's information:

| View | Average | Slowest 1% | Longest frame | Triangles |
|---|---|---|---|---|
| Menu | 51.9 | 29.8 | 33.7 ms | 535,150 |
| Garage | 59.4 | 30.0 | 33.5 ms | 106,810 |
| Grandstand | 57.4 | 29.9 | 33.4 ms | 663,498 |
| Turn | 45.5 | 29.8 | 33.7 ms | 535,150 |
| Helmet | 39.9 | 29.7 | 33.7 ms | 517,360 |
| Settings | 58.8 | 29.9 | 33.5 ms | 663,498 |

Low at 1920x1080 ran at 60 in garage, turn and helmet over 3 s.

## Top wing (AC-0.25), both models

- Highest point 2.400 m. Both side boards at 22.0 degrees.
- Four straight braces a side. Lower ends on the top skin; upper ends on the board, 0.041 to 0.043 m below its top edge.
- Every rod, rail, brace and tab is joined to the wing. Slider posts and cylinder meet it.
- Nothing cuts into the cage, driver, steering wheel or hood.
- Helmet view above level, straight ahead: 17.9 degrees on Low, 17.5 on High. The limit is 5, and the Lead wants to hear
  under 15. The Artist reported 19.5 and 19. The pictures show the way ahead clear.

## Failed loads

`16-failed-loads` ran on my stand-in first: 0 FAIL on the good one, and all seven planted faults caught.

- Each model file the start needs, blocked in turn: styled card, real cause, never blank, never stuck.
- WebGL off: styled card that names the graphics.
- High's model, then a High picture file, blocked: two tries, back to Low, "High didn't download. You're still on Low." in
  Settings, Low still draws, and High works once the file is back. The two tries are about 0.1 s apart.
- Start with High saved and its model blocked: two tries, then the game starts on Low.
- Graphics lost while playing, Low and High: a card, then the same picture comes back, no errors.

## Rough play

220 mixed presses (seed 1), focus lost with a key held, a drag let go outside the window, eight quality flips, a start with
High saved. No errors, nothing stuck, script memory steady at 68 to 71 MB. No driving this stage, so no bots and no laps.

## Seen, not blocking

- While "Lights out" is up, the hidden menu still takes keys: Down then Enter moved the game from Menu to Track behind it.
- The three things I saw in attempt 1 look fixed: the rear bars and the rods by the hood end on something, and the flag stand
  has footings.

## Can't judge here

- A real controller. Mine was simulated.
- Whether the sound is pleasant and loud enough. I measured the signal, not the speakers.
- With a controller only, Chrome keeps the sound off until a key or click. Measured again on this build; a known limit.
- High speed on the owner's other PC.
- AC-0.6, 0.9, 0.10, 0.12, 0.17 to 0.19 and 0.21 to 0.24 are the Reviewer's. AC-0.20 comes after the push.
- `17-card-buttons.mjs` is new and has not been run as a file. The same steps were run by hand-written scripts for this report.

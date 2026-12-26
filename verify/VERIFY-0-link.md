# VERIFY stage 0, AC-0.20, the published link: PASS

Link: https://samson1371.github.io/Sprint-Car-Game/   Commit: `ac825a5a9a8687d4aa820b2aa1e43ae496ee1acc`
Dec 26, 2026, by the Verifier, in installed Chrome with a visible window at 1280x720. Evidence: `verify/evidence-0-link/`.

AC-0.20: "After the push to `main`, the published link loads, shows the checked build id, and has no console errors."

| Check | Got | Result |
|---|---|---|
| `main` and the tag `stage-0-ready` on GitHub | Both at ac825a5 | PASS |
| Published files against the build I checked | All 40 files identical (SHA-256) | PASS |
| The link loads | Three visits by hand and one by script, each with an empty cache | PASS |
| Build id on the menu | "Build ac825a5" | PASS |
| Six views, Low and High | All twelve drawn; by script and by hand; pictures opened | PASS |
| Console errors, page errors, failed requests, warnings | None | PASS |
| Requests to any other host | None | PASS |

`20-web-link.mjs --sha=ac825a5...`: 17 rows, 0 FAIL. By hand I used only clicks, a drag, Esc, Down and Enter: spin the car,
change paint, all three track views, change to High, reload. High was kept after the reload.

First load, empty cache, until the menu is ready: 3.4 s in the first visit (8.8 MB), then 4.1, 2.0 and 1.6 s. Changing to High
took 1.8 s more. That is on this laptop's connection; a slower one takes longer.

The frame rate was not measured again, as ordered.

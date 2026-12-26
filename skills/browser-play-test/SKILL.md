---
name: browser-play-test
description: Play and check the game in a real browser with Playwright on Windows. Use for screen, input and console checks.
---

# Browser play test

Run on Windows, not inside Ubuntu, so the browser uses the real graphics chip.

1. Build, then serve the build (`npm run preview`). Test the build, not the dev server.
2. Launch installed Chrome with a visible window: Playwright `channel: 'chrome'`, `headless: false`,
   1280x720.
3. Record console errors, page errors and failed requests from the first moment. Any of them is a FAIL.
4. Drive with held keys (`keyboard.down` / `keyboard.up`), not taps.
5. For a controller, replace `navigator.getGamepads` in an init script with a pretend standard one and
   move its sticks and triggers.
6. Check: start screen, drive, pause, resume, reset, both cameras, settings kept after reload, window
   resize, lost focus, quit to start.
7. Wait on game state, not fixed delays. The spec defines `window.__game` for reading state in tests.
8. Take the standard screenshots from the look guide and **open them**. A black picture passes a lot of
   scripts.
9. Serve it once from a subfolder, the way GitHub Pages does, and confirm everything loads.

Stop the server and browser you started by their exact PIDs.

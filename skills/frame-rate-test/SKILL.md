---
name: frame-rate-test
description: Measure frame rate honestly on the laptop and read the owner's test lap reports. Use for any performance check.
---

# Frame rate test

**Before measuring**
1. The Lead has granted you the machine and every other seat is idle.
2. The laptop is plugged in. Save a list of the top processes by CPU as evidence.
3. The browser window is visible and in front.
4. Read the graphics card name the browser reports. If it says **SwiftShader**, **llvmpipe** or
   **Microsoft Basic Render**, the browser is using software graphics. Stop: that number means nothing.

**Measure**
- Use the built-in test lap on Low at 1280x720. Throw away the first run, then do three more.
- Report the average, the **slowest 1%**, and the longest single frame. Use the middle run of the three.
- If the three runs differ by more than 10%, something else was running. Find it and start over.

**If it's too slow,** say where the time goes: drawing (try half resolution; if it speeds up a lot, it's
the graphics chip) or game code (same speed at half resolution). Give draw calls and triangles too.

**High** can't be judged here. Use the report the owner pastes from the gaming PC, with its card name.

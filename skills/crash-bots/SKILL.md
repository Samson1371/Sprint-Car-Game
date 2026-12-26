---
name: crash-bots
description: Run seeded bots without a screen to find stuck cars, bad numbers and broken physics. Use for stability checks.
---

# Crash bots

Bots drive `src/core/` straight from Node, with no browser, much faster than real time.

| Bot | What it does |
|---|---|
| Clean | Follows the racing line. Gives lap time and slide angle |
| Wild | Random held inputs, changed every 0.2 to 1.5 s |
| Wall | Full throttle into the wall at many angles and speeds |
| Backwards | Wrong way, reverse, donuts |
| Idle | No input at all |

**Fail a run if:** any position or speed is not a real number; a car goes below the ground or outside the
world; speed passes the spec's cap; a car shakes in place at rest; a car stays stuck after a reset; or the
same seed gives a different result twice.

- Give every run a seed. Print the seed, step and reason for each failure so one command replays it.
- Run a small batch first, then the spec's full count.
- Report the worst cases too: highest jump, longest time upside down, biggest hit.
- Bots prove it doesn't break. They don't prove it's fun. Don't claim that.

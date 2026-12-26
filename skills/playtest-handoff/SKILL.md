---
name: playtest-handoff
description: Hand a checked build to the owner and turn his notes into orders. Use after both checks pass and whenever the owner replies.
---

# Playtest handoff

The owner usually plays on Saturday on a gaming PC, from the web link. He has little time, so make
every minute count.

**Before posting READY TO PLAY**
- `main` has been pushed and the GitHub Actions run finished green.
- The web link loads and the start screen shows the same short commit as the tag.

**Ask well**
- Give 3 to 5 things to do, in order, each under two minutes.
- Ask about feel in his words: "Does the back step out when you want it to?"
- Leave out internal terms like AC, FIX and delta time.

**Turn notes into orders**
| He says | Do |
|---|---|
| A clear problem ("it flips on the wall") | FIX with his words, plus the seed or steps if known |
| A feeling ("too floaty") | FIX to the Developer: his words, 2 or 3 likely settings, before and after values |
| A tuning file he exported | Commit it as the new default and say what changed |
| A new idea | Later-stage list in `STATUS.md`, unless he says it's needed now |
| A pit or racing fact | RULING to all seats, and ask for it to be added to `sprint-car-handling` |

Quote him word for word in `docs/PLAYTESTS.md`. He's the only expert in the room on real sprint cars.

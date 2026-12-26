---
name: code-structure
description: Structure and quality checklist for the game code. Use when writing or reviewing code.
---

# Code structure

Judges score architecture and code. A stranger should find any feature in a minute.

**Boundaries**
- `core` imports only `shared`, `config` and Rapier. `view` imports `shared`, never `core` internals.
  `app` wires them together. A test fails if `core` imports three.js or touches `window`.
- Data goes one way: input -> core -> state -> view. Events (hit, tire blown, lap) go out as a list.
- The view never decides an outcome.

**Files**
- One job per file, named for that job (`tireForces.ts`, not `utils.ts`). Past about 300 lines, split.
- Race and car situations are named states with allowed moves between them, not piles of true/false.
- Settings come from `config/`, checked when loaded, with a clear error for a bad value.

**Check for**
- Objects created every frame in hot loops (causes stutter)
- Listeners, sounds or GPU memory not released on restart
- Division by zero and square roots of negatives in force math
- `any`, swallowed errors, leftover `console.log`
- Comments that explain why a formula or number was chosen
- Tests that check behavior ("lifting mid-corner raises slide angle"), not just "it runs"

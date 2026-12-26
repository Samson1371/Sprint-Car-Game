---
name: wreck-and-damage
description: Contact, breakable parts, flips, tire failure and repairs. Use only when the current stage spec asks for damage, wrecks or repairs.
---

# Wrecks and damage

- Every breakable part has its own body or joint, a **strength**, and three states: good, bent, gone.
  Part names come from the car contract.
- Measure each hit by the change in momentum at the contact, not by speed alone. Hits below a floor do
  nothing, so rubbing is just racing.
- **Bent** changes how the car drives (less wing force, dragging wheel). **Gone** removes the part's
  force and drops the piece on the track as a loose body.
- Open wheels hook. Let tires touch tires with real grip so cars climb over each other. Cap the upward
  push so nobody gets launched into orbit.
- Tires wear from slip x load x surface. Warn before failure: vibration, a pull to one side, a radio
  call. Never blow a tire with no warning, except from a hard hit.
- Loose pieces: limit the count, put them to sleep when still, and clear them during a stoppage.
- A car counts as wrecked when it is upside down, or can't move for a few seconds. Decide with
  timers in the simulation, not the view.
- Wrecks are serious. No gore and no injured driver: he climbs out.

**Safety net:** cap linear and spin speed, check for bad numbers every step, and return any car that
leaves the world to the last good spot, with a log line and the seed.

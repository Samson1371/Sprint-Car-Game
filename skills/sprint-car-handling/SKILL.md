---
name: sprint-car-handling
description: How a winged sprint car behaves on dirt and how to model it. Use for any work on driving feel, tires, wings, tuning or rival drivers.
---

# Sprint car handling

**The owner's word beats this page.** He works in the pits with a real team. Numbers below are
starting points from general knowledge, not measurements. Tune from here.

## The car (starting values)

| Thing | Start with |
|---|---|
| Weight with driver | 640 kg |
| Wheelbase | 2.2 m |
| Power | about 670 kW (900 hp), instant response |
| Gears, clutch, starter | None. Direct drive; a truck pushes it off |
| Rear axle | Solid, both rear wheels turn together |
| Tires | Right rear much bigger than left rear, so the car wants to turn left |
| Top wing | About 1.5 x 1.5 m, tilted, with tall side boards |
| Front wing | About 0.9 x 0.6 m |
| Direction | Counterclockwise, left turns only |

## How it should drive

1. **Entry:** lift or brake and turn in. Weight comes off the back, the rear steps out to the right.
2. **Middle:** the car is sideways and the driver steers right to hold it. **The throttle steers it:**
   more gas brings the back around, less gas straightens it out.
3. **Exit:** feed in the gas, the car sits on the right rear and the left front gets light or lifts.
4. **Straight & speed:** wing grip builds with speed, so more speed makes the car more planted.
5. **Full throttle & steering:** winged sprint cars do not spin out at full throttle, even at 0% steering help.
   Holding full gas and left through a corner produces a steady slide and drives off straight on tacky, loose, or
   slick dirt (sliding wider and spinning tires more on slick). Too much steering makes the front push wide instead of
   whipping the rear around.
6. **Mistakes:** spins come from real mistakes — chopping the gas or braking hard mid-corner, hitting the wall or
   another car, or throwing it in far too fast. Catching the wall with the right rear can climb and flip it.

## Model

- One body plus four wheel contacts by ray cast. Work out tire force per wheel yourself; don't rely on
  a ready-made road-car vehicle controller, which fights big slides.
- Force along and across the tire share one grip budget. On dirt, grip peaks at a **bigger slip angle**
  than on pavement and falls off **gently**. That gentle fall-off is what makes a long slide holdable.
- Grip = load x surface grip x tire state. Load has to move with braking, throttle and cornering.
- Lock the rear wheels to one axle speed. Stagger comes from different rear radii.
- Wing force grows with the square of speed, drops with yaw angle, and acts at the wing's position.
- Steering slows as speed rises. Add light self-centering into the slide for keyboard and
  controller, set by a `steeringHelp` value from 0 to 1.

## Tune in this order

1. Straight-line stability  2. Corner entry  3. Holding the slide  4. Exit drive  5. Wall contact

Change one value at a time. Log the bot's lap time and slide angle before and after.

## Owner's notes

- Real weight, power, engine sound, stagger and tire facts: Part B of `docs/REAL-CAR-SPECS.md`. Where Part B and
  this skill disagree, Part B wins.

(The Lead adds his words here after each playtest.)

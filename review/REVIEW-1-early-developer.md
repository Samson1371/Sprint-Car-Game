# Early review: the Developer's last commits

To: the Lead. Task #9. This is an early review, not a CHECK and not a pass.
Range: 0c0a0a7..bf4c1f3, read from git. No game, build, test or bot was run, so nothing here says that the tests pass or how the car feels.
Ruling applied: splitting `car.ts` waits for a later stage.

## Blocking

**R1. The bots excuse cars that AC-1.20 calls stuck. Owner: Developer. `tests/bots/bots.ts:17-20` and `:37`.**
- AC-1.20: "No stuck cars ... A car is stuck if it breaks AC-1.12's rule, or doesn't drive away after R." AC-1.12: "after a hit at less than
  45 degrees to the wall (L) it drives off on gas and steering, without R. Only a nose-in stop may need R."
- **On the infield, almost any stop is excused.** Line 19 asks only whether the nose is more than 1 m onto the grass. It never asks if
  anything is in front of the car. With the car's middle 3 m or more onto the grass, it excuses every heading: sideways, tail against a truck, or
  stuck in open grass.
- **At the wall, the hit angle is never looked at.** A car that hits at 20 degrees, turns nose-in and stays there passes, though AC-1.12 says it
  must drive off. Line 37 also excuses a car that was nose-in only before or only after its 12 seconds of trying.
- Expected: R is excused only with the nose against something solid, and at the wall only after a hit of 45 degrees or more.
- The Verifier's own bots are stricter on the infield: a solid thing must be close and in front (`verify/checks/32-bots.mjs`, `nosedIn`). They don't
  look at the hit angle either, but `31-ground-wall.mjs` does, over at least 25 hits. So trust those two for the CHECK, and not `npm run bots`.
- This is a fault in the test. I have no sign that a car really gets stuck.

## 1. F8 while High loads (AC-1.18), eb6287e: R1 of #7 is closed

- The car stands still and nothing is timed until the picture on screen has the picked quality. The long frame of the switch falls before the
  timing starts. The report names the quality that was drawn.
- Esc works during the wait. If High fails, the setting goes back to Low and the lap starts by itself. Tests cover all of this. See N2.

## 2. A light touch hiding a harder hit, f37b8c8: settled in the game code, not yet in the sound

The race state now reports a hit at once if it is over 1.5 times as fast as the last one, with a test. The player still can't hear it if it comes within
0.12 s. See N1.

## 3. Steering help and keys, 86a7040, ba34987, 5182b49: nothing found

- **Help at 0:** still the player alone. Every help term is multiplied by the help value, for steering and for gas, and no commit in the range touched
  those formulas. Only help's own numbers changed.
- **Steering speed slider (AC-1.17):** now moves the keys both ways. At 1 the keys behave as before. The test measures the front wheels, turning in and
  straightening.
- **Lift (AC-1.3):** the closed engine now holds back fully from about 12 m/s instead of 16, through the axle only. No hidden push on the car.
- **Loose dirt (AC-1.11):** 1.07 against 1.16 in the middle and 1.38 at the bottom. Three clear steps.

## 4. Marker tires (AC-1.10, 1.12), dae92f3: the car still can't drive through them

Only the friction changed, 0.3 to 0.05. The solid shapes, the push-back and the check for fast cars are the same. By friction alone, a corner now holds only
within about 3 degrees of square on, not 17. It applies to the trucks and barrels too. The outside wall has its own friction and is untouched.

## 5. Tests against PLAN.md, bf4c1f3

| AC | Limit in PLAN.md | In the test | Verdict |
|---|---|---|---|
| 1.2 | 646 kg, about 900 hp, one axle, no gears, 11 in, wings, same result | Within 2%, 870 to 930 hp, all the others measured on a driving car or its sizes | Good |
| 1.3 | More slide on a lift, same speed and steering | At 16, 20 and 24 m/s, by at least 1 degree | Good |
| 1.4 | More gas grows the angle within 0.5 s, less shrinks it | Compared with keeping the gas the same, not with the angle at the start | Looser, N3 |
| 1.5 | Front wheels right of center mid-turn | Average of every pass over 20 laps | Good |
| 1.6 | 1.3 times at 40 m/s, or at top speed | 1.3 times at 32 m/s, where the wings help less | Stricter |
| 1.7 | Spins from 8 m/s or less, on default and at help 0 | Default: 3, 5.5 and 7.8 m/s. Help 0: 5.5 and 7.8 | Good |
| 1.8 | Full lap in 60 s, 10 of 10, keys only, 0.25 s late | The same | Good |
| 1.9 | Works at once, kept after a reload | Changed mid-drive; saving is in `settings.test.ts` | Good |
| 1.19 | 20 laps, no spin or hit, 12 to 35 degrees in every turn | The same, on every pass | Good, N4 |
| 1.20 | 120 wild and 80 wall, 60 s | Counts and length right, stuck rule too loose | **R1** |

## Notes

- **N1 (Artist). `src/view/audio/wall.ts:14` and `:45`.** The wall sound ignores any hit for 0.12 s after the last one, however hard. My example in #8 had the
  second hit less than 0.1 s later, so it is still silent. The sound needs the same "clearly harder" rule.
- **N2 (Developer). `src/app/raceScreen.ts:167`.** Pick High, change back to Low before it has loaded, then press F8. The lap starts at once, as Low is on
  screen, while High is still loading behind it and can slow some timed frames. The quality in the report is right. Rare.
- **N3 (Lead to rule). AC-1.4, `tests/drivers.test.ts:99`.** If the slide is fading anyway, "more gas" can pass while the angle shrinks. The Verifier's check
  compares the same way, but also prints the count read word for word. Read that line at the CHECK.
- **N4 (Developer). `tests/drivers.test.ts:49`.** A lap that doesn't count would still be added, with the time of the lap before. Count only laps
  the game counted.
- **N5 (Developer).** No test in `npm test` drives at the infield's solid things (AC-1.10), and dae92f3 changed how they behave. The Verifier's
  `31-ground-wall.mjs` drives at every one, so it doesn't block. It has to run on the final commit.

## Left for my CHECK

The game moving on Low and High, my own pictures, F8 with High really loading, rights on the final commit, and whatever changes after bf4c1f3.

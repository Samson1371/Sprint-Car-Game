# Review checklist: stage 1, round 1 of the owner's fixes

Seat: Reviewer. Written 2026-12-27 against 175082b, before any round 1 commit. Rulings added the same day. The game code there is the same as 257ab01.
Sources: the owner's message of 2026-12-27 (`docs/PLAYTESTS.md`), the ACs in `PLAN.md`, `docs/CAR-CONTRACT.md`.
Round 2 is closed: anything about it is a note. `CHECKLIST-1.md` still holds for the rest of stage 1.

**[B]** = blocking if it fails. **[N]** = non-blocking.

## 1. Rulings

I raised five questions on task #4. The Lead ruled there and in `PLAN.md` at 7cc1821 (assumptions 10, 13, 14):

| # | Question | Ruling |
|---|---|---|
| Q1 | AC-1.7 at help 0 against AC-1.55: with the new hub and rear grip, 7.8 m/s no longer spins (table A) | **Open point, not a finding.** `car.test.ts:188` is not edited for now. A spin that starts with a hit on the wall doesn't count. The Lead rules when he has the highest speed that spins before any touch, on 257ab01 and on the tuned car |
| Q2 | AC-1.8 against AC-1.52 and 1.55 (table B) | The AC-1.8 test stays. The Developer begins at 0.30 and tunes how the keys build up |
| Q3 | Hold the nose or the direction of travel? (table C) | Direction of travel. From a stop, the way the car stands. The nose still has to stay within 2 degrees |
| Q4 | "Full steering" in AC-1.48 | 0.75 rad, both ways |
| Q5 | `raceInput.test.ts:72` and the `KeyRamp` call | The call may change. Its numbers and conditions may not |

## 2. Rules that cut across the round

### Front wheels only, no hidden forces, no fixed trim
- [ ] [B] Every new number from the help ends in the front wheel angle (`car.ts:167`, used at `car.ts:218`) or in less gas
      (`car.ts:170`). Nothing new reaches `force`, `torque`, `addForce`, `setAngvel`, `setLinvel`, grip, load, spin or engine torque.
- [ ] [B] `helpWithGas` never returns more than the pedal.
- [ ] [B] `steering.trim` (`config/car.ts:129`) stays 0. It is added at `steering.ts:38` even at help 0.
- [ ] [B] `body.center.x` and `steering.trim` are the same as on 257ab01 (Lead's ruling).
- [ ] [B] No trim under another name: `body.center.x` (`config/car.ts:14`), tire radius, a left/right grip difference, a start
      value or a constant in the new help. The center of mass is where the last balance fix was made (comment, lines 10 to 13).
- [ ] [B] The hold reads the car's own motion. It doesn't read the track's direction, the line or the wall. That would drive for him.
- [ ] [B] `config/car.ts` `wings`, `wings.ts` and `pushAir` are the same as on 257ab01.
- [ ] [B] The help's comments tell the truth. `config/help.ts:2` and `steering.ts:21` describe what it does today.

### Tests
- [ ] [B] `git diff 257ab01 -- tests vitest.bots.config.ts vite.config.ts`, line by line. Only `car.test.ts:179` (spins on default
      settings) may be replaced. The `KeyRamp` call in `raceInput.test.ts` may change, but not its numbers or conditions (Q5). No other number, seed, speed, start place, timeout or condition is easier. No `skip` or `only`.
- [ ] [B] The helpers the tests lean on are not easier either: `tests/support`, `tests/bots`, `config/drivers.ts`, `src/core/drivers`.
- [ ] [B] The new AC-1.7 test uses keys, help 80%, all five speeds, and starts where 1.5 s of left and gas touches nothing.
      A spin that only just hasn't reached 90 degrees at 1.5 s is a finding.
- [ ] [B] New tests exist for AC-1.50, 1.51 (held, tapped, after R with each key held before), 1.52, 1.53 and 1.54.

### Left over state
- [ ] [B] R clears the ramp, the press timer, the last key, the held direction and anything the help has added up. A key held
      through R starts as a new press (assumption 11).
- [ ] [B] The same after a recovery by itself (`simulation.ts:80`), which goes through `putBack()` and not `reset()`.
- [ ] [B] A new drive, F8 and going back to the paused drive start or carry on clean.
- [ ] [B] Key let go during pause, and window losing focus with a key held: no pull after resume.
- [ ] [B] Keys to controller and back, and both at once: no jump, no stuck hold. A stick at rest inside the dead zone counts as no key.
- [ ] [B] Left and right held together: a stated, sensible result.
- [ ] [B] Same seed and inputs still give the same drive.

### Does it fight the player?
- [ ] [B] A tap left and a tap right both move the car the way they point, from a crawl to 27 m/s, on the banking.
- [ ] [B] Catching a slide keeps today's rates all the way: 6 back to center, then 3.4 the other way. 4.5 is for normal
      driving only (assumption 13).
- [ ] [B] Letting go in a slide settles as before (table D). The hold does not hold the slide angle or stop the turn dead.
- [ ] [B] The hold gives up after a hit, a spin or rolling backward, and does not steer back to the direction from before.
- [ ] [B] Help 0: steering and pedal reach the car untouched. Any key ramp change that also acts at help 0 is named in the report.
- [ ] [B] Works at 1%, 40% and 100% help and at both ends of the Steering speed, Steering reach and Front grip sliders: no shaking.

## 3. ACs

### AC-1.7 The help never turns itself off
- [ ] [B] The shut-off is gone, with its settings (`spinBelow`, `jab`, `letGo`, `heldSteer`, `heldGas`, `otherWay`) and comments.
- [ ] [B] Nothing else switches it off while driving forward. Today `slideCatch.ts:24` also fades it out below 2 m/s, for the
      steering and the gas. If a fade stays, the report says why.
- [ ] At help 0 the spin comes from the gas, not from the wall. Open until the Lead rules (Q1, assumption 14).

### AC-1.47 Mud cover
- [ ] [B] Closes the back of `wheel_rl`, on the side facing the frame, in both `car.glb` and `car-low.glb`. The other wheels have none.
- [ ] [B] Seen from the frame side and from behind it is a solid face, not a see-through back of a one-sided surface.
- [ ] [B] Thin, round, bare aluminum that matches the other metal. Inside the rim, clear of the axle, shock and torsion arm.
- [ ] [B] No flicker against the rim's back lip (`wheels.py:20`) or the hub (`wheels.py:30`), also while the wheel turns.

### AC-1.48 Nose wing
- [ ] [B] 28 to 32 degrees along the side boards, front edge low, in both models.
- [ ] [B] Clear of both front tires at 0.75 rad either way, with either wheel up by as much as 0.13 m (assumption 15). A touch
      in harder landings is a known limit: the Artist's report has to name it.
- [ ] [B] The arched lower edge of the side boards is allowed. I judge how it looks: a clean, even curve with its edge trim, like
      cut sheet metal, the same on both sides, lettering not cut off or stretched.
- [ ] [B] Contract limits still hold: 0.91 x 0.61 m, boards 0.66 x 0.30 m, at most 0.025 m past the front edge, front edge at most
      0.51 m ahead of the axle's front and 0.025 m behind the bumper's front.
- [ ] [B] Mounts still meet the wing and the frame, at a believable length and angle, with no gap or rod through the foil. The axle, shocks and steering arms can still be seen (owner, 2026-12-25).
- [ ] [B] Helmet view, Low and High: hides clay no farther out than about 6.6 m. The track beyond, the wall and the turn stay
      open. The wing sits no higher than in the pictures the Lead accepted on task #2 (assumption 15).
- [ ] [B] `config/car.ts` `wings.front` is unchanged.

### AC-1.49 Marker tires
- [ ] [B] Round outline and round shoulders from about 2 m, Low and High, black ones and white ones.
- [ ] [B] Size and place as in the contract, and `config/track.ts` unchanged. `heights.json` still matches the track model.
- [ ] [B] The baked light on them and round them is right after the new build. Nothing else on the track changed.

### AC-1.51 Straight on the gas (code)
- [ ] [B] Holds the direction of travel (Q3) and works from a standstill, where there is no direction yet.
- [ ] [B] The nose stays within 2 degrees while it does.
- [ ] [B] Works both ways. With the new hub and rear grip the first kick goes left, not right (table C).
- [ ] [B] A sum that builds up over time is limited, stops while the wheels are at their limit or the car is against the wall,
      and is cleared as listed under "Left over state".
- [ ] [B] Angles wrap, and nothing divides by a speed near zero.
- [ ] [B] The front wheels and the driver's hands don't shiver in the chase and helmet views.

### AC-1.55 Rear grip
- [ ] [B] `config/car.ts:94` between 0.28 and 0.30.
- [ ] [B] Any other tire number that moved is reported with before and after, is not a left/right difference, and breaks no AC.
      A move by itself doesn't block (Lead's ruling).

### AC-1.43 Rights
- [ ] [B] Rows for `car.glb`, `car-low.glb`, `track.glb`, `track-light*.webp` and any other changed file say what changed, with the
      new date, in the same commit. Any new outside file: I open its license page.

### AC-1.44 Look
- [ ] [B] Standard screenshots, Low and High, against the look guide, plus: straight behind, left rear corner, front three-quarter,
      nose wing with the wheels at full lock both ways, a marker tire up close.
- [ ] [B] The left rear tire is in the right place in the garage, on the track, in the dirt it throws and in the posed shot's
      spray (`dirt.ts:12`, `roost.ts:19`). Contact shadow follows it.

## 4. Numbers from today's code

A copy of 175082b in plain Node, seed 1, help 80% unless said, with only the values named changed. My scripts, not the
Verifier's checks. "New keys" is my own copy of the owner's starting numbers, so take it as a direction, not a verdict.

**A. Help 0, full gas, the steering that held the turn** (same steps as `car.test.ts:188`)

| Hub, `peakAcross` | From 5.5 m/s | From 7.8 m/s |
|---|---|---|
| 0.73, 0.36 (today) | spins by itself | 50 degrees, then the hit on the wall at 1.88 s throws it past 90. The test passes because of the wall |
| 0.65, 0.36 | spins by itself | 12 degrees, then the wall. Past 90 only after the hit |
| 0.65, 0.30 | spins by itself | no spin: 2 degrees, then the wall. Largest 31. **Test fails** |
| 0.65, 0.28 | 89 degrees, then the wall | no spin. Largest 17. **Test fails** |

**B. The AC-1.8 slide test** (`car.test.ts:134`, needs over 12 degrees, and less than 0.45 of it the other way), hub 0.65

| `peakAcross` | Keys | 12 m/s, half gas | Other five |
|---|---|---|---|
| 0.36 | today | 14.7 | pass |
| 0.30 | today | 12.6 | pass |
| 0.28 | today | 11.8, **fails** | pass |
| 0.36 | new | 12.6, but swings back 0.50, **fails** | 1 fails |
| 0.30 | new | 10.8, **fails** | 3 fail |
| 0.28 | new | 10.2, **fails** | 3 fail |

**C. From a stop, gas held 3 s, no steering**

| Hub, `peakAcross` | Largest nose angle | To the side at 3 s |
|---|---|---|
| 0.73, 0.36 | 4.6 right | 0.37 m right |
| 0.65, 0.36 | 4.1 right | 0.19 m left |
| 0.65, 0.30 | 3.7 **left** | 0.56 m left |
| 0.65, 0.28 | 4.1 **left** | 0.70 m left |

Holding only the nose straight took 2.4 to 3.5 degrees of front wheel in the first second and under 1 by 3 s. Nose within
1 degree, car up to 1.1 to 1.4 m to the side. With the gas tapped it took swings of 5 to 9 degrees, nose 2.3.

**D. Left held 0.6 s, then hands off** (257ab01, the "as before" numbers; the back straight, 12 m out)

| Speed, gas | Largest slide | Swing the other way | Under 3 degrees after |
|---|---|---|---|
| 12, none | 8.4 | 3.1 | 0.64 s |
| 18, none | 27.4 | 9.3 | 0.92 s |
| 18, full | 21.6 | none | 1.07 s |
| 24, none | 27.4 | 7.1 | 0.97 s |
| 24, full | 21.1 | none | 1.13 s |

The beginner on 10 seeds has no steering key down for 17% of the time in the turns, is sliding for 69% of that, and lets go
about 5 times a turn. So the hold will act in the middle of turns, not only on the straights.

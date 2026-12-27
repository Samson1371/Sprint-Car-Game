import { createRandom } from '../../src/core/random'
import type { HeldKeys } from '../../src/core/controls'
import { clamp, mix } from '../../src/core/math'
import { STEP } from '../../src/core'
import { placeAt, wrapAngle } from '../../src/core/track/shape'
import type { Reading } from './driving'

const LATE = 0.25
/** Radians off the spot that a full press answers. */
const FULL_PRESS = 0.8

/**
 * A beginner who taps instead of holding: looks again every 0.2 to 0.35 s, presses longer the further the car points
 * off the spot down the track, and sees everything 0.25 s late. Between two presses nobody steers, also in the turns.
 */
export function tapping(seed: number): (car: Reading) => Partial<HeldKeys> & { reset: boolean } {
  const random = createRandom(seed)
  const out = mix(7, 10, random())
  const straights = mix(11, 14, random())
  const turns = mix(9, 11, random())
  const seen: Reading[] = []
  let [side, press, wait, lost] = [0, 0, 0, 0]
  let gas = false
  return (now) => {
    seen.push(now)
    const car = seen.length > LATE / STEP ? seen.shift()! : seen[0]!
    wait -= STEP
    press -= STEP
    if (wait <= 0) {
      wait = mix(0.2, 0.35, random())
      const spot = placeAt(car.along + Math.max(12, car.speed * 1.2), out + mix(-1, 1, random()))
      const track = placeAt(car.along, car.out).heading
      const miss = wrapAngle(Math.atan2(spot.x - car.x, spot.z - car.z) - track - car.going) - 0.7 * car.slide
      side = Math.abs(miss) < 0.04 ? 0 : Math.sign(miss)
      press = wait * clamp(Math.abs(miss) / FULL_PRESS, 0.1, 1)
      const turnAhead = Math.abs(wrapAngle(placeAt(car.along + 18, out).heading - track)) > 0.1
      gas = car.speed < (turnAhead ? turns : straights) && Math.abs(car.slide) < 0.3
    }
    lost = car.speed < 2 || Math.abs(car.pointing) > 1.8 || car.out < -3 ? lost + STEP : 0
    const reset = lost > 2
    if (reset) {
      lost = 0
      seen.length = 0
    }
    return { left: press > 0 && side > 0, right: press > 0 && side < 0, gas, reset }
  }
}

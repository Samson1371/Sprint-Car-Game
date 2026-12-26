import { carConfig } from '../../../config/car'
import { helpConfig } from '../../../config/help'
import type { Tuning } from '../../../config/tuning'
import { clamp, mix, smoothStep } from '../math'

const { strength: fullStrength, followFrom, followFull, catchGain, slideLimit, slideGain } = helpConfig
const { slowReach, fastReach, fastAt, helpedReach, lock, speed, trim } = carConfig.steering

/** How the car moves, in its own directions. */
export interface SlideMotion {
  /** Metres a second. */
  forward: number
  /** The same at the front axle, to the left. */
  frontLeft: number
  /** Radians. Positive: nose to the left of where the car goes. */
  slide: number
  /** Radians a second. */
  slideGrowth: number
}

/**
 * Where the front wheels want to point, in radians. Positive is left.
 *
 * Without help the driver turns the wheels straight from the steering wheel. With help the wheels swing by
 * themselves toward where the car is going, as a caster does, and the driver steers from there. The help also
 * turns them against a slide that grows fast or is past what most hands could hold. In between, the slide belongs
 * to the driver's steering and gas. The help only moves the front wheels. It adds no force of its own.
 */
export function wantedSteer(input: number, motion: Readonly<SlideMotion>, catching: number, help: number, tuning: Readonly<Tuning>): number {
  const { forward, frontLeft, slide, slideGrowth } = motion
  const strength = help * fullStrength
  const following = strength * catching * smoothStep(followFrom, followFull, forward)
  const follow = Math.atan2(frontLeft, Math.max(1, forward))
  const direct = mix(slowReach, fastReach, clamp(forward / fastAt, 0, 1))
  const reach = mix(direct, helpedReach, Math.min(1, following)) * tuning.steeringReach
  const past = slide - clamp(slide, -slideLimit, slideLimit)
  const caught = strength * catching * (catchGain * slideGrowth + slideGain * past)
  return clamp(input * reach + following * follow - caught + trim, -lock, lock)
}

export function turnToward(steer: number, wanted: number, tuning: Readonly<Tuning>, dt: number): number {
  const most = speed * tuning.steeringSpeed * dt
  return steer + clamp(wanted - steer, -most, most)
}

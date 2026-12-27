import { carConfig } from '../../../config/car'
import { helpConfig } from '../../../config/help'
import type { Tuning } from '../../../config/tuning'
import { clamp, mix, smoothStep } from '../math'

const { strength: fullStrength, followFrom, followFull, catchGain, shrinking, swingBack, slideLimit, slideGain, farLimit, farGain } = helpConfig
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
  /** The largest slide lately, fading. Radians. */
  slidBefore: number
}

/** What the help does while the driver leaves the steering alone. */
export interface HandsOff {
  /** Radians. */
  steer: number
  /** 0 to 1. */
  holding: number
}

/**
 * Where the front wheels want to point, in radians. Positive is left.
 *
 * Without help the driver turns the wheels straight from the steering wheel. With help the wheels swing by
 * themselves toward where the car is going, as a caster does, and the driver steers from there. The help also
 * turns them against a slide that grows fast or is past what most hands could hold. In between, the slide belongs
 * to the driver's steering and gas. With no steering at all, `hands` keep the car straight. `rolling` is how much of the
 * help applies while the car gets going, 0 to 1. The help only moves the front wheels. It adds no force of its own.
 */
export function wantedSteer(input: number, motion: Readonly<SlideMotion>, rolling: number, hands: Readonly<HandsOff>, help: number, tuning: Readonly<Tuning>): number {
  const { forward, frontLeft, slide, slideGrowth, slidBefore } = motion
  const strength = help * fullStrength
  const following = strength * rolling * smoothStep(followFrom, followFull, forward)
  const follow = Math.atan2(frontLeft, Math.max(1, forward))
  const direct = mix(slowReach, fastReach, clamp(forward / fastAt, 0, 1))
  const helped = mix(helpedReach.slow, helpedReach.fast, clamp((forward - helpedReach.slowAt) / (fastAt - helpedReach.slowAt), 0, 1))
  const reach = mix(direct, helped, Math.min(1, following)) * tuning.steeringReach
  const easing = slide * slideGrowth < 0 ? smoothStep(shrinking.from, shrinking.full, Math.abs(slide)) : 0
  const swinging = slidBefore * slideGrowth < 0 ? (1 - easing) * smoothStep(swingBack.from, swingBack.full, Math.abs(slidBefore)) : 0
  const tooFast = past(slideGrowth, swingBack.growth)
  // Hands that hold the car straight steady it themselves. Two at it would shake the wheels.
  const steadying = (catchGain * mix(1, shrinking.share, easing) * slideGrowth + swingBack.gain * swinging * tooFast) * (1 - hands.holding)
  const caught = strength * rolling * (steadying + slideGain * past(slide, slideLimit) + farGain * past(slide, farLimit))
  return clamp(input * reach + following * follow - caught + Math.min(1, strength) * hands.steer + trim, -lock, lock)
}

/** How much of it is over the limit, to its own side. */
function past(value: number, limit: number): number {
  return value - clamp(value, -limit, limit)
}

export function turnToward(steer: number, wanted: number, tuning: Readonly<Tuning>, dt: number): number {
  const most = speed * tuning.steeringSpeed * dt
  return steer + clamp(wanted - steer, -most, most)
}

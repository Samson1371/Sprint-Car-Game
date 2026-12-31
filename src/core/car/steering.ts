import { carConfig } from '../../../config/car'
import { helpConfig } from '../../../config/help'
import type { Tuning } from '../../../config/tuning'
import { clamp, mix, smoothStep } from '../math'

const { strength: fullStrength, followFrom, followFull, catchGain, shrinking, swingBack, slideLimit, slideGain, farLimit, farGain } = helpConfig
const { slowReach, fastReach, fastAt, helpedReach, lock, speed, caster, casterDamp, casterCatch, trim } = carConfig.steering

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
 * Mechanical caster always pulls the front wheels gently toward where the car is going. Steering help adds
 * practiced-hands follow-through on top of that and steers against a slide that grows fast or is past what most hands
 * could hold. In between, the slide belongs to the driver's steering and gas. With no steering at all, `hands` keep the
 * car straight. `way` is the side last steered to, 1 for left. `rolling` is how much of the help applies while the car gets going, 0 to 1.
 */
export function wantedSteer(input: number, way: number, motion: Readonly<SlideMotion>, rolling: number, hands: Readonly<HandsOff>, help: number, tuning: Readonly<Tuning>): number {
  const { forward, frontLeft, slide, slideGrowth, slidBefore } = motion
  const strength = help * fullStrength
  const speedBlend = rolling * smoothStep(followFrom, followFull, forward)
  const activeCaster = caster * (1 - 0.22 * Math.abs(input))
  const following = Math.max(activeCaster * speedBlend, strength * speedBlend)
  const helped = strength * speedBlend
  const follow = Math.atan2(frontLeft, Math.max(1, forward))
  const direct = mix(slowReach, fastReach, clamp(forward / fastAt, 0, 1))
  const assisted = mix(helpedReach.slow, helpedReach.fast, clamp((forward - helpedReach.slowAt) / (fastAt - helpedReach.slowAt), 0, 1))
  const lowHelp = 1 - smoothStep(0.1, 0.25, help)
  const reach = mix(direct, assisted, Math.min(1, helped)) * (1 - 0.03 * lowHelp) * tuning.steeringReach
  const easing = slide * slideGrowth < 0 ? smoothStep(shrinking.from, shrinking.full, Math.abs(slide)) : 0
  const swinging = slidBefore * slideGrowth < 0 ? (1 - easing) * smoothStep(swingBack.from, swingBack.full, Math.abs(slidBefore)) : 0
  const tooFast = past(slideGrowth, swingBack.growth)
  // Yield initial turn-in damping at lower steering help when steering into the turn so it doesn't fight turn-in.
  const turningIn = input * slide >= 0 && input * slideGrowth > 0 && Math.abs(slide) < slideLimit ? Math.abs(input) * (1 - Math.min(1, strength)) : 0
  // Hands that hold the car straight steady it themselves. Two at it would shake the wheels.
  const dampGain = Math.max(casterDamp, strength * catchGain) * (1 - 0.4 * turningIn)
  const farCatch = Math.max(casterCatch, strength * farGain)
  const steadying = (dampGain * mix(1, shrinking.share, easing) * slideGrowth + strength * swingBack.gain * swinging * tooFast) * (1 - hands.holding)
  const caught = rolling * (steadying + strength * slideGain * past(slide, slideLimit) + farCatch * past(slide, farLimit))
  const straightHold = Math.max(0.7, Math.min(1, strength))
  const own = input * reach + following * follow - caught + trim
  // With little or no help, a deliberate turn is obeyed: while held, caster may add to it but never takes any
  // away, and letting go in that turn lets the wheels straighten without swinging over to the other side.
  // Small taps keep natural caster and damping so barely pressing a key feels like nudging a real wheel.
  const manual = 1 - Math.min(1, strength)
  const steering = smoothStep(0.18, 0.45, Math.abs(input))
  const release = way * slide > 0 ? smoothStep(0.06, 0.16, Math.abs(slide)) : 0
  const side = steering > 0 ? Math.sign(input) : way
  const obey = manual * Math.max(steering, release)
  const least = input * reach + trim
  const obeyed = side > 0 ? Math.max(own, least) : side < 0 ? Math.min(own, least) : own
  return clamp(mix(own, obeyed, obey) + straightHold * hands.steer, -lock, lock)
}

/** How much of it is over the limit, to its own side. */
function past(value: number, limit: number): number {
  return value - clamp(value, -limit, limit)
}

export function turnToward(steer: number, wanted: number, tuning: Readonly<Tuning>, dt: number): number {
  const most = speed * tuning.steeringSpeed * dt
  return steer + clamp(wanted - steer, -most, most)
}

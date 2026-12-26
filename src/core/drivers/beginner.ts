import { beginnerConfig } from '../../../config/drivers'
import { trackConfig } from '../../../config/track'
import type { RaceFrame } from '../../shared/race'
import { createDriverInput, type DriverInput, type HeldKeys } from '../controls'
import { clamp, headingOf, mix } from '../math'
import { createRandom } from '../random'
import { STEP } from '../step'
import { locate, placeAt, type TrackSpot, wrapAngle } from '../track/shape'

const { reaction, lookAhead, foresight, aim, steadyHand, comfortable, scared, nearWall, lostBelow, lostInside, patience } = beginnerConfig

/** Radians a second. A hit turns the car faster than anyone can follow. */
const MOST_BENDING = 2

/**
 * Someone who has never driven a sprint car: keys that are only up or down, a quarter of a second behind, looking
 * at a spot down the track and steering at it. Doesn't know to steer into a slide or feather the gas.
 */
export class Beginner {
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }
  /** Decisions on their way from the eyes to the fingers, oldest first. */
  private readonly pending: { due: number; keys: HeldKeys }[] = []
  private readonly random: () => number
  private readonly aimOut: number
  private readonly topSpeed: number
  private keys: HeldKeys = createDriverInput().keys
  private time = 0
  private lastGoing = 0
  private lostFor = 0

  /** `flatOut` never lifts at all. */
  constructor(
    seed: number,
    private readonly flatOut = false,
  ) {
    this.random = createRandom(seed)
    this.aimOut = mix(aim[0], aim[1], this.random())
    this.topSpeed = mix(comfortable[0], comfortable[1], this.random())
  }

  /** Fills in the held keys for the next step. Call it once before each one. Returns true when they press R. */
  drive(frame: Readonly<RaceFrame>, input: DriverInput): boolean {
    this.time += STEP
    this.pending.push({ due: this.time + reaction, keys: this.decide(frame) })
    while (this.pending[0] && this.pending[0].due <= this.time) this.keys = this.pending.shift()!.keys
    input.keys = this.keys
    return this.givesUp(frame)
  }

  /** Going nowhere, off in the grass or pointing the wrong way for a while: press R, as the screen says. */
  private givesUp({ car }: Readonly<RaceFrame>): boolean {
    const { heading, out } = locate(car.position.x, car.position.z, this.spot)
    const lost = car.speed < lostBelow || out < lostInside || Math.abs(wrapAngle(headingOf(car.rotation) - heading)) > Math.PI / 2
    this.lostFor = lost ? this.lostFor + STEP : 0
    if (this.lostFor < patience) return false
    this.lostFor = 0
    this.pending.length = 0
    this.keys = createDriverInput().keys
    return true
  }

  private decide({ car }: Readonly<RaceFrame>): HeldKeys {
    const { along, out } = locate(car.position.x, car.position.z, this.spot)
    const target = placeAt(along + lookAhead.metres + car.speed * lookAhead.seconds, this.aimOut)
    const pointing = headingOf(car.rotation)
    const going = car.speed > 3 ? Math.atan2(car.velocity.x, car.velocity.z) : pointing
    const bending = clamp(wrapAngle(going - this.lastGoing) / STEP, -MOST_BENDING, MOST_BENDING)
    this.lastGoing = going
    const toTarget = wrapAngle(Math.atan2(target.x - car.position.x, target.z - car.position.z) - going - bending * foresight)
    const frightened = car.speed > scared || (out > trackConfig.wall.out - nearWall && car.speed > this.topSpeed / 2)
    return {
      left: toTarget > steadyHand,
      right: toTarget < -steadyHand,
      gas: this.flatOut || (car.speed < this.topSpeed && !frightened),
      brake: !this.flatOut && frightened,
    }
  }
}

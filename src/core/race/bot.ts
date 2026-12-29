import { raceConfig } from '../../../config/race'
import { testDriverConfig } from '../../../config/drivers'
import { trackConfig } from '../../../config/track'
import type { BotFrame } from '../../shared/race'
import { clamp, mix, normalize, smoothStep, standOn } from '../math'
import { heightAt, normalAt } from '../track/ground'
import { LAP_LENGTH, placeAt } from '../track/shape'

const { bot: rules } = raceConfig
const { liftBefore, driveBefore } = testDriverConfig
const STRAIGHT = 2 * trackConfig.halfStraight
const HALF_LAP = LAP_LENGTH / 2
const GROOVE = trackConfig.insideRadius + trackConfig.lapLine
/** Radius of the tires, near enough to roll them by. */
const TIRE = 0.38

export type BotPace = (typeof raceConfig.bots)[number]

/** Where a car is in the race, as the others see it. */
export interface Runner {
  /** Metres past the finish line since the start, negative on the grid. */
  progress: number
  /** Metres out from the inside edge. */
  out: number
  /** Metres a second. */
  speed: number
}

/** Metres `to` is ahead of `from` on the track, whatever laps they are on. */
export const aheadOf = (from: number, to: number): number => {
  const gap = to - from
  return gap - LAP_LENGTH * Math.round(gap / LAP_LENGTH)
}

/**
 * A car raced against. It follows the track exactly, at its own pace, and goes around slower cars. It can be bumped
 * off its line but never spins or crashes.
 */
export class Bot implements Runner {
  speed = 0
  out: number
  private roll = 0
  private slide = 0
  private steer = 0

  constructor(
    private readonly pace: BotPace,
    public progress: number,
    out: number,
  ) {
    this.out = out
  }

  /** `others` are every other car. */
  step(others: readonly Runner[], finished: boolean, dt: number): void {
    const inHalf = (((this.progress + trackConfig.halfStraight) % HALF_LAP) + HALF_LAP) % HALF_LAP
    const inTurn = smoothStep(STRAIGHT - liftBefore, STRAIGHT, inHalf) * smoothStep(0, driveBefore, HALF_LAP - inHalf)
    const radius = trackConfig.insideRadius + this.out
    let wanted = mix(this.pace.straight, this.pace.turn * Math.sqrt(radius / GROOVE), inTurn) * (finished ? rules.coolDown : 1)

    let line: number = this.pace.line
    let nearest: number = rules.lookAhead
    for (const other of others) {
      const gap = aheadOf(this.progress, other.progress)
      const across = other.out - this.out
      if (gap > 0 && gap < nearest && Math.abs(other.out - line) < rules.room && other.speed < wanted + 1) {
        nearest = gap
        // Under it if there is room, else around the outside.
        line = other.out - rules.room >= rules.leastOut ? other.out - rules.room : other.out + rules.room
      }
      if (gap > 0 && gap < rules.follow && Math.abs(across) < 1.9) wanted = Math.min(wanted, other.speed * (gap / rules.follow))
    }
    // Never across into a car alongside.
    for (const other of others) {
      if (Math.abs(aheadOf(this.progress, other.progress)) > 3.8) continue
      const across = other.out - this.out
      if (across * (line - this.out) > 0 && Math.abs(line - other.out) < 2.2) line = this.out
    }

    const change = clamp(wanted - this.speed, -rules.loseSpeed * dt, rules.gainSpeed * dt)
    this.speed = Math.max(0, this.speed + change)
    const across = clamp(clamp(line, rules.leastOut, rules.mostOut) - this.out, -rules.sideways * dt, rules.sideways * dt)
    this.out += across * smoothStep(0, 8, this.speed)
    // Laps are measured in the groove, so a turn is longer out wide and shorter down low.
    const stretch = inHalf > STRAIGHT ? GROOVE / radius : 1
    this.progress += this.speed * stretch * dt
    this.roll += (this.speed * dt) / TIRE

    const slide = rules.slide * inTurn * smoothStep(8, 18, this.speed)
    this.slide += (slide - this.slide) * Math.min(1, 5 * dt)
    this.steer += (-this.slide * 0.7 - this.steer) * Math.min(1, 8 * dt)
  }

  write(frame: BotFrame): void {
    const { x, z, heading } = placeAt(this.progress + trackConfig.halfStraight, this.out)
    frame.position.x = x
    frame.position.y = heightAt(x, z)
    frame.position.z = z
    Object.assign(frame.rotation, standOn(normalize(normalAt(x, z, { x: 0, y: 0, z: 0 })), heading + this.slide))
    frame.steer = this.steer
    frame.roll = this.roll
  }
}

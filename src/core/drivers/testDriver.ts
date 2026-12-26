import { testDriverConfig } from '../../../config/drivers'
import { trackConfig } from '../../../config/track'
import type { RaceFrame } from '../../shared/race'
import type { DriverInput } from '../controls'
import { clamp, headingOf, smoothStep } from '../math'
import { STEP } from '../step'
import { LAP_LENGTH, locate, type TrackSpot, wrapAngle } from '../track/shape'

const { line, straightSpeed, turnSpeed, liftBefore, driveBefore, slide, lineGain, courseGain, turnGain, slideGain, speedGain, turnGas } = testDriverConfig
const STRAIGHT = 2 * trackConfig.halfStraight
const HALF_LAP = LAP_LENGTH / 2

/** Drives clean laps with a slide through every turn. Reads the same RaceFrame the view gets and nothing else. */
export class TestDriver {
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }
  private lastHeading: number | null = null

  /** Fills in the controls for the next step. Call it once before each one. */
  drive({ car }: Readonly<RaceFrame>, input: DriverInput): void {
    const { along, out, heading } = locate(car.position.x, car.position.z, this.spot)
    const pointing = headingOf(car.rotation)
    const turning = this.lastHeading === null ? 0 : wrapAngle(pointing - this.lastHeading) / STEP
    this.lastHeading = pointing

    const inHalf = along % HALF_LAP
    const turnLeft = HALF_LAP - inHalf
    // 0 on the straights, 1 in the turns, changing over a few car lengths at each end.
    const inTurn = smoothStep(STRAIGHT - liftBefore, STRAIGHT, inHalf) * smoothStep(0, driveBefore, turnLeft)
    const radius = trackConfig.insideRadius + out
    const bend = inHalf > STRAIGHT ? 1 / radius : 0

    // Steer toward the line by bending the path a little more or less than the track does.
    const course = car.speed > 3 ? wrapAngle(Math.atan2(car.velocity.x, car.velocity.z) - heading) : 0
    const correction = clamp((out - line) * lineGain - course * courseGain, -0.05, 0.05)
    const wantedTurning = car.speed * (bend + correction)
    const wantedSlide = slide * inTurn + correction * 4
    input.steer = clamp((wantedTurning - turning) * turnGain * 0.3 + (wantedSlide - car.slideAngle) * slideGain, -1, 1)

    const wantedSpeed = straightSpeed + (turnSpeed - straightSpeed) * inTurn
    const more = (wantedSpeed - car.speed) * speedGain
    input.gas = clamp(turnGas + more, 0, 1)
    input.brake = clamp(-more - 0.9, 0, 0.6)
  }
}

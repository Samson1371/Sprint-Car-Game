import { helpConfig } from '../../../config/help'
import { clamp, smoothStep } from '../math'
import { wrapAngle } from '../track/shape'

const { centered, noseGain, turnGain, mostSteer, lookAhead, mostNose, mostCrab, courseFrom, courseFull, learnTime, settleTime, mostLearned, forgetTime, handOver, slideFrom, slideFull, rollFrom, rollFull } =
  helpConfig.straight

/** Where the car is and how it moves over the ground. */
export interface HeadingMotion {
  x: number
  z: number
  /** The way the nose points and the way the car goes, radians about the world's up. */
  nose: number
  course: number
  /** Radians a second. Positive turns left. */
  turning: number
  /** Radians. Positive: nose to the left of where the car goes. */
  slide: number
  /** Metres a second. */
  forward: number
}

interface Line {
  x: number
  z: number
  heading: number
  /** Radians the nose points off the line. On a banked straight the car goes straight a little crabwise. */
  crab: number
}

/**
 * Keeps the car going the way it goes while nobody steers, as a driver's hands do. Letting go of the steering takes a
 * new line from where the car is and where it is going then. It knows only the car's own motion, not the track.
 */
export class StraightHands {
  /** How much of the car it has in hand, 0 to 1. The rest belongs to the slide. */
  holding = 0
  private line: Line | null = null
  /** Radians of steering against a steady pull, such as the slope of the banking. */
  private learned = 0
  /** Radians it lately steered on top of that. */
  private recent = 0

  reset(): void {
    this.holding = 0
    this.line = null
    this.learned = 0
    this.recent = 0
  }

  /** Radians to turn the front wheels, from where they would roll along freely. `steer` is the driver's, -1 to 1. */
  step(steer: number, motion: Readonly<HeadingMotion>, dt: number): number {
    const sideways = Math.abs(motion.slide)
    if (sideways > Math.PI / 2) this.reset()
    const inHand = 1 - smoothStep(slideFrom, slideFull, sideways)
    if (Math.abs(steer) > centered || inHand === 0) {
      this.letGo(dt)
      // Without this a tap would also lose what held the car against the slope, and could go the wrong way.
      return this.learned * inHand * (1 - smoothStep(handOver.from, handOver.full, Math.abs(steer)))
    }
    this.line ??= takeLine(motion)
    this.holding = inHand * smoothStep(rollFrom, rollFull, motion.forward)
    const correction = this.holding * noseGain * offLine(this.line, motion)
    this.recent += (correction - this.recent) * Math.min(1, dt / settleTime)
    this.learned = clamp(this.learned + (correction * dt) / learnTime, -mostLearned, mostLearned)
    return this.holding * clamp(this.learned + correction - turnGain * motion.turning, -mostSteer, mostSteer)
  }

  private letGo(dt: number): void {
    this.holding = 0
    this.line = null
    this.learned = clamp(this.learned + this.recent, -mostLearned, mostLearned) * Math.max(0, 1 - dt / forgetTime)
    this.recent = 0
  }
}

/** A car that hardly moves has no direction yet, so then the nose gives it. */
function takeLine({ x, z, nose, course, forward }: Readonly<HeadingMotion>): Line {
  const crab = wrapAngle(nose - course) * smoothStep(courseFrom, courseFull, forward)
  return { x, z, heading: nose - crab, crab: clamp(crab, -mostCrab, mostCrab) }
}

/** Radians the nose has to turn left to get the car back onto its line and along it. */
function offLine(line: Readonly<Line>, { x, z, nose, forward }: Readonly<HeadingMotion>): number {
  const left = (x - line.x) * Math.cos(line.heading) - (z - line.z) * Math.sin(line.heading)
  const back = clamp(left / (lookAhead.metres + lookAhead.seconds * Math.max(0, forward)), -mostNose, mostNose)
  return wrapAngle(line.heading + line.crab - back - nose)
}

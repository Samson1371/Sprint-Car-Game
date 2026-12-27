import { helpConfig } from '../../../config/help'
import { clamp, smoothStep } from '../math'
import { wrapAngle } from '../track/shape'

const { centered, straightBelow, straightCurve, bendTime, wait, takeTime, lineTurn, followTime, noseGain, turnGain, mostSteer, lookAhead, mostNose, mostCrab, courseFrom, courseFull, learnTime, settleTime, mostLearned, forgetTime, handOver, slideFrom, slideFull, rollFrom, rollFull } =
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
  /** The same for the way the car goes. */
  bend: number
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
 * Keeps the car going the way it goes while nobody steers, as a driver's hands do. It takes a line once the car goes
 * nearly straight, so after letting go in a turn, the turn eases off by itself first. A short press moves that line, a
 * longer one or a slide ends it. It knows only the car's own motion, not the track.
 */
export class StraightHands {
  /** How much of the car it has in hand, 0 to 1. The rest belongs to the slide. */
  holding = 0
  private line: Line | null = null
  /** How far it has come in since it took the line, 0 to 1. */
  private taken = 1
  private bend = 0
  /** The same over a longer time. */
  private cornering = 0
  /** Seconds since the driver last steered. */
  private handsOff = Infinity
  /** Whether the car has gone nearly straight since then. */
  private straightened = false
  /** Radians of steering against a steady pull, such as the slope of the banking. */
  private learned = 0
  /** Radians it lately steered on top of that. */
  private recent = 0

  reset(): void {
    this.holding = 0
    this.line = null
    this.taken = 1
    this.bend = 0
    this.cornering = 0
    this.handsOff = Infinity
    this.straightened = false
    this.learned = 0
    this.recent = 0
  }

  /** Radians to turn the front wheels, from where they would roll along freely. `steer` is the driver's, -1 to 1. */
  step(steer: number, motion: Readonly<HeadingMotion>, dt: number): number {
    const sideways = Math.abs(motion.slide)
    // A car that stands starts afresh, the way it stands. What it learned while braking would steer it off the line.
    if (motion.forward < rollFrom) this.reset()
    const inHand = 1 - smoothStep(slideFrom, slideFull, sideways)
    // A light press turns the line, so the car stays in hand. A longer one takes the car over.
    const share = 1 - smoothStep(handOver.from, handOver.full, Math.abs(steer))
    this.bend += (motion.bend - this.bend) * Math.min(1, dt / bendTime)
    this.cornering += (motion.bend - this.cornering) * Math.min(1, dt / wait.cornerTime)
    const straight = Math.max(straightBelow, straightCurve * motion.forward)
    const steered = Math.abs(steer) > centered
    this.handsOff = steered ? 0 : this.handsOff + dt
    // A turn eases off by itself. Holding on before it has would straighten the car in the middle of the corner. The nose
    // can stand still for a moment while the car still goes around, so both count.
    if (steered) this.straightened = false
    if (share === 1 && Math.max(Math.abs(motion.turning), Math.abs(this.bend)) < straight) this.straightened = true
    // Slower than a corner the car rolls to a stop.
    const cornerSpeed = smoothStep(wait.from, wait.full, motion.forward)
    if (inHand * share === 0 || (steered && steer * motion.turning > 0 && Math.abs(motion.turning) > straight)) {
      this.line = null
      this.straightened = false
    } else if (this.straightened && this.waited(cornerSpeed, motion.forward)) this.line ??= takeLine(motion)
    if (this.line === null) {
      this.letGo(1 - cornerSpeed, dt)
      return this.learned * inHand * share
    }
    const turning = steer * lineTurn
    if (steered) moveLine(this.line, motion, turning * dt, Math.min(1, ((1 - share) * dt) / followTime))
    this.taken = Math.min(1, this.taken + dt / takeTime)
    this.holding = this.taken * inHand * share * smoothStep(rollFrom, rollFull, motion.forward)
    const correction = this.holding * noseGain * offLine(this.line, motion)
    this.recent += (correction - this.recent) * Math.min(1, dt / settleTime)
    this.learned = clamp(this.learned + (correction * dt) / learnTime, -mostLearned, mostLearned)
    return this.holding * clamp(this.learned + correction - turnGain * (motion.turning - turning), -mostSteer, mostSteer)
  }

  /** A car that hasn't been cornering is held at once. */
  private waited(cornerSpeed: number, forward: number): boolean {
    const seconds = wait.seconds * cornerSpeed * (1 - smoothStep(wait.fades, wait.gone, forward))
    return this.handsOff >= seconds || Math.abs(this.cornering) < wait.cornering
  }

  /** Remembers `keep` of its last corrections, 0 to 1. In a corner they would steer against the turn. */
  private letGo(keep: number, dt: number): void {
    this.holding = 0
    this.taken = 0
    this.learned = clamp(this.learned + this.recent * keep, -mostLearned, mostLearned) * Math.max(0, 1 - dt / forgetTime)
    this.recent = 0
  }
}

/** Turns the line about the car, and lets it go over to where the car really goes by `follow`, 0 to 1. */
function moveLine(line: Line, motion: Readonly<HeadingMotion>, turned: number, follow: number): void {
  const now = takeLine(motion)
  const left = leftOf(line, motion) * (1 - follow)
  line.heading += turned + follow * wrapAngle(now.heading - line.heading)
  line.crab += follow * (now.crab - line.crab)
  line.x = motion.x - left * Math.cos(line.heading)
  line.z = motion.z + left * Math.sin(line.heading)
}

/** A car that hardly moves has no direction yet, so then the nose gives it. */
function takeLine({ x, z, nose, course, forward }: Readonly<HeadingMotion>): Line {
  const crab = wrapAngle(nose - course) * smoothStep(courseFrom, courseFull, forward)
  return { x, z, heading: nose - crab, crab: clamp(crab, -mostCrab, mostCrab) }
}

/** Radians the nose has to turn left to get the car back onto its line and along it. */
function offLine(line: Readonly<Line>, motion: Readonly<HeadingMotion>): number {
  const { nose, forward } = motion
  const back = clamp(leftOf(line, motion) / (lookAhead.metres + lookAhead.seconds * Math.max(0, forward)), -mostNose, mostNose)
  return wrapAngle(line.heading + line.crab - back - nose)
}

/** Metres the car is to the left of the line. */
function leftOf(line: Readonly<Line>, { x, z }: Readonly<HeadingMotion>): number {
  return (x - line.x) * Math.cos(line.heading) - (z - line.z) * Math.sin(line.heading)
}

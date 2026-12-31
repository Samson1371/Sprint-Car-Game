import { trackConfig } from '../../config/track'
import type { LapFrame } from '../shared/race'
import { FINISH_LINE, LAP_LENGTH } from './track/shape'

const { surfaces, shortcut } = trackConfig

/** Shortest way from one lap position to another: positive is the racing direction. */
function lapStep(from: number, to: number): number {
  const step = to - from
  return step - LAP_LENGTH * Math.round(step / LAP_LENGTH)
}

/**
 * The lap clock. It starts at the first forward crossing of the line. Every forward crossing after that starts
 * a new lap, and counts the old one only if the car went the whole way around on the clay.
 */
export class LapClock {
  current: number | null = null
  last: number | null = null
  best: number | null = null

  private along: number
  /** Metres gained since the clock started, less any driven backward. */
  private gained = 0
  private cut = false
  /** Where the car left the clay, while it is off. */
  private leftAt: { along: number; gained: number } | null = null

  constructor(along: number) {
    this.along = along
  }

  /** Lap position where R puts the car: here, or where it left the clay, so R never gains ground. */
  get returnTo(): number {
    return this.leftAt?.along ?? this.along
  }

  /** Reposition without driving: no distance or line crossing is credited, and the active lap is invalid. */
  relocate(along: number): void {
    this.along = along
    this.gained = 0
    this.leftAt = null
    if (this.current !== null) this.cut = true
  }

  /** The lap being driven won't count. */
  spoil(): void {
    if (this.current !== null) this.cut = true
  }

  /** Time passes with the car in the hands of the recovery crew. */
  idle(dt: number): void {
    if (this.current !== null) this.current += dt
    this.spoil()
  }

  /** `along` and `out` are the car's track position after a step of `dt` seconds. */
  step(along: number, out: number, dt: number, inPits = false): void {
    const moved = lapStep(this.along, along)
    const toLine = lapStep(this.along, FINISH_LINE)
    const crossed = moved > 0 && toLine >= 0 && toLine < moved
    this.along = along
    this.gained += moved
    if (this.current !== null) this.current += dt
    if (inPits) this.cut = true
    this.watchForCuts(out)
    if (crossed) this.cross((moved - toLine) * (dt / moved), moved - toLine)
  }

  /** The car was picked up and put down at `returnTo`. */
  putBack(): void {
    if (!this.leftAt) return
    this.along = this.leftAt.along
    this.gained = this.leftAt.gained
    this.leftAt = null
  }

  write(lap: LapFrame): void {
    lap.current = this.current
    lap.last = this.last
    lap.best = this.best
  }

  private watchForCuts(out: number): void {
    const off = out < surfaces.infieldBelow
    if (off) this.leftAt ??= { along: this.along, gained: this.gained }
    if (this.leftAt && Math.abs(this.gained - this.leftAt.gained) > shortcut) this.cut = true
    if (!off) this.leftAt = null
  }

  /** `late` and `past` are the seconds and metres since the car was exactly on the line. */
  private cross(late: number, past: number): void {
    // A clean lap gains one lap to the last millimetre. The half metre is room for rounding.
    if (this.current !== null && !this.cut && this.gained - past > LAP_LENGTH - 0.5) {
      this.last = this.current - late
      this.best = this.best === null ? this.last : Math.min(this.best, this.last)
    }
    this.current = late
    if (this.leftAt) this.leftAt.gained -= this.gained - past
    this.gained = past
    this.cut = false
  }
}

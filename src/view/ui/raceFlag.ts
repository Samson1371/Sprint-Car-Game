import type { RaceFrame } from '../../shared/race'

export type FlagKind = 'green' | 'yellow' | 'red' | 'white' | 'checkered'

export interface FlagStatus {
  flag: FlagKind
  label: string
  flash: boolean
}

const SPIN_ANGLE = 1.22 // ~70 degrees
const HARD_HIT = 2.8 // m/s impact speed

/** Tracks the active track flag (green, yellow caution, red wreck, white hot-pace/final-lap, checkered) during a drive. */
export class RaceFlag {
  private flag: FlagKind = 'green'
  private label = 'Green'
  private hold = 2.5
  private lastBest: number | null = null
  private started = false
  private waitingGrid = false
  private whiteShown = false

  reset(): void {
    this.flag = 'green'
    this.label = 'Green'
    this.hold = 2.5
    this.lastBest = null
    this.started = false
    this.waitingGrid = false
    this.whiteShown = false
  }

  update(race: Readonly<RaceFrame>, dt: number): FlagStatus {
    const { car, lap, events, heat, wreck } = race
    // Once the flag is out it stays out, whatever happens to the car.
    if (heat && heat.finished !== null) {
      this.flag = 'checkered'
      this.label = 'Checkered'
      return { flag: this.flag, label: this.label, flash: true }
    }
    if (wreck && wreck.kind !== 'none') {
      if (wreck.kind === 'flipped') {
        this.flag = 'red'
        this.label = 'Red flag'
      } else {
        this.flag = 'yellow'
        this.label = 'Caution'
      }
      return { flag: this.flag, label: this.label, flash: true }
    }
    if (!this.started) {
      this.started = true
      this.lastBest = lap.best
      if (heat && heat.countdown > 0) {
        this.waitingGrid = true
        this.flag = 'yellow'
        this.label = 'Grid'
        this.hold = 0
      } else {
        this.flag = 'green'
        this.label = 'Green flag'
        this.hold = 2.5
      }
    } else if (dt > 0) {
      this.hold = Math.max(0, this.hold - dt)
    }

    if (heat) {
      if (heat.countdown > 0) {
        this.waitingGrid = true
        this.flag = 'yellow'
        this.label = 'Grid'
        this.hold = 0
        return { flag: this.flag, label: this.label, flash: false }
      }
      if (this.waitingGrid) {
        this.waitingGrid = false
        this.flag = 'green'
        this.label = 'Green flag'
        this.hold = 2.5
      }
    }

    const racing = race.pit.phase === 'racing'
    const hardHit = racing && events.some((event) => event.type === 'hit' && event.speed >= HARD_HIT)
    const spun = racing && car.speed > 3 && Math.abs(car.slideAngle) > SPIN_ANGLE
    const newBest = lap.best !== null && (this.lastBest === null || lap.best < this.lastBest - 1e-4)
    if (lap.best !== null) this.lastBest = lap.best

    if (hardHit || spun) {
      this.flag = 'yellow'
      this.label = 'Caution'
      this.hold = 3.2
    } else if (heat && heat.lap >= heat.laps) {
      if (!this.whiteShown) {
        this.whiteShown = true
        this.hold = 2.5
      }
      this.flag = 'white'
      this.label = 'White flag'
    } else if (!heat && newBest) {
      this.flag = 'checkered'
      this.label = 'New best!'
      this.hold = 4.0
    } else if (this.hold <= 0) {
      const hotPace = !heat && lap.best !== null && lap.current !== null && lap.current > lap.best * 0.65 && lap.current < lap.best
      if (hotPace) {
        this.flag = 'white'
        this.label = 'Hot pace'
      } else {
        this.flag = 'green'
        this.label = 'Green'
      }
    }

    return { flag: this.flag, label: this.label, flash: this.hold > 0 }
  }
}

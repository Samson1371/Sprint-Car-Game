import type { RaceFrame } from '../../shared/race'

export type FlagKind = 'green' | 'yellow' | 'white' | 'checkered'

export interface FlagStatus {
  flag: FlagKind
  label: string
  flash: boolean
}

const SPIN_ANGLE = 1.22 // ~70 degrees
const HARD_HIT = 2.8 // m/s impact speed

/** Tracks the active track flag (green, yellow caution, white hot-pace, checkered new best) during a drive. */
export class RaceFlag {
  private flag: FlagKind = 'green'
  private label = 'Green'
  private hold = 2.5
  private lastBest: number | null = null
  private started = false

  reset(): void {
    this.flag = 'green'
    this.label = 'Green'
    this.hold = 2.5
    this.lastBest = null
    this.started = false
  }

  update(race: Readonly<RaceFrame>, dt: number): FlagStatus {
    const { car, lap, events } = race
    if (!this.started) {
      this.started = true
      this.lastBest = lap.best
      this.flag = 'green'
      this.label = 'Green flag'
      this.hold = 2.5
    } else if (dt > 0) {
      this.hold = Math.max(0, this.hold - dt)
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
    } else if (newBest) {
      this.flag = 'checkered'
      this.label = 'New best!'
      this.hold = 4.0
    } else if (this.hold <= 0) {
      const hotPace = lap.best !== null && lap.current !== null && lap.current > lap.best * 0.65 && lap.current < lap.best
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

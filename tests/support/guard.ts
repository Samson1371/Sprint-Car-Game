import { trackConfig } from '../../config/track'
import type { Simulation } from '../../src/core'
import type { RaceFrame } from '../../src/shared/race'
import { type Controls, everyNumberIsReal, type Reading } from './driving'
import { WallHitWatch } from './stand'

/** Metres a second. The car has nowhere near the power for this, so it means a number has gone wrong. */
const IMPOSSIBLE = 75

/** Watches every step of a drive and throws, with the moment and the reason, as soon as the car is broken. */
export class Guard {
  highest = 0
  hits = 0
  readonly wallHits = new WallHitWatch()
  private steps = 0
  private aloft = 0

  constructor(private readonly simulation: Simulation) {}

  check(car: Reading, frame: Readonly<RaceFrame>): void {
    this.steps++
    this.wallHits.check(car, frame)
    this.highest = Math.max(this.highest, car.height)
    this.aloft = car.height > 0.6 ? this.aloft + 1 : 0
    this.hits += frame.events.filter((event) => event.type === 'hit').length
    if (!everyNumberIsReal(frame)) this.fail('a number is not a real number')
    if (this.simulation.recoveries > 0) this.fail('the car went bad and was put back by itself')
    if (car.height < -0.25) this.fail(`${car.height.toFixed(2)} m under the ground`)
    if (car.height > 2 || this.aloft > 120) this.fail(`flying, ${car.height.toFixed(2)} m up`)
    if (car.out > trackConfig.wall.out) this.fail('outside the wall')
    if (car.upright < 0.5) this.fail('not right side up')
    if (car.speed > IMPOSSIBLE) this.fail(`${car.speed.toFixed(0)} m/s`)
  }

  fail(why: string): never {
    throw new Error(`${why}, ${(this.steps / 120).toFixed(2)} s in`)
  }
}

/** Random held controls that change every 0.2 to 1.5 seconds. */
export function wildDriver(random: () => number): () => Controls {
  let controls: Controls = {}
  let steps = 0
  return () => {
    if (steps-- > 0) return controls
    steps = Math.round((0.2 + 1.3 * random()) * 120)
    const pedal = random()
    // Held all the way over as often as not, as on keys.
    const steer = random() < 0.5 ? random() * 2 - 1 : Math.sign(random() - 0.4)
    controls = { steer, gas: pedal < 0.75 ? random() ** 0.5 : 0, brake: pedal > 0.88 ? random() : 0 }
    return controls
  }
}

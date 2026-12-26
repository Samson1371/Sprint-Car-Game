import { expect } from 'vitest'
import type { Simulation } from '../../src/core'
import { createRandom } from '../../src/core/random'
import { wrapAngle } from '../../src/core/track/shape'
import { type Controls, DEGREES, drive, follow, newDrive, read, type Reading } from '../support/driving'
import { Guard, wildDriver } from '../support/guard'

/** BOTS=0.1 runs a tenth of them. One seed: npm run bots -- -t "wild 17" */
export const seeds = (all: number): number[] => Array.from({ length: Math.max(1, Math.round(all * Number(process.env.BOTS ?? 1))) }, (_, i) => i + 1)

const SECONDS = 60

/** Metres from the middle of the car to its nose. */
const NOSE = 1.6

/** Stopped with the nose square to the wall, or in among the marker tires and what stands behind them. The car has no reverse. */
function noseIn(car: Reading): boolean {
  const intoWall = car.out > 14 && Math.abs(car.pointing + Math.PI / 2) < Math.PI / 4
  return intoWall || car.out - Math.sin(car.pointing) * NOSE < -1
}

/** Tries to drive off: ten metres from here, and rolling. */
function drivesOff(simulation: Simulation, guard: Guard, seconds: number): boolean {
  const from = read(simulation.frame)
  const away = (car: Reading): boolean => Math.hypot(car.x - from.x, car.z - from.z) > 10 && car.speed > 3
  return away(drive(simulation, seconds, follow(8.5, 11), (car, frame) => {
    guard.check(car, frame)
    return away(car)
  }))
}

/** After whatever happened, the car has to drive on. Nose-in against something it may take R first. Returns true if it did. */
function driveOn(simulation: Simulation, guard: Guard): boolean {
  const before = read(simulation.frame)
  if (drivesOff(simulation, guard, 12)) return false
  const after = read(simulation.frame)
  if (!noseIn(before) && !noseIn(after)) guard.fail(`stuck ${after.along.toFixed(0)} m around, ${after.out.toFixed(1)} m out, pointing ${(after.pointing * DEGREES).toFixed(0)} degrees off`)
  simulation.reset()
  if (!drivesOff(simulation, guard, 8)) guard.fail('does not drive off after R')
  return true
}

export interface BotResult {
  highest: number
  hits: number
  resets: number
}

/** A minute of random controls. */
export function wildRun(seed: number): BotResult {
  const simulation = newDrive({ seed })
  const guard = new Guard(simulation)
  drive(simulation, SECONDS, wildDriver(createRandom(seed)), (car, frame) => {
    guard.check(car, frame)
    return false
  })
  const resets = Number(driveOn(simulation, guard))
  simulation.dispose()
  return { highest: guard.highest, hits: guard.hits, resets }
}

/** A minute of driving into the wall at many speeds and angles, and off it again. */
export function wallRun(seed: number): BotResult {
  const simulation = newDrive({ seed })
  const guard = new Guard(simulation)
  const random = createRandom(seed * 104729)
  let resets = 0
  for (let left = SECONDS; left > 0; ) {
    const angle = (4 + 84 * random()) / DEGREES
    const speed = 7 + 27 * random()
    const stubborn = random() < 0.5
    left -= drive(simulation, 1.5 + 3 * random(), follow(3 + 9 * random(), speed), (car, frame) => {
      guard.check(car, frame)
      return false
    }).seconds
    const intoWall = (car: Reading): Controls => ({ steer: Math.min(1, Math.max(-1, (2 * wrapAngle(-angle - car.going) - car.slide) / 0.5)), gas: 1 })
    left -= drive(simulation, 5, intoWall, (car, frame) => {
      guard.check(car, frame)
      return frame.events.some((event) => event.type === 'hit')
    }).seconds
    // Some keep their foot in it against the wall.
    if (stubborn) {
      const steer = random() < 0.5 ? 0 : -1
      left -= drive(simulation, 1.5, () => ({ steer, gas: 1 }), (car, frame) => {
        guard.check(car, frame)
        return false
      }).seconds
    }
    resets += Number(driveOn(simulation, guard))
    left -= 3
  }
  simulation.dispose()
  expect(guard.hits, 'it did hit the wall').toBeGreaterThan(0)
  return { highest: guard.highest, hits: guard.hits, resets }
}

/** The worst cases, for the report. */
export function describeWorst(kind: string, results: readonly BotResult[]): string {
  const highest = Math.max(...results.map((result) => result.highest))
  const total = (key: 'hits' | 'resets'): number => results.reduce((sum, result) => sum + result[key], 0)
  return `${kind}: ${results.length} runs, ${total('hits')} hits, highest ${highest.toFixed(2)} m, R needed ${total('resets')} times`
}

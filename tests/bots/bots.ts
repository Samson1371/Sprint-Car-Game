import { expect } from 'vitest'
import { type Simulation, STEP } from '../../src/core'
import { createRandom } from '../../src/core/random'
import { wrapAngle } from '../../src/core/track/shape'
import { type Controls, DEGREES, drive, follow, newDrive, read, type Reading } from '../support/driving'
import { Guard, wildDriver } from '../support/guard'
import { noseAgainst, type Stand } from '../support/stand'

/** BOTS=0.1 runs a tenth of them. One seed: npm run bots -- -t "wild 17" */
export const seeds = (all: number): number[] => Array.from({ length: Math.max(1, Math.round(all * Number(process.env.BOTS ?? 1))) }, (_, i) => i + 1)

const SECONDS = 60
/** To drive off, and to do it after the nose has come free from something on the infield, counted from then. */
const TO_DRIVE_OFF = 12
const ONCE_FREE = 6

/** Presses on like a person: light gas at first, then more, then the steering held over to one side and the other. */
function getaway(): (car: Reading) => Controls {
  const easy = follow(8.5, 11)
  let still = 0
  return (car) => {
    still = car.speed < 2 ? still + STEP : 0
    const controls = easy(car)
    if (still < 1.5) return controls
    const steer = [controls.steer, 1, -1][Math.floor((still - 1.5) / 2.5) % 3]
    return { steer, gas: Math.min(1, still * 0.35) }
  }
}

/**
 * Tries to drive off: ten metres from here, and rolling. If it can't, gives what its nose was against in the last second.
 * With `onceFree`, a nose that comes free from the infield within the time gets that many seconds from then on.
 */
function tryToDriveOff(simulation: Simulation, guard: Guard, seconds: number, onceFree = 0): { away: boolean; stand: Stand | null; late: boolean } {
  const from = read(simulation.frame)
  const away = (car: Reading): boolean => Math.hypot(car.x - from.x, car.z - from.z) > 10 && car.speed > 3
  let stand: Stand | null = null
  let since = 0
  let before: Stand | null = null
  let time = 0
  let until = seconds
  const end = drive(simulation, seconds + onceFree, getaway(), (car, frame) => {
    guard.check(car, frame)
    time += STEP
    const now = noseAgainst(car)
    if (before?.what === 'infield' && !now && time <= seconds) until = Math.max(seconds, time + onceFree)
    before = now
    since = now ? 0 : since + STEP
    if (now) stand = now
    else if (since > 1) stand = null
    // No extra time at the wall.
    return away(car) || time >= until - STEP / 2 || (time > seconds + STEP / 2 && now?.what === 'wall')
  })
  return { away: away(end), stand, late: time > seconds + STEP / 2 }
}

/**
 * After whatever happened, the car has to drive on. It may take R only with its nose square against something, and at
 * the wall only after a hit of 45 degrees or more. Returns what it stood against if it did, and if it needed extra time.
 *
 * A random driver can also hit the wall at less and then steer the nose into it. `fromTheHit` settles who did it: it
 * gives the same drive back at the moment of the hit, and from there the car has to drive off.
 */
function driveOn(simulation: Simulation, guard: Guard, fromTheHit?: (step: number) => Simulation): { stand: Stand | null; late: boolean } {
  const { away, stand, late } = tryToDriveOff(simulation, guard, TO_DRIVE_OFF, ONCE_FREE)
  if (away) return { stand: null, late }
  const car = read(simulation.frame)
  const place = `${car.along.toFixed(0)} m around, ${car.out.toFixed(1)} m out, pointing ${(car.pointing * DEGREES).toFixed(0)} degrees off`
  if (!stand) guard.fail(`stuck ${place}`)
  const { angle, step } = guard.wallHits.hit ?? { angle: 0, step: Infinity }
  if (stand.what === 'wall' && angle < 45) {
    const again = step <= SECONDS / STEP && fromTheHit?.(step)
    if (!again || !tryToDriveOff(again, new Guard(again), TO_DRIVE_OFF).away) guard.fail(`stuck nose in after a hit at ${angle.toFixed(0)} degrees, ${place}`)
    again.dispose()
    stand.steeredIn = true
  }
  simulation.reset()
  if (!tryToDriveOff(simulation, guard, 8).away) guard.fail(`does not drive off after R, ${place}`)
  return { stand, late }
}

export interface BotResult {
  seed: number
  highest: number
  hits: number
  /** What the car stood against each time it needed R. */
  stands: Stand[]
  /** Times it drove off only in the extra time after coming free from the infield. */
  late: number
}

/** A minute of random controls. */
export function wildRun(seed: number): BotResult {
  const simulation = newDrive({ seed })
  const guard = new Guard(simulation)
  drive(simulation, SECONDS, wildDriver(createRandom(seed)), (car, frame) => {
    guard.check(car, frame)
    return false
  })
  const { stand, late } = driveOn(simulation, guard, (step) => {
    const again = newDrive({ seed })
    drive(again, step * STEP, wildDriver(createRandom(seed)))
    return again
  })
  simulation.dispose()
  return { seed, highest: guard.highest, hits: guard.hits, stands: stand ? [stand] : [], late: late && !stand ? 1 : 0 }
}

/** A minute of driving into the wall at many speeds and angles, and off it again. */
export function wallRun(seed: number): BotResult {
  const simulation = newDrive({ seed })
  const guard = new Guard(simulation)
  const random = createRandom(seed * 104729)
  const stands: Stand[] = []
  let lateOnes = 0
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
    const { stand, late } = driveOn(simulation, guard)
    if (stand) stands.push(stand)
    else if (late) lateOnes++
    left -= 3
  }
  simulation.dispose()
  expect(guard.hits, 'it did hit the wall').toBeGreaterThan(0)
  return { seed, highest: guard.highest, hits: guard.hits, stands, late: lateOnes }
}

/** The worst cases, for the report. */
export function describeWorst(kind: string, results: readonly BotResult[]): string {
  const highest = Math.max(...results.map((result) => result.highest))
  const hits = results.reduce((sum, result) => sum + result.hits, 0)
  const against = (what: Stand['what']): string => {
    const list = results.flatMap((result) => result.stands).filter((stand) => stand.what === what)
    return `${list.length} times against the ${what}${list.length ? `, at most ${Math.max(...list.map((stand) => stand.off)).toFixed(0)} degrees off square` : ''}`
  }
  const late = results.filter((result) => result.late > 0)
  const steeredIn = results.flatMap((result) => result.stands).filter((stand) => stand.steeredIn).length
  return `${kind}: ${results.length} runs, ${hits} hits, highest ${highest.toFixed(2)} m. R needed ${against('wall')} (${steeredIn} steered in after a hit under 45 degrees, and drove off when replayed from it); ${against('infield')}. Used the extra time to drive off from the infield: ${late.length ? late.map(({ seed }) => `${kind} ${seed}`).join(', ') : 'none'}`
}

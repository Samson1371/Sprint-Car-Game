import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { createDriverInput, loadPhysics, type Simulation, STEP, TestDriver } from '../src/core'
import { carConfig } from '../config/car'
import { LAP_LENGTH, locate, wrapAngle } from '../src/core/track/shape'
import { rotate } from '../src/core/math'
import type { RaceFrame } from '../src/shared/race'
import { ahead, type Controls, DEGREES, drive, driveTo, follow, holdKeys, newDrive, read, type Reading } from './support/driving'

beforeAll(loadPhysics)

const open: Simulation[] = []
function start(...options: Parameters<typeof newDrive>): Simulation {
  const simulation = newDrive(...options)
  open.push(simulation)
  return simulation
}
afterEach(() => {
  for (const simulation of open.splice(0)) simulation.dispose()
})

const touching = ({ car, events }: Readonly<RaceFrame>): boolean => car.scrape > 0 || events.some((event) => event.type === 'hit')

/** Steers for the wall at an angle, in radians, holding a speed. */
function atTheWall(angle: number, speed: number) {
  return (car: Reading): Controls => ({ steer: Math.min(1, Math.max(-1, (2 * wrapAngle(-angle - car.going) - car.slide) / 0.5)), gas: car.speed < speed ? 0.6 : 0.1 })
}

/** Keeps the nose turned a little into the wall, in radians, wherever the car is going. */
function leanOnWall(angle: number) {
  return (car: Reading): Controls => ({ steer: Math.min(1, Math.max(-1, 3 * wrapAngle(-angle - car.pointing))) })
}

/** How far the car's outline reaches out from the inside edge of the clay, in metres, at the height of the tires. */
function reach({ car }: Readonly<RaceFrame>): number {
  const spot = { along: 0, out: 0, heading: 0 }
  return Math.max(...carConfig.outline.points.map(([x, z]) => {
    const turned = rotate(car.rotation, { x, y: trackConfig.wall.touchHeight, z })
    return locate(car.position.x + turned.x, car.position.z + turned.z, spot).out + carConfig.outline.rounding
  }))
}

/** Speeds in metres a second, angles in degrees, and places around the lap. */
const hits = [20, 32].flatMap((speed) => [12, 25, 40, 50, 65, 85].map((angle, i) => ({ speed, angle, along: [60, 196, 250, LAP_LENGTH - 1][i % 4]! })))

describe('hitting the wall (AC-1.12)', () => {
  it.each(hits)('at $speed m/s and $angle degrees, $along m around: slows or turns, stays down, and drives off', ({ speed, angle, along }) => {
    const simulation = start()
    // Close enough to the wall that it gets there at the speed asked for.
    driveTo(simulation, along, { out: 15.5 - Math.min(12, 1.6 + angle / 5), speed })
    let before = read(simulation.frame)
    let hitAngle = 0
    let frame = simulation.frame
    drive(simulation, 5, atTheWall(angle / DEGREES, speed), (car, now) => {
      frame = now
      if (touching(now)) {
        hitAngle = Math.max(-before.going, -before.pointing) * DEGREES
        return true
      }
      before = car
      return false
    })
    expect(touching(frame), 'it got to the wall').toBe(true)

    let highest = 0
    let lowest = 0
    let furthest = 0
    let tipped = 1
    const watch = (car: Reading, now: Readonly<RaceFrame>): void => {
      highest = Math.max(highest, car.height)
      lowest = Math.min(lowest, car.height)
      tipped = Math.min(tipped, car.upright)
      furthest = Math.max(furthest, reach(now))
    }
    const after = drive(simulation, 0.5, () => ({}), (car, now) => {
      watch(car, now)
      return false
    })
    expect(after.speed).toBeLessThan(before.speed)
    const canDrive = follow(8.5, 11)
    let driven = 0
    let last = after.along
    drive(simulation, 12, canDrive, (car, now) => {
      watch(car, now)
      driven += ahead(last, car.along)
      last = car.along
      return driven > 10 && car.speed > 3
    })
    // Only a nose-in stop may need R.
    if (hitAngle < 45) expect(driven, 'metres driven away').toBeGreaterThan(10)
    expect(highest, 'metres off the ground').toBeLessThan(0.8)
    expect(lowest).toBeGreaterThan(-0.15)
    expect(tipped).toBeGreaterThan(0.7)
    expect(furthest - trackConfig.wall.out, 'metres into the wall').toBeLessThan(0.3)
    expect(simulation.recoveries).toBe(0)
  })

  it('costs speed to lean on it: holding the gas flat along the wall is slower than a clean lap', () => {
    const bestLap = (controls: (car: Reading) => Controls, seconds: number): number => {
      const simulation = start()
      drive(simulation, seconds, controls)
      expect(simulation.frame.lap.best, 'it finished a lap').not.toBeNull()
      return simulation.frame.lap.best!
    }
    const clean = start()
    const driver = new TestDriver()
    const input = createDriverInput()
    for (let i = 0; i < 60 / STEP; i++) {
      driver.drive(clean.frame, input)
      clean.step(input)
    }
    const riding = [0.01, 0.04, 0.12].map((angle) => bestLap((car) => ({ ...leanOnWall(angle)(car), gas: 1 }), 60))
    expect(Math.min(...riding)).toBeGreaterThan(1.05 * clean.frame.lap.best!)
  })

  // The old wall, made of separate boxes, could stop a car dead at every one of these speeds.
  it.each([12, 18, 26, 32, 60])('has no seams and is never silent, leaning on it at up to %s m/s', (speed) => {
    for (const angle of [0.03, 0.08, 0.14]) {
      const simulation = start()
      driveTo(simulation, 70, { out: 15.5, speed: Math.min(speed, 16) })
      const lean = leanOnWall(angle)
      const along = (car: Reading): number => car.speed * Math.cos(car.going)
      let before = read(simulation.frame)
      const into = [0, 0, 0]
      let worst = 0
      let touches = 0
      let silent = 0
      let longestSilence = 0
      drive(simulation, 45, (car) => ({ ...lean(car), gas: Math.min(1, Math.max(0.25, 0.4 + (speed - car.speed) * 0.2)) }), (car, frame) => {
        const pressed = trackConfig.wall.out - reach(frame) < 0.02
        if (pressed) {
          touches++
          worst = Math.max(worst, along(before) - along(car) - Math.max(...into))
        }
        into.shift()
        into.push(Math.max(0, -car.speed * Math.sin(car.going)))
        silent = pressed && car.speed > 3 && !touching(frame) ? silent + STEP : 0
        longestSilence = Math.max(longestSilence, silent)
        before = car
        return false
      })
      expect(touches).toBeGreaterThan(500)
      expect(worst, 'metres a second lost along the wall in one step, beyond the speed into it').toBeLessThan(0.5)
      expect(longestSilence, 'seconds').toBeLessThan(0.1)
    }
  })
})

describe('where the wall is (AC-1.10)', () => {
  it('stops the side of the car within 10 cm of the wall you see, all the way around', () => {
    const simulation = start()
    driveTo(simulation, 20, { out: 14.5, speed: 9 })
    const nearest: number[] = Array<number>(24).fill(Number.POSITIVE_INFINITY)
    // Keeps steering a little into the wall all the way around.
    const lean = leanOnWall(0.14)
    drive(simulation, 60, (car) => ({ ...lean(car), gas: car.speed < 9 ? 0.4 : 0.1 }), (car, frame) => {
      if (!frame.events.length && frame.car.scrape === 0) return false
      const place = Math.floor((car.along / LAP_LENGTH) * nearest.length) % nearest.length
      nearest[place] = Math.min(nearest[place]!, Math.abs(trackConfig.wall.out - reach(frame)))
      return false
    })
    expect(nearest.filter((gap) => !Number.isFinite(gap)), 'places it never touched the wall').toEqual([])
    expect(Math.max(...nearest)).toBeLessThan(0.1)
  })
})

describe('R (AC-1.13)', () => {
  it.each([
    ['nose-in at the wall', (simulation: Simulation) => void drive(simulation, 6, atTheWall(1.4, 15))],
    ['deep in the infield', (simulation: Simulation) => void drive(simulation, 7, () => ({ steer: 0.5, gas: 0.4 }))],
    ['spun around', (simulation: Simulation) => void drive(simulation, 4, () => ({ steer: 1, gas: 1 }))],
    ['at speed', (simulation: Simulation) => void driveTo(simulation, 190, { speed: 24 })],
  ])('puts the car on the track %s, still and pointing the right way, and it drives off', (_, getThere) => {
    const simulation = start()
    getThere(simulation)
    simulation.reset()
    expect(simulation.frame.events).toContainEqual({ type: 'reset' })
    const car = read(simulation.frame)
    expect(car.speed).toBeCloseTo(0, 5)
    expect(car.pointing).toBeCloseTo(0, 2)
    expect(car.out).toBeCloseTo(trackConfig.start.out, 1)
    expect(Math.abs(car.height)).toBeLessThan(0.1)
    const away = drive(simulation, 3, follow(8.5, 12))
    expect(ahead(car.along, away.along)).toBeGreaterThan(6)
  })

  it('never gains ground', () => {
    const simulation = start()
    driveTo(simulation, 80)
    const before = read(simulation.frame).along
    drive(simulation, STEP, () => ({}))
    simulation.reset()
    expect(Math.abs(ahead(before, read(simulation.frame).along))).toBeLessThan(0.3)
  })
})

it('meets a wall with its tires where they are drawn (AC-1.10, 1.46)', () => {
  const { points, rounding } = carConfig.outline
  for (const { x, z, radius, halfWidth } of carConfig.wheels.filter((wheel) => wheel.rear)) {
    const side = Math.sign(x)
    const along = points.filter(([pointX, pointZ]) => pointX * side > 0 && Math.abs(pointZ - z) <= radius + 0.1)
    expect(along.length, 'outline points along the tire').toBeGreaterThanOrEqual(2)
    for (const [pointX] of along) expect(Math.abs(pointX * side + rounding - (Math.abs(x) + halfWidth))).toBeLessThan(0.03)
  }
})

it.each([0, 0.8])('comes off the wall with the gas flat and the steering held away from it, at %s help', (steeringHelp) => {
  const simulation = newDrive({ steeringHelp })
  driveTo(simulation, 60, { speed: 24, out: trackConfig.wall.out - 2.5 })
  let touched = false
  let on = 0
  holdKeys(simulation, 5, () => ({ gas: true, left: touched }), (car) => {
    const near = trackConfig.wall.out - car.out < 1.3
    touched ||= near
    if (near) on += STEP
  })
  expect(touched, "the test's own car reached the wall").toBe(true)
  expect(on).toBeLessThan(2.5)
  simulation.dispose()
})

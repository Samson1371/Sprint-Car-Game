import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { loadPhysics, type Simulation, STEP } from '../src/core'
import type { HeldKeys } from '../src/core/controls'
import { LAP_LENGTH } from '../src/core/track/shape'
import { DEGREES, drive, driveTo, follow, holdKeys, newDrive, type Reading, read } from './support/driving'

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

const BACK_MIDDLE = LAP_LENGTH / 2 + trackConfig.halfStraight
const gasHeld = (): Partial<HeldKeys> => ({ gas: true })
const gasTapped = (time: number): Partial<HeldKeys> => ({ gas: time % 0.6 < 0.3 })
const beforeR: Partial<HeldKeys>[] = [{ left: true }, { right: true }, { gas: true }, { left: true, gas: true }, { right: true, gas: true }]

describe('R lets go of the keys (AC-1.50)', () => {
  it.each([...beforeR, { brake: true, gas: true, left: true }])('after %o', (keys) => {
    const simulation = start()
    holdKeys(simulation, 2, keys)
    simulation.reset()
    holdKeys(simulation, STEP, {})
    const { steer, throttle, brake } = simulation.frame.car
    expect([steer, throttle, brake].map(Math.abs)).toEqual([0, 0, 0])
  })

  it('and a key still held counts from zero, as a new press', () => {
    const keys = { left: true, gas: true }
    const [fresh, again] = [start(), start()]
    holdKeys(again, 2, keys)
    again.reset()
    for (const simulation of [fresh, again]) holdKeys(simulation, 5 * STEP, keys)
    expect(again.frame.car.steer).toBeCloseTo(fresh.frame.car.steer, 3)
    expect(again.frame.car.throttle).toBeCloseTo(fresh.frame.car.throttle, 3)
  })
})

describe('straight on the gas with no steering key (AC-1.51)', () => {
  const cases = ([['held', gasHeld], ['tapped', gasTapped]] as const).flatMap(([name, gas]) => [null, ...beforeR].map((before) => ({ name, gas, before })))

  it.each(cases)('gas $name, after R from $before', ({ gas, before }) => {
    for (const seed of [1, 2, 3]) {
      const simulation = start({ seed })
      if (before) {
        holdKeys(simulation, 2, before)
        simulation.reset()
      }
      const from = read(simulation.frame)
      const end = holdKeys(simulation, 3, gas, (car) => {
        expect(Math.abs(car.out - from.out), 'metres to the side').toBeLessThan(0.5)
        expect(Math.abs(car.pointing) * DEGREES, 'degrees the nose turns').toBeLessThan(2)
      })
      expect(end.speed).toBeGreaterThan(6)
    }
  })
})

describe('steering on the keys (AC-1.52)', () => {
  /** Metres to the left of the same drive without the press, step by step for a second, and the biggest slide in degrees. */
  function press(side: 'left' | 'right', seconds: number, settle: number): { moved: number[]; slide: number } {
    const run = (keys: (time: number) => Partial<HeldKeys>): Reading[] => {
      const simulation = start()
      driveTo(simulation, BACK_MIDDLE - 41, { out: 9, speed: 25 })
      drive(simulation, 2, follow(9, 45), (car) => car.speed > 27 - 6.5 * settle)
      // Hands off until it goes straight, and at 27 m/s when the key goes down.
      holdKeys(simulation, settle, gasHeld)
      expect(Math.abs(read(simulation.frame).speed - 27)).toBeLessThan(1)
      const path: Reading[] = []
      holdKeys(simulation, 1, keys, (car) => void path.push(car))
      return path
    }
    const without = run(gasHeld)
    const pressed = run((time) => ({ gas: true, [side]: time < seconds - STEP / 2 }))
    return { moved: pressed.map((car, i) => without[i]!.out - car.out), slide: Math.max(...pressed.map((car) => Math.abs(car.slide))) * DEGREES }
  }

  it.each(['left', 'right'] as const)('a 0.1 s tap %s at 27 m/s moves the car a little, and that way', (side) => {
    for (const settle of [0.3, 0.45, 0.6]) {
      const toThatSide = press(side, 0.1, settle).moved.map((metres) => metres * (side === 'left' ? 1 : -1))
      expect(Math.max(...toThatSide)).toBeGreaterThan(0.01)
      expect(Math.max(...toThatSide)).toBeLessThan(0.15)
      expect(Math.min(...toThatSide)).toBeGreaterThan(-0.01)
    }
  })

  it.each(['left', 'right'] as const)('a 0.3 s press %s slides it no more than 5 degrees, and moves it further than a tap', (side) => {
    const long = press(side, 0.3, 0.3)
    expect(long.slide).toBeLessThan(5)
    const sign = side === 'left' ? 1 : -1
    expect(Math.max(...long.moved.map((metres) => metres * sign))).toBeGreaterThan(2 * Math.max(...press(side, 0.1, 0.3).moved.map((metres) => metres * sign)))
  })
})

describe('catching a 20 degree slide on the keys (AC-1.53)', () => {
  /** Seconds from 20 degrees to under 5 with the right key down, measured the same way on 257ab01. */
  const before = { gas: { 12: 0.617, 16: 0.567, 20: 0.517, 24: 0.508 }, 'no gas': { 12: 0.55, 16: 0.508, 20: 0.467, 24: 0.458 } }

  it.each(Object.entries(before).flatMap(([gas, times]) => Object.entries(times).map(([speed, time]) => ({ gas, speed: Number(speed), time }))))('at $speed m/s with $gas takes no longer than $time s', ({ gas, speed, time }) => {
    const simulation = start()
    driveTo(simulation, BACK_MIDDLE - 30, { out: 12, speed })
    const thrown = holdKeys(simulation, 3, { gas: true, left: true }, (car) => car.slide * DEGREES >= 20)
    expect(thrown.slide * DEGREES).toBeGreaterThanOrEqual(20)
    let steps = 0
    holdKeys(simulation, 2, { gas: gas === 'gas', right: true }, (car) => {
      steps++
      return car.slide * DEGREES < 5
    })
    expect(steps * STEP).toBeLessThan(time + STEP / 2)
  })
})

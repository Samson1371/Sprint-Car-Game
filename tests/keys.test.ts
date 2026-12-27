import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { loadPhysics, type Simulation, STEP } from '../src/core'
import type { HeldKeys } from '../src/core/controls'
import { KeyRamp } from '../src/core/keyRamp'
import { LAP_LENGTH, wrapAngle } from '../src/core/track/shape'
import type { RaceFrame } from '../src/shared/race'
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

describe('straight on the gas from other stops on the front straight (AC-1.51)', () => {
  const stops = [-23, -10, 0].flatMap((x) => (['held', 'tapped'] as const).map((name) => ({ x, name, gas: name === 'held' ? gasHeld : gasTapped })))

  // A car hardly ever stands exactly along the track. The help can't see the track, so it goes the way the car stands.
  it.each(stops)('braked to a stop, $x m from the middle of the straight, gas $name: goes the way it stands', ({ x, gas }) => {
    const simulation = start()
    driveTo(simulation, (trackConfig.halfStraight + x - 6 + LAP_LENGTH) % LAP_LENGTH, { speed: 6 })
    drive(simulation, 8, () => ({ brake: 0.12 }), (car) => car.speed < 0.05)
    const from = read(simulation.frame)
    expect(from.speed).toBeLessThan(0.05)
    expect(Math.abs(from.pointing) * DEGREES, 'degrees it stands off the track').toBeLessThan(2)
    const end = holdKeys(simulation, 3, gas, (car) => {
      const straightOn = from.out - Math.abs(car.x - from.x) * Math.tan(from.pointing)
      expect(Math.abs(car.out - straightOn), 'metres to the side').toBeLessThan(0.5)
      expect(Math.abs(car.pointing - from.pointing) * DEGREES, 'degrees the nose turns').toBeLessThan(2)
    })
    expect(end.speed).toBeGreaterThan(6)
  })
})

describe('hands off on a straight (AC-1.51)', () => {
  const rolls = [10, 12, 14].flatMap((speed) => [true, false].map((gas) => ({ speed, gas })))

  it.each(rolls)('rolling straight at $speed m/s, gas $gas: it does not veer', ({ speed, gas }) => {
    for (const middle of [BACK_MIDDLE, trackConfig.halfStraight]) {
      for (const out of [6, 8.5, 11]) {
        const simulation = start()
        const from = driveTo(simulation, middle, { out, speed })
        holdKeys(simulation, 2.5, () => ({ gas: gas && read(simulation.frame).speed < speed }), (car) => {
          expect(Math.abs(car.going - from.going) * DEGREES, 'degrees it turns').toBeLessThan(3)
        })
      }
    }
  })
})

describe('steering on the keys (AC-1.52)', () => {
  /** Metres to the left of the same drive without the press, step by step for a second, and the biggest slide in degrees. */
  function press(side: 'left' | 'right', seconds: number, settle: number, { middle = BACK_MIDDLE, out = 9, gas = true } = {}): { moved: number[]; slide: number } {
    const run = (keys: (time: number) => Partial<HeldKeys>): Reading[] => {
      const simulation = start()
      driveTo(simulation, middle - 41, { out, speed: settle < 1 ? 25 : 19 })
      drive(simulation, 2, follow(out, 45), (car) => car.speed > 27 - (settle < 1 ? 6.5 : 8) * settle)
      // Hands off until it goes straight, and at 27 m/s when the key goes down.
      holdKeys(simulation, settle, gasHeld)
      expect(Math.abs(read(simulation.frame).speed - 27)).toBeLessThan(1)
      const path: Reading[] = []
      holdKeys(simulation, 1, keys, (car) => void path.push(car))
      return path
    }
    const without = run(() => ({ gas }))
    const pressed = run((time) => ({ gas, [side]: time < seconds - STEP / 2 }))
    return { moved: pressed.map((car, i) => without[i]!.out - car.out), slide: Math.max(...pressed.map((car) => Math.abs(car.slide))) * DEGREES }
  }

  it.each(['left', 'right'] as const)('a 0.1 s tap %s at 27 m/s moves the car a little, and that way', (side) => {
    for (const settle of [0.3, 0.45, 0.6, 1]) {
      const toThatSide = press(side, 0.1, settle).moved.map((metres) => metres * (side === 'left' ? 1 : -1))
      expect(Math.max(...toThatSide)).toBeGreaterThan(0.01)
      expect(Math.max(...toThatSide)).toBeLessThan(0.15)
      expect(Math.min(...toThatSide)).toBeGreaterThan(-0.01)
    }
  })

  // The hold keeps its line through a tap and only turns it. Taking a new one would lose the correction it was making.
  const places = [BACK_MIDDLE, trackConfig.halfStraight].flatMap((middle) => [6, 9].flatMap((out) => [true, false].map((gas) => ({ middle, out, gas }))))
  it.each(places)('a tap keeps the line and goes toward its key, $out m out, gas $gas, straight around $middle m', (place) => {
    const [left, right] = (['left', 'right'] as const).map((side) => press(side, 0.1, 1, place).moved.map((metres) => metres * (side === 'left' ? 1 : -1)))
    for (const toThatSide of [left!, right!]) {
      expect(toThatSide.at(-1)).toBeGreaterThan(0.01)
      expect(Math.max(...toThatSide)).toBeLessThan(0.15)
      expect(Math.min(...toThatSide)).toBeGreaterThan(-0.01)
    }
  })

  it.each(['left', 'right'] as const)('a 0.3 s press %s slides it no more than 5 degrees, and moves it further than a tap', (side) => {
    const long = press(side, 0.3, 0.3)
    expect(long.slide).toBeLessThan(5)
    expect(press(side, 0.3, 1).slide, 'after a second with hands off').toBeLessThan(5)
    const sign = side === 'left' ? 1 : -1
    expect(Math.max(...long.moved.map((metres) => metres * sign))).toBeGreaterThan(2 * Math.max(...press(side, 0.1, 0.3).moved.map((metres) => metres * sign)))
  })
})

describe('holding a key builds up (AC-1.52)', () => {
  it('and a short press steers more in the corners than at speed', () => {
    const [corner, fast] = [15, 27].map((speed) => {
      const ramp = new KeyRamp()
      for (let i = 0; i < 0.1 / STEP; i++) ramp.step({ left: true, right: false, gas: false, brake: false }, 1, STEP, { speed, slide: 0 })
      return ramp.steer
    })
    expect(corner).toBeGreaterThan(2 * fast!)
  })

  it.each([0, 5, 12, 20, 25, 35])('to full steering in at least 0.4 s at %s m/s, and gets there', (speed) => {
    for (const keys of [{ left: true }, { right: true }]) {
      const ramp = new KeyRamp()
      let seconds = 0
      while (Math.abs(ramp.steer) < 1 && seconds < 2) {
        ramp.step({ left: false, right: false, gas: false, brake: false, ...keys }, 1, STEP, { speed, slide: 0 })
        seconds += STEP
      }
      expect(seconds).toBeGreaterThanOrEqual(0.4)
      expect(seconds).toBeLessThan(0.8)
    }
  })
})

/** Drives into a turn, holds left until the car turns faster than the lane asks, and lets go. The gas key keeps the speed. */
function letGoInTurn(speed: number, { along, out }: { along: number; out: number }): { simulation: Simulation; gas: () => Partial<HeldKeys> } {
  const enough = { 8: 25, 14: 27, 16: 31 }[speed]! / DEGREES
  const simulation = start()
  driveTo(simulation, along, { out, speed })
  const gas = (): Partial<HeldKeys> => ({ gas: read(simulation.frame).speed < speed })
  const going: number[] = []
  const turning = (): number => (going.length > 12 ? wrapAngle(going.at(-1)! - going.at(-13)!) / (12 * STEP) : 0)
  const course = ({ car }: Readonly<RaceFrame>): number => Math.atan2(car.velocity.x, car.velocity.z)
  holdKeys(simulation, 0.4, gas, (_, frame) => void going.push(course(frame)))
  let steps = 0
  holdKeys(simulation, 2, () => ({ ...gas(), left: true }), (_, frame) => {
    going.push(course(frame))
    return ++steps >= 6 && turning() >= enough
  })
  expect(turning(), "the test's own driver turned in").toBeGreaterThanOrEqual(enough)
  return { simulation, gas }
}

const TURN = (LAP_LENGTH - 4 * trackConfig.halfStraight) / 2
/** `through` a turn, 0 to 1. */
const inTurn = (turn: 1 | 2, through: number, out: number): { along: number; out: number } => ({ along: (turn === 1 ? 2 : 4) * trackConfig.halfStraight + (turn === 1 ? 0 : TURN) + through * TURN, out })

describe('letting go in a turn (AC-1.57)', () => {
  /** Three quarters of what it was on 257ab01, on average over these releases, in degrees. */
  it.each([[8, 17.6], [14, 13.8], [16, 14.1]])('from %s m/s the car keeps coming around for a second, by %s degrees or more', (speed, least) => {
    const places = ([1, 2] as const).flatMap((turn) => [0.12, 0.35].flatMap((through) => [6, 9].map((out) => inTurn(turn, through, out))))
    const changes = places.map((place) => {
      const { simulation, gas } = letGoInTurn(speed, place)
      const before = simulation.frame.car.velocity
      const course = Math.atan2(before.x, before.z)
      holdKeys(simulation, 1, gas)
      const { x, z } = simulation.frame.car.velocity
      return wrapAngle(Math.atan2(x, z) - course) * DEGREES
    })
    expect(changes.reduce((sum, change) => sum + change, 0) / changes.length).toBeGreaterThanOrEqual(least)
  })

  const taps = [8, 14, 16].flatMap((speed) => [inTurn(1, 0.12, 7), inTurn(2, 0.3, 7)].flatMap((place) => [0.25, 0.6].map((wait) => ({ speed, place, wait, along: Math.round(place.along) }))))
  it.each(taps)('a tap goes toward its key: $speed m/s, $along m around, $wait s after letting go', ({ speed, place, wait }) => {
    const end = (keys: Partial<HeldKeys>, seconds: number): { x: number; z: number; course: number } => {
      const { simulation, gas } = letGoInTurn(speed, place)
      holdKeys(simulation, wait, gas)
      holdKeys(simulation, 1, (time) => ({ ...gas(), ...(time < seconds - STEP / 2 ? keys : {}) }))
      const { position, velocity } = simulation.frame.car
      return { x: position.x, z: position.z, course: Math.atan2(velocity.x, velocity.z) }
    }
    const without = end({}, 0)
    for (const seconds of [0.1, 0.2]) {
      const left = (car: { x: number; z: number }): number => (car.x - without.x) * Math.cos(without.course) - (car.z - without.z) * Math.sin(without.course)
      expect(left(end({ left: true }, seconds)), `left for ${seconds} s`).toBeGreaterThan(0.01)
      expect(left(end({ right: true }, seconds)), `right for ${seconds} s`).toBeLessThan(-0.01)
    }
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

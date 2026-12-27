import { defaultSettings } from '../../config/settings'
import { trackConfig } from '../../config/track'
import { createDriverInput, type DriverInput, Simulation, type SimulationOptions, STEP } from '../../src/core'
import type { HeldKeys } from '../../src/core/controls'
import { clamp, headingOf, readAxes } from '../../src/core/math'
import { heightAt } from '../../src/core/track/ground'
import { LAP_LENGTH, locate, placeAt, wrapAngle } from '../../src/core/track/shape'
import type { RaceFrame } from '../../src/shared/race'

export const DEGREES = 180 / Math.PI

/** A drive as a first-time player gets it, unless told otherwise. */
export function newDrive(options: Partial<SimulationOptions> = {}): Simulation {
  return new Simulation({ seed: 1, steeringHelp: defaultSettings.steeringHelp, ...options })
}

/** Where the car is and what it does, worked out from its place, rotation and velocity only. */
export interface Reading {
  x: number
  z: number
  /** Metres from the ground right under the car. */
  height: number
  /** 1 when level, 0 on its side. */
  upright: number
  along: number
  out: number
  speed: number
  /** Radians from the way the track runs. Positive is to the left. */
  pointing: number
  going: number
  /** Positive when the nose points left of where the car goes. */
  slide: number
}

export function read({ car }: Readonly<RaceFrame>): Reading {
  const { x, y, z } = car.position
  const { along, out, heading } = locate(x, z, { along: 0, out: 0, heading: 0 })
  const axes = readAxes(car.rotation, { left: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: 0 } })
  const nose = headingOf(car.rotation)
  const speed = Math.hypot(car.velocity.x, car.velocity.z)
  const course = speed > 1 ? Math.atan2(car.velocity.x, car.velocity.z) : nose
  return { x, z, height: y - heightAt(x, z), upright: axes.up.y, along, out, speed, pointing: wrapAngle(nose - heading), going: wrapAngle(course - heading), slide: wrapAngle(nose - course) }
}

/** Metres from one lap position to another, positive in the racing direction. */
export function ahead(from: number, to: number): number {
  return to - from - LAP_LENGTH * Math.round((to - from) / LAP_LENGTH)
}

export type Controls = Partial<Pick<DriverInput, 'steer' | 'gas' | 'brake'>>

/** Drives until `stop` says so or the time is up. Returns the last reading, and how many seconds it took. */
export function drive(simulation: Simulation, seconds: number, controls: (car: Reading) => Controls, stop?: (car: Reading, frame: Readonly<RaceFrame>) => boolean): Reading & { seconds: number } {
  const input = createDriverInput()
  let car = read(simulation.frame)
  let steps = 0
  while (steps < seconds / STEP) {
    Object.assign(input, { steer: 0, gas: 0, brake: 0 }, controls(car))
    simulation.step(input)
    steps++
    car = read(simulation.frame)
    if (stop?.(car, simulation.frame)) break
  }
  return { ...car, seconds: steps * STEP }
}

/** Holds keys down as a player does. `look` sees the car after every step, and ends it early by returning true. */
export function holdKeys(simulation: Simulation, seconds: number, keys: Partial<HeldKeys> | ((time: number) => Partial<HeldKeys>), look?: (car: Reading, frame: Readonly<RaceFrame>) => boolean | void): Reading {
  const input = createDriverInput()
  const none = input.keys
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    input.keys = { ...none, ...(typeof keys === 'function' ? keys(i * STEP) : keys) }
    simulation.step(input)
    if (look?.(read(simulation.frame), simulation.frame)) break
  }
  return read(simulation.frame)
}

/** Largest front wheel angle, near enough to turn an angle into steering. */
const LOCK = 0.5
const FASTEST_IN_TURN = 17

/** Follows a line around the track. In the turns it goes no faster than is easy there. */
export function follow(out: number, speed: number, turnSpeed = FASTEST_IN_TURN) {
  // Learns the gas that holds the speed, as a foot does.
  let steady = 0.15
  return (car: Reading): Controls => {
    const soon = placeAt(car.along + Math.max(7, car.speed * 0.5), out)
    const track = placeAt(car.along, car.out).heading
    const wanted = wrapAngle(Math.atan2(soon.x - car.x, soon.z - car.z) - track)
    const steer = clamp((clamp(1.6 * wrapAngle(wanted - car.going), -0.3, 0.3) - car.slide) / LOCK, -1, 1)
    const half = (car.along + 25) % (LAP_LENGTH / 2)
    const nearTurn = half > 2 * trackConfig.halfStraight - 5 || half < 25
    const miss = (nearTurn ? Math.min(speed, turnSpeed) : speed) - car.speed
    steady = clamp(steady + miss * 0.0008, 0, 0.8)
    // Eases off when the back is far out, like anyone would.
    const ease = clamp(1.6 - Math.abs(car.slide) * 1.6, 0.05, 1)
    return { steer, gas: clamp((steady + miss * 0.12) * ease, 0, Math.min(1, 0.25 + car.speed * 0.05)), brake: miss < -2.5 ? 0.4 : 0 }
  }
}

/** Drives around to a place on the lap, at a steady speed when it gets there. */
export function driveTo(simulation: Simulation, along: number, { out = trackConfig.start.out as number, speed = 14 } = {}): Reading {
  let gone = 0
  let last = read(simulation.frame).along
  const line = follow(out, speed, Math.min(speed, FASTEST_IN_TURN))
  const car = drive(simulation, 120, line, (now) => {
    gone += ahead(last, now.along)
    last = now.along
    return gone > 30 && Math.abs(ahead(now.along, along)) < 1
  })
  if (Math.abs(ahead(car.along, along)) > 1) throw new Error(`the test's own driver never got to ${along} m`)
  return car
}

/** True once a car has gone around: sliding backward, or turned all the way in a big slide. */
export function spinWatch(): (car: Reading) => boolean {
  return (car) => Math.abs(car.slide) > Math.PI / 2 && car.speed > 1
}

export function everyNumberIsReal(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value)
  return value === null || typeof value !== 'object' || Object.values(value).every(everyNumberIsReal)
}

import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createDriverInput, loadPhysics, Simulation, STEP } from '../src/core'
import { RaceFlag } from '../src/view/ui/raceFlag'
import { DEGREES, driveTo, read } from './support/driving'

beforeAll(loadPhysics)

const open: Simulation[] = []
function start(): Simulation {
  const sim = new Simulation({ seed: 1, steeringHelp: 0.8, wrecks: true })
  open.push(sim)
  return sim
}
afterEach(() => {
  for (const sim of open.splice(0)) sim.dispose()
})

/** Drives the car into the outside wall at a controlled impact speed and angle (nose-first or tail-first). */
function slamWall(sim: Simulation, speed: number, angleDeg: number): void {
  driveTo(sim, 60, { out: 14.5, speed: 12 })
  const internal = sim as unknown as {
    car: {
      putAt(along: number, out: number): void
      body: {
        setRotation(q: { x: number; y: number; z: number; w: number }, wake: boolean): void
        setLinvel(v: { x: number; y: number; z: number }, wake: boolean): void
      }
    }
  }
  internal.car.putAt(60, 15.6)
  // On the front straight (+X forward, +Z outward to the wall), heading PI/2 is along +X;
  // reducing heading turns the nose outward toward +Z.
  const rad = angleDeg / DEGREES
  const vx = Math.cos(rad) * speed
  const vz = Math.sin(rad) * speed
  // Yaw the car to match the impact angle (or tail-first when angleDeg < 0).
  const yaw = Math.PI / 2 - rad
  internal.car.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
  internal.car.body.setLinvel({ x: vx, y: 0, z: vz }, true)
  const input = createDriverInput()
  for (let i = 0; i < 120; i++) {
    sim.step(input)
    if (sim.frame.wreck.kind !== 'none') break
  }
}

describe('sprint car wrecks, flips, and recovery', () => {
  it('survives a normal wall bump without breaking', () => {
    const sim = start()
    slamWall(sim, 14, 25) // ~5.9 m/s normal into wall -> solid brush, should not break
    expect(sim.frame.wreck.kind).toBe('none')
    expect(sim.recoveries).toBe(0)
  })

  it('breaks the front end on a hard nose-in wall slam and sends the push truck to push the car off', () => {
    const sim = start()
    slamWall(sim, 24, 30) // ~12 m/s normal into wall, nose-first
    expect(sim.frame.wreck.kind).toBe('front')
    expect(sim.frame.wreck.tow).toBe(false)
    expect(sim.frame.car.engineRpm).toBe(0)

    const flag = new RaceFlag()
    expect(flag.update(sim.frame, STEP)).toEqual({ flag: 'yellow', label: 'Caution', flash: true })

    // Step through settling, push truck approach, hooking, and push-off recovery.
    const stages = new Set<string>()
    const input = createDriverInput()
    for (let i = 0; i < 24 / STEP; i++) {
      sim.step(input)
      stages.add(sim.frame.wreck.stage)
      if (sim.frame.wreck.stage === 'recovering') {
        expect(sim.frame.wreck.truck.visible).toBe(true)
        expect(sim.frame.wreck.tow).toBe(false)
        break
      }
    }
    expect(stages.has('approaching')).toBe(true)
    expect(stages.has('hooking')).toBe(true)
    expect(stages.has('recovering')).toBe(true)
    expect(sim.recoveries).toBe(0)

    // R repairs the car immediately.
    sim.reset()
    expect(sim.frame.wreck.kind).toBe('none')
    expect(sim.frame.wreck.truck.visible).toBe(false)
  })

  it('breaks the rear end on a hard tail-first wall slam', () => {
    const sim = start()
    // Put the car angled so the rear bumper hits the wall first while sliding outward.
    const internal = sim as unknown as {
      car: {
        putAt(along: number, out: number): void
        body: {
          setRotation(q: { x: number; y: number; z: number; w: number }, wake: boolean): void
          setLinvel(v: { x: number; y: number; z: number }, wake: boolean): void
        }
      }
    }
    internal.car.putAt(60, 15.6)
    const yaw = Math.PI / 2 + 35 / DEGREES // Nose angled inward (-Z), tail angled outward (+Z)
    internal.car.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    internal.car.body.setLinvel({ x: 10, y: 0, z: 12 }, true)
    const input = createDriverInput()
    for (let i = 0; i < 120; i++) {
      sim.step(input)
      if (sim.frame.wreck.kind !== 'none') break
    }
    expect(sim.frame.wreck.kind).toBe('rear')
    expect(sim.frame.wreck.tow).toBe(false)
    expect(sim.recoveries).toBe(0)
  })

  it('flips the car on a severe high-speed wall hit, flies the red flag, and sends the wrecker to tow it off', () => {
    const sim = start()
    slamWall(sim, 30, 40) // ~19 m/s normal into wall -> flip!
    expect(sim.frame.wreck.kind).toBe('flipped')
    expect(sim.frame.wreck.tow).toBe(true)

    const flag = new RaceFlag()
    expect(flag.update(sim.frame, STEP)).toEqual({ flag: 'red', label: 'Red flag', flash: true })

    let minUpright = 1
    let sawTow = false
    const input = createDriverInput()
    for (let i = 0; i < 24 / STEP; i++) {
      sim.step(input)
      minUpright = Math.min(minUpright, read(sim.frame).upright)
      if (sim.frame.wreck.stage === 'recovering') {
        sawTow = true
        expect(sim.frame.wreck.truck.visible).toBe(true)
        expect(sim.frame.wreck.tow).toBe(true)
        break
      }
    }
    // The car actually rolled over past 90 degrees during the flip.
    expect(minUpright).toBeLessThan(0.1)
    expect(sawTow).toBe(true)
    expect(sim.recoveries).toBe(0)
  })
})

import { beforeAll, describe, expect, it } from 'vitest'
import { raceConfig } from '../config/race'
import { createDriverInput, loadPhysics, Simulation, STEP, TestDriver } from '../src/core'

beforeAll(loadPhysics)

interface Inside {
  car: {
    putAt(along: number, out: number): void
    body: {
      setRotation(q: { x: number; y: number; z: number; w: number }, wake: boolean): void
      setLinvel(v: { x: number; y: number; z: number }, wake: boolean): void
      translation(): { x: number; y: number; z: number }
    }
  }
  heat: { player: { progress: number }; bots: { progress: number }[]; clock: number }
}

const inside = (simulation: Simulation): Inside => simulation as unknown as Inside

/** Throws the car into the outside wall on the front straight, hard enough to flip it. */
function flip(simulation: Simulation): void {
  const { car } = inside(simulation)
  const angle = (40 * Math.PI) / 180, yaw = Math.PI / 2 - angle
  car.putAt(60, 15.6)
  car.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
  car.body.setLinvel({ x: Math.cos(angle) * 30, y: 0, z: Math.sin(angle) * 30 }, true)
  const input = createDriverInput()
  for (let i = 0; i < 120 && simulation.frame.wreck.kind === 'none'; i++) simulation.step(input)
  expect(simulation.frame.wreck.kind).toBe('flipped')
}

describe('a wreck in a heat race', () => {
  it('leaves the other cars racing and the clock running while the player is towed', () => {
    const simulation = new Simulation({ seed: 1, steeringHelp: 0.8, heat: true, wrecks: true })
    const input = createDriverInput()
    for (let i = 0; i < (raceConfig.countdown + 1) / STEP; i++) simulation.step(input)
    flip(simulation)
    const { heat, car } = inside(simulation)
    let towed = 0, stalled = 0, jump = 0
    let bot = heat.bots[0]!.progress, clock = heat.clock, last = { ...car.body.translation() }
    for (let i = 0; i < 40 / STEP && simulation.frame.wreck.kind !== 'none'; i++) {
      simulation.step(input)
      const { stage, kind } = simulation.frame.wreck as { stage: string; kind: string }
      const now = car.body.translation()
      if (kind !== 'none' && (stage === 'hooking' || stage === 'recovering')) {
        towed++
        jump = Math.max(jump, Math.hypot(now.x - last.x, now.z - last.z))
        if (heat.bots[0]!.progress === bot || heat.clock === clock) stalled++
      }
      bot = heat.bots[0]!.progress
      clock = heat.clock
      last = { ...now }
    }
    expect(towed).toBeGreaterThan(0)
    expect(stalled).toBe(0)
    // Neither the hook-up nor the tow throws the car across the ground.
    expect(jump).toBeLessThan(0.2)
    simulation.dispose()
  })
})

describe('after the checkered flag', () => {
  it('brings the car round by itself, whole and on the clay', () => {
    const simulation = new Simulation({ seed: 1, steeringHelp: 0.8, heat: true, wrecks: true })
    const driver = new TestDriver(), input = createDriverInput()
    for (let i = 0; i < 110 / STEP && !simulation.frame.heat!.finished; i++) {
      driver.drive(simulation.frame, input)
      simulation.step(input)
    }
    expect(simulation.frame.heat!.finished).not.toBeNull()
    const idle = createDriverInput()
    let inmost = Infinity
    for (let i = 0; i < 40 / STEP; i++) {
      simulation.step(idle)
      const { x, z } = simulation.frame.car.position
      const out = Math.abs(x) > 42 ? Math.hypot(Math.abs(x) - 42, z) - 26 : Math.abs(z) - 26
      if (i > 5 / STEP) inmost = Math.min(inmost, out)
    }
    expect(simulation.frame.wreck.kind).toBe('none')
    expect(inmost).toBeGreaterThan(0)
    expect(simulation.frame.car.speed).toBeLessThan(16)
    simulation.dispose()
  })
})

describe('cutting the infield in a heat race', () => {
  it('takes a whole lap off, so the finish stays on the line', () => {
    const simulation = new Simulation({ seed: 1, steeringHelp: 0.8, heat: true })
    const input = createDriverInput()
    for (let i = 0; i < (raceConfig.countdown + 0.2) / STEP; i++) simulation.step(input)
    const { car, heat } = inside(simulation)
    car.putAt(42 + 20, -4)
    simulation.step(input)
    car.putAt(42 + 45, 8)
    simulation.step(input)
    const lap = 2 * 84 + 2 * Math.PI * 34.5
    // 45 m past the middle of the front straight, less a whole number of laps.
    const off = (((heat.player.progress - 45) % lap) + lap) % lap
    expect(Math.min(off, lap - off)).toBeLessThan(1)
    expect(heat.player.progress).toBeLessThan(0)
    simulation.dispose()
  })
})

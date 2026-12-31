import { beforeAll, describe, expect, it } from 'vitest'
import { raceConfig } from '../config/race'
import { createDriverInput, loadPhysics, Simulation, STEP, TestDriver } from '../src/core'

beforeAll(loadPhysics)

const heat = (): Simulation => new Simulation({ seed: 1, steeringHelp: 0.8, heat: true })

/** Drives `seconds` of a heat. `gas` null hands the wheel to the test driver. */
function race(simulation: Simulation, seconds: number, gas: number | null, each?: () => void): void {
  const driver = new TestDriver(), input = createDriverInput()
  for (let i = 0; i < seconds / STEP; i++) {
    if (gas === null) driver.drive(simulation.frame, input)
    else input.gas = gas
    simulation.step(input)
    each?.()
  }
}

describe('heat race', () => {
  it('holds every car until the green flag, with the player last', () => {
    const simulation = heat()
    const start = structuredClone(simulation.frame)
    race(simulation, raceConfig.countdown - 0.1, 1)
    const { car, heat: now } = simulation.frame
    expect(Math.hypot(car.position.x - start.car.position.x, car.position.z - start.car.position.z)).toBeLessThan(0.3)
    expect(now!.bots.map((bot) => bot.position)).toEqual(start.heat!.bots.map((bot) => bot.position))
    expect(now!.place).toBe(4)
    simulation.dispose()
  })

  it('runs bots that all finish their laps on the clay without driving through each other', () => {
    const simulation = heat()
    let closest = Infinity, inmost = Infinity, outmost = 0
    race(simulation, 110, 0, () => {
      const [a, b, c] = simulation.frame.heat!.bots
      for (const [one, two] of [[a, b], [a, c], [b, c]]) closest = Math.min(closest, Math.hypot(one!.position.x - two!.position.x, one!.position.z - two!.position.z))
      for (const { position } of [a!, b!, c!]) {
        const out = Math.abs(position.x) > 42 ? Math.hypot(Math.abs(position.x) - 42, position.z) - 26 : Math.abs(position.z) - 26
        inmost = Math.min(inmost, out)
        outmost = Math.max(outmost, out)
      }
    })
    // The player sat still, so all three are done and it is last.
    expect(simulation.frame.heat!.place).toBe(4)
    expect(closest).toBeGreaterThan(1.5)
    expect(inmost).toBeGreaterThan(2)
    expect(outmost).toBeLessThan(14.5)
    simulation.dispose()
  })

  it('lets a quick driver bump through the field, finish five laps and be given a place', () => {
    const simulation = heat()
    let hits = 0, closest = Infinity
    race(simulation, 110, null, () => {
      const { car, events, heat: now } = simulation.frame
      for (const { position } of now!.bots) closest = Math.min(closest, Math.hypot(position.x - car.position.x, position.z - car.position.z))
      hits += events.filter((event) => event.type === 'hit').length
    })
    // It runs into the others, and bounces off without driving through them.
    expect(hits).toBeGreaterThan(0)
    expect(closest).toBeGreaterThan(1.2)
    const { finished } = simulation.frame.heat!
    expect(finished, `lap ${simulation.frame.heat!.lap}, ${hits} hits`).not.toBeNull()
    expect(finished!.seconds).toBeGreaterThan(60)
    expect(simulation.recoveries).toBe(0)
    simulation.dispose()
  })

  it('keeps the car on its grid box when reset during the countdown and closes the pit gates', () => {
    const simulation = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true, heat: true })
    try {
      const start = structuredClone(simulation.frame.car.position)
      simulation.reset()
      expect(simulation.frame.car.position.x).toBeCloseTo(start.x, 3)
      expect(simulation.frame.car.position.z).toBeCloseTo(start.z, 3)
      expect(simulation.frame.pit.pushRig.visible).toBe(false)
    } finally {
      simulation.dispose()
    }
  })

  it('clamps bumped bots inside the outside concrete wall', () => {
    const simulation = heat()
    try {
      race(simulation, raceConfig.countdown + 0.1, 0)
      const internal = simulation as unknown as {
        car: { putAt(along: number, out: number): void }
        heat: { bots: { progress: number; out: number }[] }
      }
      const bot = internal.heat.bots[0]!
      bot.out = 15.9
      // Place the player just inside the bot, overlapping it outward toward the wall.
      internal.car.putAt(bot.progress + 42, bot.out - 0.8)
      simulation.step(createDriverInput())
      expect(bot.out).toBeLessThanOrEqual(16.0)
      expect(bot.out).toBeGreaterThanOrEqual(1.0)
    } finally {
      simulation.dispose()
    }
  })

  it('does not inflate HUD place or lap while cutting through the infield, and syncs on reset', () => {
    const simulation = heat()
    try {
      race(simulation, raceConfig.countdown + 0.2, 0)
      const internal = simulation as unknown as {
        car: { putAt(along: number, out: number): void }
      }
      expect(simulation.frame.heat!.place).toBe(4)
      // Drop the car onto the infield grass and advance it ahead of the bots.
      internal.car.putAt(42 + 60, -4)
      simulation.step(createDriverInput())
      expect(simulation.frame.heat!.place).toBe(4)
      expect(simulation.frame.heat!.lap).toBe(1)
      simulation.reset()
      simulation.step(createDriverInput())
      expect(simulation.frame.heat!.place).toBe(4)
    } finally {
      simulation.dispose()
    }
  })
})

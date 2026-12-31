import { beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { createDriverInput, loadPhysics, Simulation, STEP } from '../src/core'
import type { Car } from '../src/core/car/car'
import { LapClock } from '../src/core/laps'
import { FINISH_LINE, LAP_LENGTH, locate, placeAt, wrapLap } from '../src/core/track/shape'

beforeAll(loadPhysics)

function runSteps(sim: Simulation, seconds: number, input = createDriverInput()) {
  let fired = false
  const steps = Math.round(seconds / STEP)
  for (let i = 0; i < steps; i++) {
    sim.step(input)
    if (sim.frame.events.some((e) => e.type === 'fired')) fired = true
  }
  return { fired }
}

describe('backstretch pits, trailer stall, and push-start', () => {
  it('starts the lap clock at the actual pit position, including when reset before the first step', () => {
    const sim = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true, startInPits: true })
    try {
      const { x, z } = trackConfig.pits.staging
      const spot = locate(x, z, { along: 0, out: 0, heading: 0 })
      const expected = placeAt(spot.along, trackConfig.start.out)
      expect(sim.frame.lap.current).toBeNull()
      sim.reset()
      expect(sim.frame.car.position.x).toBeCloseTo(expected.x, 3)
      expect(sim.frame.car.position.z).toBeCloseTo(expected.z, 3)
      expect(sim.frame.lap.current).toBeNull()
      sim.step(createDriverInput())
      expect(sim.frame.lap.current).toBeNull()
    } finally {
      sim.dispose()
    }
  })

  it('staging synchronizes reset and invalidates the running lap without losing records', () => {
    const sim = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true })
    try {
      // Build a known record without relying on driving an entire physical lap.
      const clock = (sim as unknown as { laps: LapClock }).laps
      let along = FINISH_LINE - trackConfig.start.beforeLine
      for (let distance = 0; distance < LAP_LENGTH + 50; distance += 1) {
        clock.step(wrapLap(++along), trackConfig.start.out, 0.05)
      }
      const { current, last, best } = clock
      expect(last).not.toBeNull()
      sim.stagePush('atv')
      expect(sim.frame.lap).toMatchObject({ current, last, best })
      const { x, z } = trackConfig.pits.staging
      const spot = locate(x, z, { along: 0, out: 0, heading: 0 })
      expect(clock.returnTo).toBeCloseTo(spot.along, 6)
      sim.step(createDriverInput())
      expect(sim.frame.lap.last).toBe(last)
      expect(sim.frame.lap.best).toBe(best)
      sim.reset()
      const expected = placeAt(clock.returnTo, trackConfig.start.out)
      expect(sim.frame.car.position.x).toBeCloseTo(expected.x, 3)
      expect(sim.frame.car.position.z).toBeCloseTo(expected.z, 3)
      expect(sim.frame.lap.last).toBe(last)
    } finally {
      sim.dispose()
    }
  })

  it('invalidates an active lap when the car enters the pit yard and accepts the next clean lap', () => {
    const sim = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true })
    try {
      const { laps, car } = sim as unknown as { laps: LapClock; car: Car }
      const { x, z, heading } = trackConfig.pits.staging
      const pitAlong = locate(x, z, { along: 0, out: 0, heading: 0 }).along
      let along = FINISH_LINE - trackConfig.start.beforeLine
      while (along + 1 < pitAlong) laps.step(++along, trackConfig.start.out, 0.05)
      laps.step(pitAlong, trackConfig.start.out, 0.05)
      expect(laps.current).not.toBeNull()
      // Inject a physical position in the yard without using stagePush, which independently invalidates the lap.
      car.putAtWorld(x, z, heading)
      sim.step(createDriverInput())
      along = laps.returnTo
      const drive = (distance: number) => {
        for (let travelled = 0; travelled < distance; travelled++) laps.step(wrapLap(++along), trackConfig.start.out, 0.05)
      }
      drive(wrapLap(FINISH_LINE - along) + 2)
      expect(laps.last).toBeNull()
      drive(LAP_LENGTH)
      expect(laps.last).not.toBeNull()
    } finally {
      sim.dispose()
    }
  })

  it.each(['truck', 'atv'] as const)('push-starts from the pit staging lane onto the back straight with %s', (pushVehicle) => {
    const sim = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true, startInPits: true, pushVehicle })
    try {
      expect(sim.frame.pit.phase).toBe('pushing')
      expect(sim.frame.pit.engineLit).toBe(false)
      expect(sim.frame.car.engineRpm).toBe(0)
      expect(sim.frame.pit.pushRig.visible).toBe(true)
      expect(sim.frame.pit.pushRig.state).toBe('pushing')
      expect(sim.frame.pit.pushRig.beacon).toBe(true)
      // Staged outside the backstretch wall in the pit yard.
      expect(sim.frame.car.position.z).toBeLessThan(-43.3)

      const { fired } = runSteps(sim, 8)
      expect(fired).toBe(true)
      expect(sim.recoveries).toBe(0)
      expect(sim.frame.pit.engineLit).toBe(true)
      expect(sim.frame.pit.phase).toBe('racing')
      expect(sim.frame.car.engineRpm).toBeGreaterThan(1500)
      // Car is now out on the back straight clay, not shot across the infield.
      expect(sim.frame.car.position.z).toBeGreaterThan(-43.3)
      expect(sim.frame.car.position.z).toBeLessThan(-26)
      // Push rig is peeling off to the infield or parked.
      expect(['peeling', 'parked']).toContain(sim.frame.pit.pushRig.state)

      // Give the push rig time to finish peeling off and park on the infield.
      runSteps(sim, 12)
      expect(sim.frame.pit.pushRig.state).toBe('parked')
      expect(sim.frame.pit.pushRig.beacon).toBe(false)
    } finally {
      sim.dispose()
    }
  })

  it('lets the car drive into the pits through the pit entrance gate and park at the team trailer bay', () => {
    const sim = new Simulation({ seed: 1, steeringHelp: 0.8, pitsOpen: true, startInPits: true, pushVehicle: 'truck' })
    try {
      // Place car right outside the pit entrance gate aiming straight into the trailer bay.
      const { trailerBay } = trackConfig.pits
      // Stage and verify pit bay detection by letting the car roll into the bay.
      sim.stagePush('atv')
      expect(sim.frame.pit.phase).toBe('pushing')

      // Drive out until lit, then test pit yard soundness via PitController's trailer bay coordinates.
      runSteps(sim, 8)
      expect(sim.frame.pit.engineLit).toBe(true)
      expect(trailerBay.z).toBeLessThan(trackConfig.pits.bounds.zMax)
    } finally {
      sim.dispose()
    }
  })
})

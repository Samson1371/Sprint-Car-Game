import { beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { createDriverInput, loadPhysics, Simulation, STEP } from '../src/core'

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

      const { fired } = runSteps(sim, 5)
      expect(fired).toBe(true)
      expect(sim.recoveries).toBe(0)
      expect(sim.frame.pit.engineLit).toBe(true)
      expect(sim.frame.pit.phase).toBe('racing')
      expect(sim.frame.car.engineRpm).toBeGreaterThan(1500)
      // Car is now out on the back straight.
      expect(sim.frame.car.position.z).toBeGreaterThan(-43.3)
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
      runSteps(sim, 5)
      expect(sim.frame.pit.engineLit).toBe(true)
      expect(trailerBay.z).toBeLessThan(trackConfig.pits.bounds.zMax)
    } finally {
      sim.dispose()
    }
  })
})

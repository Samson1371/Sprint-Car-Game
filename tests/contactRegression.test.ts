import { beforeAll, expect, it } from 'vitest'
import { loadPhysics, STEP } from '../src/core'
import { createRandom } from '../src/core/random'
import { DEGREES, drive, newDrive, read } from './support/driving'
import { wildDriver } from './support/guard'

beforeAll(loadPhysics)

it('reproduces the shallow wall-contact setup from wild seed 104', () => {
  const simulation = newDrive({ seed: 104 })
  try {
    drive(simulation, 1345 * STEP, wildDriver(createRandom(104)))
    const car = read(simulation.frame)
    expect(-car.pointing * DEGREES).toBeGreaterThan(37)
    expect(-car.pointing * DEGREES).toBeLessThan(38)
    expect(car.speed).toBeGreaterThan(0)
  } finally {
    simulation.dispose()
  }
})
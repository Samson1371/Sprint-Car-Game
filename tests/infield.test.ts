import { beforeAll, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { loadPhysics } from '../src/core'
import { clamp } from '../src/core/math'
import { locate, placeAt, wrapAngle } from '../src/core/track/shape'
import { drive, driveTo, newDrive } from './support/driving'

beforeAll(loadPhysics)

/** Where a marker tire in turn one stands, counted from the start of the turn. */
function markerTire(index: number): { x: number; z: number; along: number } {
  const { firstDegrees, stepDegrees, out } = trackConfig.infield.markerTires
  const angle = ((firstDegrees + index * stepDegrees) * Math.PI) / 180
  const radius = trackConfig.insideRadius + out
  const x = trackConfig.halfStraight + Math.sin(angle) * radius
  const z = Math.cos(angle) * radius
  return { x, z, along: locate(x, z, { along: 0, out: 0, heading: 0 }).along }
}

// The springs used to hand back everything a nose dive put into them, and threw the car a metre and more into the air.
it.each([
  [2, 10],
  [4, 10],
  [2, 14],
  [6, 14],
  [6, 18],
])('hitting marker tire %s nose first at about %s m/s never throws the car into the air (AC-1.10, 1.12)', (index, speed) => {
  const tire = markerTire(index)
  const simulation = newDrive()
  driveTo(simulation, tire.along - 14, { out: 14, speed })
  let hardest = 0
  let highest = 0
  let aloft = 0
  drive(
    simulation,
    4,
    (car) => {
      if (hardest > 0) return {}
      const wanted = Math.atan2(tire.x - car.x, tire.z - car.z) - placeAt(car.along, car.out).heading
      return { steer: clamp((2 * wrapAngle(wanted - car.going) - car.slide) / 0.5, -1, 1), gas: 0.5 }
    },
    (car, { car: { wheels }, events }) => {
      for (const event of events) if (event.type === 'hit') hardest = Math.max(hardest, event.speed)
      if (hardest === 0) return false
      highest = Math.max(highest, car.height)
      if (wheels.every((wheel) => !wheel.onGround)) aloft += 1 / 120
      return false
    },
  )
  simulation.dispose()
  expect(hardest, 'it did hit it, hard').toBeGreaterThan(8)
  expect(highest).toBeLessThan(0.7)
  expect(aloft).toBeLessThan(0.5)
})

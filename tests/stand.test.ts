import { beforeAll, describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { loadPhysics } from '../src/core'
import { createRaceFrame } from '../src/core/frame'
import { locate, placeAt, wrapAngle } from '../src/core/track/shape'
import { DEGREES, type Reading } from './support/driving'
import { noseAgainst, WallHitWatch } from './support/stand'

beforeAll(loadPhysics)

/** A car standing or going somewhere, `degrees` from the way the track runs. Positive points to the infield. */
function car(along: number, out: number, degrees: number, speed = 0, going = degrees): Reading {
  const { x, z } = placeAt(along, out)
  return { x, z, height: 0, upright: 1, along, out, speed, pointing: degrees / DEGREES, going: going / DEGREES, slide: 0 }
}

/** The same at a place on the map, pointing at another. */
function carAt(x: number, z: number, toX: number, toZ: number): Reading {
  const spot = locate(x, z, { along: 0, out: 0, heading: 0 })
  return { ...car(spot.along, spot.out, wrapAngle(Math.atan2(toX - x, toZ - z) - spot.heading) * DEGREES), x, z }
}

describe('the only stop that may need R (AC-1.12, 1.20)', () => {
  const byTheWall = trackConfig.wall.out - 1.7

  it('is nose in against the wall, less than 45 degrees off square', () => {
    expect(noseAgainst(car(20, byTheWall, -90))).toMatchObject({ what: 'wall' })
    expect(noseAgainst(car(20, byTheWall, -60))?.off).toBeCloseTo(30, 0)
    expect(noseAgainst(car(20, trackConfig.wall.out - 1, -30))).toBeNull()
    expect(noseAgainst(car(20, trackConfig.wall.out - 1, 0))).toBeNull()
    expect(noseAgainst(car(20, trackConfig.wall.out - 3, -90))).toBeNull()
  })

  it('or nose in against something on the infield, not beside it, backed into it or in open grass', () => {
    const [x, z] = trackConfig.infield.barrels[0]
    expect(noseAgainst(carAt(x, z - 2.1, x, z))).toMatchObject({ what: 'infield' })
    expect(noseAgainst(carAt(x, z - 2.1, x, z - 10))).toBeNull()
    expect(noseAgainst(carAt(x - 1.3, z, x - 1.3, z + 5))).toBeNull()
    expect(noseAgainst(carAt(0, 0, 0, 5))).toBeNull()
  })

  it('judges the wall by the hit that brought the car there, not by the bounces after it', () => {
    const watch = new WallHitWatch()
    const see = (reading: Reading, scrape = 0): void => {
      const frame = createRaceFrame()
      frame.car.scrape = scrape
      watch.check(reading, frame)
    }
    see(car(20, 14.5, -20, 15))
    see(car(20.2, 15.5, -20, 15), 0.4)
    see(car(21, 14.8, -80, 1))
    see(car(21, 15.4, -85, 1), 0.5)
    expect(watch.hit?.angle).toBeCloseTo(20, 0)
    see(car(30, 9, -70, 15))
    see(car(33, 14.5, -70, 15))
    see(car(33.2, 15.5, -70, 15), 0.6)
    expect(watch.hit?.angle).toBeCloseTo(70, 0)
  })
})

import type { World } from '@dimforge/rapier3d-compat'
import { expect, it } from 'vitest'
import { contactConfig } from '../config/contact'
import type { Car } from '../src/core/car/car'
import { Touch } from '../src/core/car/touch'
import type { WallContact } from '../src/core/car/wallContact'
import { STEP } from '../src/core'
import type { RaceEvent } from '../src/shared/race'

/** Speeds of the hits that count, for a car that runs into the wall at these speeds, one a step. */
function hits(speeds: readonly number[]): number[] {
  const wall = { force: 1000, into: 0, grazing: true, at: { x: 0, y: 0, z: 0 } }
  const car = { collider: {}, body: { linvel: () => ({ x: 20, y: 0, z: 0 }) } }
  const touch = new Touch({ contactPairsWith: () => {} } as unknown as World, car as unknown as Car, wall as WallContact)
  const events: RaceEvent[] = []
  for (const speed of speeds) {
    wall.into = speed
    touch.before()
    touch.after(STEP, events)
  }
  return events.map((event) => (event.type === 'hit' ? event.speed : 0))
}

// AC-1.12, 1.37
it('counts one bounce along the wall once, but never lets a tap hide the crash right after it', () => {
  expect(hits([2, 2, 2.2, 1.9])).toEqual([2])
  expect(hits([2, 9, 9, 2])).toEqual([2, 9])
  const later = Array<number>(Math.ceil(contactConfig.hitGap / STEP)).fill(0)
  expect(hits([9, ...later, 2])).toEqual([9, 2])
})

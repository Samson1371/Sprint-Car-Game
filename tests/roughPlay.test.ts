import { beforeAll, expect, it } from 'vitest'
import { loadPhysics } from '../src/core'
import { wallRun, wildRun } from './bots/bots'

beforeAll(loadPhysics)

// A taste of npm run bots, so a break shows up in the ordinary tests too.
it.each([1, 2, 3, 4])('a minute of random controls breaks nothing (AC-1.20), seed %s', (seed) => {
  expect(wildRun(seed).highest).toBeLessThan(2)
})

it.each([1, 2, 3])('a minute of hitting the wall breaks nothing (AC-1.20), seed %s', (seed) => {
  expect(wallRun(seed).highest).toBeLessThan(2)
})

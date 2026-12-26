import { afterAll, beforeAll, it } from 'vitest'
import { loadPhysics } from '../../src/core'
import { type BotResult, describeWorst, seeds, wallRun } from './bots'

beforeAll(loadPhysics)

const results: BotResult[] = []
afterAll(() => console.log(describeWorst('wall', results)))

it.each(seeds(80))('wall %s', (seed) => {
  results.push(wallRun(seed))
})

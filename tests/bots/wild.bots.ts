import { afterAll, beforeAll, it } from 'vitest'
import { loadPhysics } from '../../src/core'
import { type BotResult, describeWorst, seeds, wildRun } from './bots'

beforeAll(loadPhysics)

const results: BotResult[] = []
afterAll(() => console.log(describeWorst('wild', results)))

it.each(seeds(120))('wild %s', (seed) => {
  results.push(wildRun(seed))
})

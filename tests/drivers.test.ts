import { beforeAll, describe, expect, it } from 'vitest'
import { testDriverConfig } from '../config/drivers'
import { trackConfig } from '../config/track'
import { Beginner, createDriverInput, loadPhysics, STEP, TestDriver } from '../src/core'
import { LAP_LENGTH } from '../src/core/track/shape'
import { DEGREES, newDrive, read, spinWatch } from './support/driving'
import { tapping } from './support/tapping'

beforeAll(loadPhysics)

/** 1 and 2 in the middle third of a turn, 0 anywhere else. */
function middleOfTurn(along: number): number {
  const straight = 2 * trackConfig.halfStraight
  const half = LAP_LENGTH / 2
  const through = ((along % half) - straight) / (half - straight)
  return through > 1 / 3 && through < 2 / 3 ? 1 + Math.floor(along / half) : 0
}

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

describe('the test driver over 20 laps (AC-1.5, 1.19)', () => {
  const passes: { slide: number[]; steer: number[] }[] = []
  const lapTimes: number[] = []
  let spins = 0
  let touches = 0
  let recoveries = 0

  beforeAll(() => {
    const run = newDrive()
    const driver = new TestDriver()
    const input = createDriverInput()
    const spun = spinWatch()
    let inside = 0
    let counted: number | null = null
    for (let i = 0; i < 450 / STEP && lapTimes.length < 20; i++) {
      driver.drive(run.frame, input)
      run.step(input)
      const { car, lap, events } = run.frame
      const now = read(run.frame)
      if (spun(now)) spins++
      if (car.scrape > 0 || events.some((event) => event.type === 'hit')) touches++
      const turn = middleOfTurn(now.along)
      if (turn && turn !== inside) passes.push({ slide: [], steer: [] })
      inside = turn
      if (turn) {
        passes.at(-1)!.slide.push(now.slide * DEGREES)
        passes.at(-1)!.steer.push(car.steer)
      }
      // The clock only writes a new time for a lap it counted.
      if (lap.last !== null && lap.last !== counted) lapTimes.push(lap.last)
      counted = lap.last
    }
    recoveries = run.recoveries
    run.dispose()
  })

  it('finishes them all without a spin or a touch', () => {
    expect({ laps: lapTimes.length, spins, touches, recoveries }).toEqual({ laps: 20, spins: 0, touches: 0, recoveries: 0 })
  })

  it('slides 12 to 35 degrees through the middle of every turn', () => {
    expect(passes.length).toBeGreaterThanOrEqual(40)
    for (const { slide } of passes) {
      expect(average(slide)).toBeGreaterThan(12)
      expect(average(slide)).toBeLessThan(35)
    }
  })

  it('points the front wheels to the right there', () => {
    for (const { steer } of passes) expect(average(steer)).toBeLessThan(0)
  })
})

describe('the gas steers a slide (AC-1.4)', () => {
  /** Holds the steering in a steady slide, changes only the gas, and gives the slide half a second later in degrees. */
  function slideAfter(lap: number, change: (gas: number) => number): number {
    const simulation = newDrive()
    const driver = new TestDriver()
    const input = createDriverInput()
    let pass = 0
    let inside = false
    let time = 0
    while (pass < lap || time < 0.35) {
      driver.drive(simulation.frame, input)
      simulation.step(input)
      const now = middleOfTurn(read(simulation.frame).along) > 0
      if (now && !inside) pass++
      inside = now
      time = now ? time + STEP : 0
    }
    input.gas = Math.min(1, Math.max(0, change(testDriverConfig.turnGas)))
    input.brake = 0
    for (let i = 0; i < 0.5 / STEP; i++) simulation.step(input)
    const { slide } = read(simulation.frame)
    simulation.dispose()
    return slide * DEGREES
  }

  it.each([1, 2, 3, 4])('in turn %s: more gas makes it bigger within half a second, less makes it smaller', (turn) => {
    const same = slideAfter(turn, (gas) => gas)
    expect(slideAfter(turn, (gas) => gas + 0.35)).toBeGreaterThan(same + 0.5)
    expect(slideAfter(turn, (gas) => gas / 2)).toBeLessThan(same - 0.5)
  })
})

describe('a first-timer on the keys (AC-1.8)', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('finishes a full lap within 60 seconds on seed %s', (seed) => {
    const simulation = newDrive({ seed })
    const beginner = new Beginner(seed)
    const input = createDriverInput()
    let steps = 0
    while (simulation.frame.lap.last === null && steps < 60 / STEP) {
      if (beginner.drive(simulation.frame, input)) simulation.reset()
      simulation.step(input)
      steps++
    }
    expect(simulation.frame.lap.last).not.toBeNull()
    simulation.dispose()
  })
})

describe('a beginner who taps the keys, a quarter of a second late (AC-1.8)', () => {
  const SLIDING = 0.12

  /** Seconds to the first full lap, 60 at most, and how often the slide went over to the other side. */
  function lap(seed: number): { seconds: number; swaps: number; finished: boolean } {
    const simulation = newDrive({ seed })
    const driver = tapping(seed)
    const input = createDriverInput()
    const none = input.keys
    let [steps, swaps, side] = [0, 0, 0]
    while (simulation.frame.lap.last === null && steps < 60 / STEP) {
      const car = read(simulation.frame)
      const { reset, ...keys } = driver(car)
      if (reset) simulation.reset()
      input.keys = { ...none, ...keys }
      simulation.step(input)
      steps++
      if (Math.abs(car.slide) < SLIDING || car.speed < 3) continue
      if (side === -Math.sign(car.slide)) swaps++
      side = Math.sign(car.slide)
    }
    const finished = simulation.frame.lap.last !== null
    simulation.dispose()
    return { seconds: steps * STEP, swaps, finished }
  }

  it('gets around within 60 seconds on 20 seeds, without swinging from side to side', () => {
    const laps = Array.from({ length: 20 }, (_, i) => lap(i + 1))
    expect(laps.flatMap(({ finished }, i) => (finished ? [] : [i + 1])), 'seeds that did not finish').toEqual([])
    const minutes = laps.reduce((sum, { seconds }) => sum + seconds, 0) / 60
    expect(laps.reduce((sum, { swaps }) => sum + swaps, 0) / minutes, 'swings a minute').toBeLessThan(8)
  })
})

import { describe, expect, it } from 'vitest'
import { trackConfig } from '../config/track'
import { STEP } from '../src/core'
import { LapClock } from '../src/core/laps'
import { FINISH_LINE, LAP_LENGTH, wrapLap } from '../src/core/track/shape'

const START = FINISH_LINE - trackConfig.start.beforeLine

/** Moves a lap clock along the track at a set speed, like a car that is always where it should be. */
class Tour {
  readonly clock = new LapClock(START)
  private along = START

  go(metres: number, { speed = 20, out = 8.5 } = {}): this {
    const step = Math.sign(metres) * speed * STEP
    for (let gone = 0; gone < Math.abs(metres); gone += Math.abs(step)) this.clock.step(wrapLap((this.along += step)), out, STEP)
    return this
  }

  /** Lands somewhere else on the lap in one step, as cutting straight across the infield does. */
  jump(to: number, out = 8.5): this {
    this.along = to
    this.clock.step(wrapLap(to), out, STEP)
    return this
  }
}

describe('the lap clock (AC-1.16)', () => {
  it('shows no times before the line, then starts at it', () => {
    const tour = new Tour().go(6)
    expect(tour.clock).toMatchObject({ current: null, last: null, best: null })
    tour.go(4)
    expect(tour.clock.current).toBeGreaterThan(0)
    expect(tour.clock.current).toBeLessThan(0.2)
    expect(tour.clock.last).toBeNull()
  })

  it('times a lap to the thousandth and keeps the best', () => {
    const tour = new Tour().go(10).go(LAP_LENGTH, { speed: 20 })
    expect(tour.clock.last).toBeCloseTo(LAP_LENGTH / 20, 3)
    tour.go(LAP_LENGTH, { speed: 25 }).go(LAP_LENGTH, { speed: 22 })
    // Each lap begins a couple of metres before the speed changes.
    expect(tour.clock.best).toBeCloseTo(LAP_LENGTH / 25, 1)
    expect(tour.clock.last).toBeCloseTo(LAP_LENGTH / 22, 1)
    expect(tour.clock.last).toBeGreaterThan(tour.clock.best!)
  })

  it('counts nothing for going backward over the line and forward again', () => {
    expect(new Tour().go(20).go(-40).go(40).clock.last).toBeNull()
  })

  it('counts nothing for a lap the wrong way, or for turning around after one', () => {
    const tour = new Tour().go(20).go(-LAP_LENGTH - 30)
    expect(tour.clock.last).toBeNull()
    expect(tour.go(60).clock.last).toBeNull()
  })

  it('does not count a lap that cut across the grass, and counts the next clean one', () => {
    const tour = new Tour().go(60)
    tour.go(40, { out: -6 }).go(LAP_LENGTH - 80)
    expect(tour.clock.current).not.toBeNull()
    expect(tour.clock.last).toBeNull()
    expect(tour.go(LAP_LENGTH).clock.last).toBeCloseTo(LAP_LENGTH / 20, 2)
  })

  it('does not count a lap that crossed the infield from one straight to the other', () => {
    // In the middle of the infield the nearest straight changes, so the lap position jumps half a lap in one step.
    const tour = new Tour().go(40).go(2, { out: -20 })
    tour.jump(LAP_LENGTH / 2 + 50, -25).go(5, { out: -20 }).go(LAP_LENGTH / 2)
    expect(tour.clock.current).toBeLessThan(5)
    expect(tour.clock.last).toBeNull()
  })

  it('forgives two wheels in the grass and a short trip off', () => {
    const tour = new Tour().go(60).go(6, { out: -3 }).go(LAP_LENGTH - 40)
    expect(tour.clock.last).not.toBeNull()
  })

  it('sends a car back to where it left the clay', () => {
    const tour = new Tour().go(30)
    const left = tour.clock.returnTo
    tour.go(25, { out: -8 })
    expect(tour.clock.returnTo).toBeCloseTo(left, 0)
  })
})

import { beforeAll, describe, expect, it } from 'vitest'
import { testLapConfig } from '../config/testLap'
import { Drive } from '../src/app/drive'
import { FrameTimer } from '../src/app/frameTimer'
import { TestLap } from '../src/app/testLap'
import * as core from '../src/core'
import { newDrive } from './support/driving'

beforeAll(core.loadPhysics)

/** Runs a drive on pictures of the given lengths in seconds, with the same controls at the same moments. */
function driveOn(pictures: Iterable<number>): { drive: Drive; steps: number } {
  const drive = new Drive(core, newDrive())
  const input = core.createDriverInput()
  let steps = 0
  for (const dt of pictures) {
    drive.run(dt, () => {
      input.gas = 0.6
      input.steer = Math.sin(steps++ / 80) * 0.5
      return input
    })
  }
  return { drive, steps }
}

describe('drive', () => {
  it('drives the same on slow and uneven pictures as on fast ones', () => {
    const { STEP } = core
    // A hair over a whole number of steps, so rounding can't leave one of them a step behind.
    const smooth = driveOn([...Array<number>(480).fill(STEP), STEP / 100])
    const slow = driveOn([...Array<number>(48).fill(10 * STEP), STEP / 100])
    const uneven = driveOn([...Array.from({ length: 96 }, (_, i) => (i % 2 ? 1 : 9) * STEP), STEP / 100])
    expect([smooth.steps, slow.steps, uneven.steps]).toEqual([480, 480, 480])
    const { position } = smooth.drive.frame.car
    expect(position.x).not.toBeCloseTo(-8, 0)
    for (const { drive } of [slow, uneven]) {
      for (const axis of ['x', 'y', 'z'] as const) expect(drive.frame.car.position[axis]).toBeCloseTo(position[axis], 6)
    }
  })

  it('slows down instead of jumping ahead after a long stall', () => {
    expect(driveOn([5]).steps).toBe(12)
  })

  it('stands still when it is held, and passes each event on once', () => {
    const { drive } = driveOn([0.1, 0.1])
    const before = structuredClone(drive.frame.car)
    drive.reset()
    drive.hold()
    expect(drive.frame.events).toEqual([{ type: 'reset' }])
    drive.hold()
    expect(drive.frame.events).toEqual([])
    expect(drive.frame.car.speed).toBe(0)
    expect(before.speed).toBeGreaterThan(0)
  })
})

describe('the F8 test lap (AC-1.18)', () => {
  /** Runs the whole lap at one frame rate and returns where the car ended up. */
  function wholeLap(frameMs: number) {
    const timer = new FrameTimer()
    const lap = new TestLap(core, 1, timer)
    // Frames from before the lap begins don't count.
    timer.recordFrame(500)
    lap.begin()
    let seconds = 0
    let report = null
    while (!report && seconds < 2 * testLapConfig.seconds) {
      timer.recordFrame(frameMs)
      seconds += frameMs / 1000
      report = lap.run(frameMs / 1000)
    }
    const end = structuredClone(lap.frame)
    lap.dispose()
    return { seconds, report, end }
  }

  it('lasts 60 seconds, reports its own frames, and drives the same whatever the frame rate', () => {
    const fast = wholeLap(1000 / 60)
    const slow = wholeLap(1000 / 24)
    expect(fast.seconds).toBeCloseTo(60, 0)
    expect(slow.seconds).toBeCloseTo(60, 0)
    expect(fast.report!.averageFps).toBeCloseTo(60, 3)
    expect(slow.report!.averageFps).toBeCloseTo(24, 3)
    expect(slow.report!.longestFrameMs).toBeLessThan(50)
    expect(fast.end.lap.best).not.toBeNull()
    expect(slow.end.lap).toEqual(fast.end.lap)
  })
})

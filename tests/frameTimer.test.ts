import { describe, expect, it } from 'vitest'
import { FrameTimer, reportFrames } from '../src/app/frameTimer'

describe('frame timing', () => {
  it('averages over time, so slow frames count for as long as they lasted', () => {
    // 10 frames in 190 ms. Averaging each frame's own speed would wrongly give 91.
    const report = reportFrames([...Array<number>(9).fill(10), 100])
    expect(report.averageFps).toBeCloseTo(52.63, 1)
    expect(report.slowest1PercentFps).toBeCloseTo(10)
    expect(report.longestFrameMs).toBe(100)
    expect(report.frames).toBe(10)
  })

  it('uses the slowest 1% when there are enough frames', () => {
    const report = reportFrames([...Array<number>(198).fill(20), 50, 200])
    expect(report.slowest1PercentFps).toBeCloseTo(8)
  })

  it('measures for the time asked, ignoring frames from before', async () => {
    const timer = new FrameTimer()
    timer.recordFrame(500)
    const measuring = timer.measure(0.1)
    for (let frame = 0; frame < 20; frame++) timer.recordFrame(20)
    const report = await measuring
    expect(report.frames).toBe(5)
    expect(report.averageFps).toBeCloseTo(50)
    expect(report.frameTimesMs).toEqual([20, 20, 20, 20, 20])
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('refuses to measure for %s seconds', async (seconds) => {
    await expect(new FrameTimer().measure(seconds)).rejects.toThrow(RangeError)
  })

  it('returns zeros instead of NaN when no frames were recorded', () => {
    expect(reportFrames([])).toEqual({ averageFps: 0, slowest1PercentFps: 0, longestFrameMs: 0, frames: 0, frameTimesMs: [] })
  })
})

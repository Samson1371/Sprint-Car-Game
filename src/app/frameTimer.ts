export interface FrameReport {
  averageFps: number
  /** Average speed of the slowest 1% of frames, always at least one frame. */
  slowest1PercentFps: number
  longestFrameMs: number
  frames: number
  /** Every frame in order, so a checker can find slow stretches. */
  frameTimesMs: number[]
}

const SLOWEST_SHARE = 0.01

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function reportFrames(frameTimesMs: number[]): FrameReport {
  if (frameTimesMs.length === 0) {
    return { averageFps: 0, slowest1PercentFps: 0, longestFrameMs: 0, frames: 0, frameTimesMs }
  }
  const slowestFirst = frameTimesMs.toSorted((a, b) => b - a)
  const slowest = slowestFirst.slice(0, Math.max(1, Math.ceil(frameTimesMs.length * SLOWEST_SHARE)))
  const totalMs = sum(frameTimesMs)
  const slowestMs = sum(slowest)
  return {
    averageFps: totalMs > 0 ? (frameTimesMs.length * 1000) / totalMs : 0,
    slowest1PercentFps: slowestMs > 0 ? (slowest.length * 1000) / slowestMs : 0,
    longestFrameMs: slowestFirst[0] ?? 0,
    frames: frameTimesMs.length,
    frameTimesMs,
  }
}

interface Measurement {
  lengthMs: number
  elapsedMs: number
  frameTimesMs: number[]
  finish: (report: FrameReport) => void
}

/** Times real frames from the browser's own frame clock. Costs nothing while nobody is measuring. */
export class FrameTimer {
  private readonly running = new Set<Measurement>()

  measure(seconds: number): Promise<FrameReport> {
    if (!(seconds > 0 && Number.isFinite(seconds))) {
      return Promise.reject(new RangeError(`measure() needs a number of seconds above 0, got ${seconds}`))
    }
    return new Promise((finish) => {
      this.running.add({ lengthMs: seconds * 1000, elapsedMs: 0, frameTimesMs: [], finish })
    })
  }

  /** Times every frame until the function it returns is called. Calling that again gives the same report. */
  start(): () => FrameReport {
    let report: FrameReport | null = null
    const measurement: Measurement = { lengthMs: Number.POSITIVE_INFINITY, elapsedMs: 0, frameTimesMs: [], finish: () => {} }
    this.running.add(measurement)
    return () => {
      this.running.delete(measurement)
      return (report ??= reportFrames(measurement.frameTimesMs))
    }
  }

  recordFrame(frameTimeMs: number): void {
    for (const measurement of this.running) {
      measurement.frameTimesMs.push(frameTimeMs)
      measurement.elapsedMs += frameTimeMs
      if (measurement.elapsedMs < measurement.lengthMs) continue
      this.running.delete(measurement)
      measurement.finish(reportFrames(measurement.frameTimesMs))
    }
  }
}

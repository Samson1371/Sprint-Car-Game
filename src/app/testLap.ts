import { testLapConfig } from '../../config/testLap'
import type { RaceFrame } from '../shared/race'
import { Drive } from './drive'
import type { FrameReport, FrameTimer } from './frameTimer'
import { defaultSettings } from '../../config/settings'

type Core = typeof import('../core')

/** The F8 drive: the test driver on the car as it ships, the same steps every time, while the frames are timed. */
export class TestLap {
  private readonly drive: Drive
  private readonly driver
  private readonly input
  /** Null until the lap begins. */
  private finishTiming: (() => FrameReport) | null = null
  private stepsLeft: number

  constructor(
    core: Core,
    seed: number,
    private readonly timer: Pick<FrameTimer, 'start'>,
  ) {
    this.drive = new Drive(core, new core.Simulation({ seed, steeringHelp: defaultSettings.steeringHelp }))
    this.driver = new core.TestDriver()
    this.input = core.createDriverInput()
    this.stepsLeft = Math.round(testLapConfig.seconds / core.STEP)
  }

  get frame(): Readonly<RaceFrame> {
    return this.drive.frame
  }

  get begun(): boolean {
    return this.finishTiming !== null
  }

  /** Until this is called the car stands still on the track and no frame counts. */
  begin(): void {
    this.finishTiming = this.timer.start()
  }

  /** Drives on for `dt` seconds. Returns the frame times once the whole lap is done, and null until then. */
  run(dt: number): FrameReport | null {
    if (!this.finishTiming) return null
    this.drive.run(dt, (now) => {
      if (this.stepsLeft === 0) return null
      this.stepsLeft--
      this.driver.drive(now, this.input)
      return this.input
    })
    return this.stepsLeft === 0 ? this.finishTiming() : null
  }

  /** Call it at the end, finished or not. */
  dispose(): void {
    this.finishTiming?.()
    this.drive.dispose()
  }
}

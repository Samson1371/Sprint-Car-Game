import type { DriverInput, MutableRaceFrame, Simulation } from '../core'
import type { RaceEvent, RaceFrame } from '../shared/race'

type Core = typeof import('../core')

/** Longest stretch of driving worked out for one picture, in seconds. Past this the drive slows down instead of jumping. */
const MOST_PER_FRAME = 0.1

/** One drive: runs the simulation in fixed steps and gives the view a picture from between the last two. */
export class Drive {
  private readonly before: MutableRaceFrame
  private readonly after: MutableRaceFrame
  private readonly shown: MutableRaceFrame
  private readonly events: RaceEvent[] = []
  private owed = 0

  constructor(
    private readonly core: Core,
    private readonly simulation: Simulation,
  ) {
    this.before = core.createRaceFrame()
    this.after = core.createRaceFrame()
    this.shown = core.createRaceFrame()
    this.jumpToNow()
    this.cut()
  }

  /** Since the last frame() call that was drawn. */
  get frame(): Readonly<RaceFrame> {
    return this.shown
  }

  /** Runs every step that has come due in `dt` seconds. `nextInput` is asked before each one. Null stops the car's time. */
  run(dt: number, nextInput: (now: Readonly<RaceFrame>) => Readonly<DriverInput> | null): void {
    const { STEP } = this.core
    this.owed += Math.min(dt, MOST_PER_FRAME)
    while (this.owed >= STEP) {
      const input = nextInput(this.simulation.frame)
      if (!input) break
      this.owed -= STEP
      this.copyNow(this.before)
      this.simulation.step(input)
      this.events.push(...this.simulation.frame.events)
    }
    this.copyNow(this.after)
    this.core.blendFrames(this.before, this.after, Math.min(1, this.owed / STEP), this.shown)
    this.shown.events = this.events.splice(0)
  }

  /** For pictures drawn while the drive stands still: the same car, not moving. */
  hold(): void {
    this.shown.events = this.events.splice(0)
  }

  /** Tells the view that the picture jumps to this drive, so the camera doesn't fly over from another place. */
  cut(): void {
    this.events.push({ type: 'reset' })
  }

  setSteeringHelp(help: number): void {
    this.simulation.steeringHelp = help
  }

  dispose(): void {
    this.simulation.dispose()
  }

  reset(): void {
    this.simulation.reset()
    this.events.push(...this.simulation.frame.events)
    this.jumpToNow()
  }

  stagePush(vehicle: 'truck' | 'atv'): void {
    this.simulation.stagePush(vehicle)
    this.events.push(...this.simulation.frame.events)
    this.jumpToNow()
  }

  /** Shows the car where it is now, with no blend from where it was. */
  private jumpToNow(): void {
    this.owed = 0
    this.copyNow(this.before)
    this.copyNow(this.after)
    this.copyNow(this.shown)
  }

  private copyNow(target: MutableRaceFrame): void {
    const now = this.simulation.frame as MutableRaceFrame
    this.core.blendFrames(now, now, 1, target)
  }
}

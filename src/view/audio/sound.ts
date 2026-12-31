import type { RaceFrame } from '../../shared/race'
import { Ambience } from './ambience'
import { DrivingSounds } from './drivingSounds'

const FADE_SECONDS = 0.08
/** The stands sit further back while the player's own engine is running, and take this many seconds to get there. */
const BEHIND_ENGINE = 0.55
const STEP_BACK_SECONDS = 0.5

/** Everything heard. Silent until the player's first press, because browsers insist on it. */
export class Sound {
  /** True once a sound would not load or play. */
  failed = false
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private stands: GainNode | null = null
  private ambience: Ambience | null = null
  private driving: DrivingSounds | null = null
  private volume = 0
  private readonly quietWhenHidden = (): void => {
    if (document.hidden) {
      // The player may come back to the pause screen. The next frame opens it again if the drive is still on.
      this.driving?.shut()
      void this.context?.suspend()
    } else this.context?.resume().catch(() => {})
  }

  unlock(): void {
    if (!this.context) {
      try {
        this.context = new AudioContext()
        this.master = new GainNode(this.context, { gain: loudness(this.volume) })
        this.master.connect(this.context.destination)
        document.addEventListener('visibilitychange', this.quietWhenHidden)
        void this.load(this.context, this.master)
      } catch {
        this.failed = true
        this.context = null
        this.master = null
        return
      }
    }
    // The browser may say no to this press. The app asks again on the next one.
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
  }

  /** Call every frame. `race` is null whenever no drive is running, the pause screen included. */
  update(volume: number, race: Readonly<RaceFrame> | null): void {
    if (volume !== this.volume) {
      this.volume = volume
      if (this.context && this.master) this.master.gain.setTargetAtTime(loudness(volume), this.context.currentTime, FADE_SECONDS)
    }
    if (this.context?.state !== 'running') return
    this.stands?.gain.setTargetAtTime(race ? BEHIND_ENGINE : 1, this.context.currentTime, STEP_BACK_SECONDS)
    this.ambience?.update()
    this.driving?.update(race)
  }

  dispose(): void {
    document.removeEventListener('visibilitychange', this.quietWhenHidden)
    void this.context?.close()
    this.context = null
    this.master = null
    this.stands = null
    this.ambience = null
    this.driving = null
  }

  /** Each part plays as soon as it is in, and one that won't load doesn't silence the other. */
  private async load(context: AudioContext, out: AudioNode): Promise<void> {
    const failed = (): void => { if (this.context === context) this.failed = true }
    try {
      this.driving = new DrivingSounds(context, out, failed)
    } catch { failed() }
    try {
      this.stands = new GainNode(context)
      this.stands.connect(out)
      const ambience = await Ambience.load(context, this.stands)
      if (this.context === context) this.ambience = ambience
    } catch { failed() }
  }
}

/** Ears hear loudness as a curve, so half way on the slider should sound half as loud. */
function loudness(volume: number): number {
  return volume * volume
}

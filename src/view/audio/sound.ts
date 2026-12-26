import { Ambience } from './ambience'

const FADE_SECONDS = 0.08

/** Everything heard. Silent until the player's first press, because browsers insist on it. */
export class Sound {
  /** True once the track sound would not load or play. */
  failed = false
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private ambience: Ambience | null = null
  private volume = 0
  private readonly quietWhenHidden = (): void => {
    if (document.hidden) void this.context?.suspend()
    else this.context?.resume().catch(() => {})
  }

  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = new GainNode(this.context, { gain: loudness(this.volume) })
      this.master.connect(this.context.destination)
      document.addEventListener('visibilitychange', this.quietWhenHidden)
      void this.load(this.context, this.master)
    }
    // The browser may say no to this press. The app asks again on the next one.
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
  }

  /** Call every frame. */
  update(volume: number): void {
    if (volume !== this.volume) {
      this.volume = volume
      if (this.context && this.master) this.master.gain.setTargetAtTime(loudness(volume), this.context.currentTime, FADE_SECONDS)
    }
    if (this.context?.state === 'running') this.ambience?.update()
  }

  dispose(): void {
    document.removeEventListener('visibilitychange', this.quietWhenHidden)
    void this.context?.close()
    this.context = null
    this.ambience = null
  }

  private async load(context: AudioContext, out: AudioNode): Promise<void> {
    try {
      const ambience = await Ambience.load(context, out)
      if (context.state !== 'closed') this.ambience = ambience
    } catch {
      if (context.state !== 'closed') this.failed = true
    }
  }
}

/** Ears hear loudness as a curve, so half way on the slider should sound half as loud. */
function loudness(volume: number): number {
  return volume * volume
}

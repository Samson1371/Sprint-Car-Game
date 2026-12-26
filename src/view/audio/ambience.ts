const LOOP_SECONDS = 24
/** The file carries a little of the other end of the loop on each side, so the join is never at the edge. */
const LOOP_START = 0.5
const FADE_SECONDS = 0.08
const FILES = ['ambience.webm', 'ambience.m4a'] as const

/** The sound of the place: crowd, crickets, a generator. One quiet loop, silent until the player's first press. */
export class Ambience {
  /** True once neither sound file would load or play. */
  failed = false
  private context: AudioContext | null = null
  private gain: GainNode | null = null
  private volume = 0
  private readonly quietWhenHidden = (): void => {
    if (document.hidden) void this.context?.suspend()
    else this.context?.resume().catch(() => {})
  }

  setVolume(volume: number): void {
    if (volume === this.volume) return
    this.volume = volume
    if (this.context && this.gain) this.gain.gain.setTargetAtTime(loudness(volume), this.context.currentTime, FADE_SECONDS)
  }

  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext()
      this.gain = new GainNode(this.context, { gain: loudness(this.volume) })
      this.gain.connect(this.context.destination)
      document.addEventListener('visibilitychange', this.quietWhenHidden)
      void this.start(this.context, this.gain)
    }
    // The browser may say no to this press. The app asks again on the next one.
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
  }

  dispose(): void {
    document.removeEventListener('visibilitychange', this.quietWhenHidden)
    void this.context?.close()
    this.context = null
  }

  private async start(context: AudioContext, gain: GainNode): Promise<void> {
    for (const file of FILES) {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}audio/${file}`)
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        if (context.state === 'closed') return
        const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: LOOP_START, loopEnd: LOOP_START + LOOP_SECONDS })
        source.connect(gain)
        source.start(0, LOOP_START)
        return
      } catch {
        // Missing, or this browser can't play the format. Try the other one.
      }
    }
    this.failed = true
  }
}

/** Ears hear loudness as a curve, so half way on the slider should sound half as loud. */
function loudness(volume: number): number {
  return volume * volume
}

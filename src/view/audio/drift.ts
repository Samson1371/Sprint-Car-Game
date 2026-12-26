export interface DriftOptions {
  /** Shortest and longest slice, in seconds. */
  slice: readonly [number, number]
  /** Seconds each slice fades into the next. */
  fade: number
  /** Furthest a slice sits to either side, 0 to 1. */
  spread: number
  /** Quietest a slice may be, next to the loudest at 1. */
  quietest: number
}

/** Seconds ahead that the next slice is lined up. Longer than any frame, so there is never a gap. */
const AHEAD = 2
const STEPS = 32
/** Two of these crossing always add up to the same loudness. */
const fadeIn = (level: number): Float32Array<ArrayBuffer> => Float32Array.from({ length: STEPS }, (_, i) => level * Math.sin((i / (STEPS - 1)) * (Math.PI / 2)))
const between = (low: number, high: number): number => low + Math.random() * (high - low)

/**
 * A background that never loops. It plays slices from random places in one recording, each fading into the next,
 * so nothing comes back at the same moment.
 */
export class Drift {
  private next: number

  constructor(private readonly context: BaseAudioContext, private readonly buffer: AudioBuffer, private readonly out: AudioNode, private readonly options: DriftOptions) {
    this.next = context.currentTime
  }

  /** Call every frame. */
  update(): void {
    const { currentTime } = this.context
    // After a stall there is nothing to catch up on.
    if (this.next < currentTime) this.next = currentTime
    while (this.next < currentTime + AHEAD) this.next += this.play(this.next)
  }

  /** Returns how long until the next slice should start. */
  private play(at: number): number {
    const { slice, fade, spread, quietest } = this.options
    const length = Math.min(between(...slice), this.buffer.duration)
    const rise = fadeIn(between(quietest, 1))
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer })
    const gain = new GainNode(this.context, { gain: 0 })
    gain.gain.setValueCurveAtTime(rise, at, fade)
    gain.gain.setValueCurveAtTime(rise.slice().reverse(), at + length - fade, fade)
    source.connect(gain).connect(new StereoPannerNode(this.context, { pan: between(-spread, spread) })).connect(this.out)
    source.start(at, between(0, this.buffer.duration - length), length)
    return length - fade
  }
}

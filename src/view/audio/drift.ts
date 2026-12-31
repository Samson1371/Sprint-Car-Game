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

/** Seconds of sound always lined up ahead, so a long freeze, such as High loading, can't leave a gap. */
const AHEAD = 20
/** Slices play up to this much slower or faster, so the same words never sound quite the same twice. */
const PACE = 0.05
const STEPS = 32
/** Two of these crossing always add up to the same loudness. */
const fadeIn = (level: number): Float32Array<ArrayBuffer> => Float32Array.from({ length: STEPS }, (_, i) => level * Math.sin((i / (STEPS - 1)) * (Math.PI / 2)))
const between = (low: number, high: number): number => low + Math.random() * (high - low)

/**
 * A background that never loops. It plays slices from random places in one recording, each fading into the next.
 * A slice never holds anything the slice before it played, so nothing comes back soon, or at a set moment.
 */
export class Drift {
  private next: number
  /** The part of the recording the last slice used, in seconds. */
  private used: readonly [number, number] = [0, 0]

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
    const { fade, spread, quietest } = this.options
    const [from, taken] = this.pick()
    const playbackRate = between(1 - PACE, 1 + PACE), length = taken / playbackRate
    const curveFade = Math.min(fade, length * 0.5)
    const rise = fadeIn(between(quietest, 1))
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, playbackRate })
    const gain = new GainNode(this.context, { gain: 0 })
    gain.gain.setValueCurveAtTime(rise, at, curveFade)
    gain.gain.setValueCurveAtTime(rise.slice().reverse(), at + length - curveFade, curveFade)
    source.connect(gain).connect(new StereoPannerNode(this.context, { pan: between(-spread, spread) })).connect(this.out)
    source.start(at, from, taken)
    return Math.max(0.05, length - curveFade)
  }

  /** Where the next slice starts and how long it is, in seconds of the recording, clear of the last one. */
  private pick(): [number, number] {
    const [start, end] = this.used
    const before = start, after = this.buffer.duration - end
    const taken = Math.min(between(...this.options.slice), Math.max(before, after))
    const roomBefore = Math.max(0, before - taken), roomAfter = Math.max(0, after - taken)
    // Any starting place that fits is as likely as any other.
    const place = Math.random() * (roomBefore + roomAfter)
    const fitsBefore = before >= taken && (place < roomBefore || after < taken)
    const from = fitsBefore ? Math.min(place, roomBefore) : end + Math.min(roomAfter, place - roomBefore)
    this.used = [from, from + taken]
    return [from, taken]
  }
}

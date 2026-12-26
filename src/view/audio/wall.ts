import { contactConfig } from '../../../config/contact'
import type { CarFrame } from '../../shared/race'
import { loadSound } from './loadSound'

/** Where each sound sits in the file, in seconds. Printed by tools/audio/wall.mjs. */
const SCRAPE = { start: 0.15, seconds: 1.3 }
const HIT = { start: 1.75, seconds: 1.1 }
/** Loudest each gets. DrivingSounds turns both down with the engine. */
const SCRAPE_LEVEL = 0.5
const HIT_LEVEL = 0.5
/** Metres a second into the wall: too soft to hear, and as loud as it gets. */
const SOFTEST = 0.6
const HARDEST = 11
/** Seconds between hits, so bouncing along a wall is a few knocks and not a drum roll. A clearly harder hit doesn't wait. */
const REST = 0.12
/** Seconds for a tap to give way to the crash right after it, so the two never add up to more than one hit. */
const GIVE_WAY = 0.004
const LAG = 0.03

/** The car against something solid: a thump of metal for each hit, and a scrape for as long as it rubs. */
export class Wall {
  private readonly scrape: GainNode
  private readonly rubbing: AudioBufferSourceNode
  private quietUntil = 0
  private last: { speed: number; gain: GainNode } | null = null

  private constructor(private readonly context: BaseAudioContext, private readonly buffer: AudioBuffer, private readonly out: AudioNode) {
    this.rubbing = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: SCRAPE.start, loopEnd: SCRAPE.start + SCRAPE.seconds })
    this.scrape = new GainNode(context, { gain: 0 })
    this.rubbing.connect(this.scrape).connect(out)
    this.rubbing.start(0, SCRAPE.start)
  }

  static async load(context: BaseAudioContext, out: AudioNode): Promise<Wall> {
    return new Wall(context, await loadSound(context, 'wall'), out)
  }

  /** Call every frame of a drive. */
  update({ scrape, speed }: Readonly<CarFrame>): void {
    const { currentTime } = this.context
    const pace = Math.min(1, speed / 25)
    this.scrape.gain.setTargetAtTime(scrape * (0.3 + 0.7 * pace) * SCRAPE_LEVEL, currentTime, LAG)
    this.rubbing.playbackRate.setTargetAtTime(0.65 + 0.5 * pace, currentTime, LAG)
  }

  /** `speed` is metres a second into the wall. */
  hit(speed: number): void {
    const { currentTime } = this.context
    if (speed < SOFTEST) return
    if (this.last && currentTime < this.quietUntil) {
      if (speed <= contactConfig.clearlyHarder * this.last.speed) return
      this.last.gain.gain.setTargetAtTime(0, currentTime, GIVE_WAY)
    }
    this.quietUntil = currentTime + REST
    const force = Math.min(1, speed / HARDEST)
    // Harder hits are louder, deeper and brighter.
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, playbackRate: 1.25 - 0.35 * force + Math.random() * 0.1 })
    const tone = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 900 + 5000 * force })
    const gain = new GainNode(this.context, { gain: HIT_LEVEL * force ** 0.7 })
    source.connect(tone).connect(gain).connect(this.out)
    source.start(currentTime, HIT.start, HIT.seconds)
    this.last = { speed, gain }
  }
}

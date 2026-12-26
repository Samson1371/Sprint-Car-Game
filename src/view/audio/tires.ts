import type { CarFrame, SurfaceId } from '../../shared/race'

const NOISE_SECONDS = 4
/** Metres a second of sliding where the scrub is about two thirds of the way to its loudest. */
const FULL_SLIP = 7
const RATED_LOAD = 1900
/** Loudest each part gets. Together they stay well under the engine, even with the gas closed. */
const SCRUB_LEVEL = 0.28
const ROLL_LEVEL = 0.3
const CLOD_LEVEL = 0.6
const LAG = 0.05
/** Loose dirt hisses, slick clay is a duller rub, and grass and soft soil duller still. */
const PITCH: Record<SurfaceId, number> = { tacky: 620, slick: 800, loose: 1050, infield: 420 }

/** Tires on clay: a rumble that grows with speed, a scrub that grows with the slide, and clods knocking on the panels. */
export class Tires {
  private readonly scrub: GainNode
  private readonly scrubTone: BiquadFilterNode
  private readonly roll: GainNode
  private readonly clods: GainNode

  constructor(private readonly context: BaseAudioContext, out: AudioNode) {
    const hiss = noise(context, () => Math.random() * 2 - 1)
    const layer = (buffer: AudioBuffer, type: BiquadFilterType, frequency: number, Q: number): [GainNode, BiquadFilterNode] => {
      const source = new AudioBufferSourceNode(context, { buffer, loop: true })
      const tone = new BiquadFilterNode(context, { type, frequency, Q })
      const gain = new GainNode(context, { gain: 0 })
      source.connect(tone).connect(gain).connect(out)
      source.start()
      return [gain, tone]
    }
    ;[this.scrub, this.scrubTone] = layer(hiss, 'bandpass', PITCH.slick, 0.6)
    ;[this.roll] = layer(hiss, 'lowpass', 170, 0.5)
    ;[this.clods] = layer(noise(context, clodMaker(context.sampleRate)), 'bandpass', 900, 0.5)
  }

  /** Call every frame of a drive. */
  update({ wheels, speed }: Readonly<CarFrame>): void {
    let rub = 0, pitch = 0, down = 0
    for (const wheel of wheels) {
      if (!wheel.onGround) continue
      const share = Math.min(1.5, wheel.load / RATED_LOAD) / wheels.length
      const amount = (1 - Math.exp(-Math.abs(wheel.slip) / FULL_SLIP)) * share
      down += share
      rub += amount
      pitch += amount * PITCH[wheel.surface]
    }
    const { currentTime } = this.context
    this.scrub.gain.setTargetAtTime(Math.min(1, rub) * SCRUB_LEVEL, currentTime, LAG)
    this.roll.gain.setTargetAtTime(Math.min(1, speed / 40) * Math.min(1, down) * ROLL_LEVEL, currentTime, LAG)
    this.clods.gain.setTargetAtTime(Math.min(1, rub) ** 1.5 * Math.min(1, speed / 12) * CLOD_LEVEL, currentTime, LAG)
    if (rub > 0.01) this.scrubTone.frequency.setTargetAtTime((pitch / rub) * (0.8 + 0.4 * Math.min(1, speed / 40)), currentTime, LAG)
  }
}

function noise(context: BaseAudioContext, next: () => number): AudioBuffer {
  const buffer = new AudioBuffer({ length: Math.round(NOISE_SECONDS * context.sampleRate), sampleRate: context.sampleRate })
  buffer.copyToChannel(Float32Array.from({ length: buffer.length }, next), 0)
  return buffer
}

/** Bits of clay hitting sheet metal: short knocks at random, most of them small. */
function clodMaker(sampleRate: number): () => number {
  const fade = Math.exp(-1 / (0.006 * sampleRate))
  let strength = 0
  return () => {
    strength = Math.random() < 45 / sampleRate ? 0.15 + Math.random() ** 3 : strength * fade
    return strength * (Math.random() * 2 - 1)
  }
}

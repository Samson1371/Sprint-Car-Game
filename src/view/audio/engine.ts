import type { CarFrame } from '../../shared/race'
import { type EngineLoop, engineLoops, enginePops } from './engineLoops'
import { loadSound } from './loadSound'

/** Loudness at idle and at full song, and how much of it is left with the gas closed. */
const IDLE_LEVEL = 0.8
const FULL_LEVEL = 2.2
const FULL_RPM = 8500
/** The sound climbs no higher than this, however fast the wheels spin. Sped up further, the top loop would turn into a whine. */
const TOP_RPM = 9600
const LIFTED = 0.42
/** Hertz. Closed throttle takes the edge off as well as the volume. */
const DULLEST = 2600
const BRIGHTEST = 12000
/** Seconds for the sound to follow the engine speed, and the gas going on and coming off. */
const RPM_LAG = 0.02
const GAS_ON = 0.035
const GAS_OFF = 0.07
/** Bangs a second right after a lift from full gas, and while the car coasts at speed. */
const LIFT_POPS = 26
const COAST_POPS = 2.5
const POP_LEVEL = 0.5
/** Seconds of gas that load the exhaust with something to burn, and seconds for it to clear. */
const CHARGE = 0.6
const CLEAR = 0.45

interface Voice extends EngineLoop {
  /** Engine speeds of the next loop down and up. Infinite at the ends. */
  below: number
  above: number
  source: AudioBufferSourceNode
  gain: GainNode
}

/**
 * The race V8. Real recorded loops at several engine speeds play all the time, in step with each other.
 * Engine speed picks the two nearest and bends them to fit. The gas fades between the harsh set and the closed-throttle set.
 */
export class Engine {
  /** How loud the engine is right now, next to full song at 1. */
  loudness = 0
  private voices: readonly Voice[] = []
  private readonly tone: BiquadFilterNode
  private readonly pops: GainNode
  private charge = 0
  private last: number

  private constructor(private readonly context: BaseAudioContext, private readonly buffer: AudioBuffer, out: AudioNode) {
    this.tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: DULLEST, Q: 0.3 })
    this.tone.connect(out)
    this.pops = new GainNode(context, { gain: POP_LEVEL })
    this.pops.connect(out)
    this.last = context.currentTime
  }

  static async load(context: BaseAudioContext, out: AudioNode): Promise<Engine> {
    return new Engine(context, await loadSound(context, 'engine'), out)
  }

  /** Call every frame of a drive. */
  update({ engineRpm, throttle }: Readonly<CarFrame>): void {
    const { currentTime: now } = this.context
    const rpm = Math.min(engineRpm, TOP_RPM)
    if (this.voices.length === 0) this.start(rpm)
    const dt = Math.min(0.1, now - this.last)
    this.last = now
    const lag = throttle > 0.5 ? GAS_ON : GAS_OFF
    // Full harshness comes in early: a race engine at half throttle is already working hard.
    const load = Math.min(1, throttle * 1.4)
    const level = IDLE_LEVEL + (FULL_LEVEL - IDLE_LEVEL) * Math.min(1, rpm / FULL_RPM)
    const shares = { idle: 1, gas: Math.sin((load * Math.PI) / 2), lift: Math.cos((load * Math.PI) / 2) * LIFTED }
    this.tone.frequency.setTargetAtTime(DULLEST * (BRIGHTEST / DULLEST) ** load, now, lag)
    for (const voice of this.voices) {
      voice.source.playbackRate.setTargetAtTime(rpm / voice.rpm, now, RPM_LAG)
      voice.gain.gain.setTargetAtTime(nearness(voice, rpm) * shares[voice.load] * level, now, lag)
    }
    const idling = Math.max(...this.voices.map((voice) => (voice.load === 'idle' ? nearness(voice, rpm) : 0)))
    this.loudness = (level * Math.hypot(idling, (1 - idling) * Math.hypot(shares.gas, shares.lift))) / FULL_LEVEL
    this.backfire(rpm, throttle, dt, now)
  }

  /**
   * Sets every loop going at once, each already bent to the engine speed. From then on their speeds always change
   * together, so they stay at the same point of the engine's cycle for good, through pauses too.
   */
  private start(rpm: number): void {
    const at = this.context.currentTime + 0.02
    this.voices = engineLoops.map((loop) => {
      const speeds = engineLoops.filter(({ load }) => load === loop.load || load === 'idle' || loop.load === 'idle').map((other) => other.rpm)
      const below = Math.max(...speeds.filter((speed) => speed < loop.rpm)), above = Math.min(...speeds.filter((speed) => speed > loop.rpm))
      const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, loop: true, loopStart: loop.start, loopEnd: loop.start + loop.seconds, playbackRate: rpm / loop.rpm })
      const gain = new GainNode(this.context, { gain: 0 })
      source.connect(gain).connect(this.tone)
      source.start(at, loop.start)
      return { ...loop, below, above, source, gain }
    })
  }

  /** Fuel left in hot pipes when the gas shuts goes off at random, thick at first and then thinning out. */
  private backfire(rpm: number, throttle: number, dt: number, now: number): void {
    if (throttle > 0.4) {
      this.charge = Math.min(1, this.charge + (dt / CHARGE) * throttle * Math.min(1, rpm / 6000))
      return
    }
    this.charge *= Math.exp(-dt / CLEAR)
    if (throttle > 0.15 || rpm < 3000) return
    const rate = LIFT_POPS * this.charge + COAST_POPS * Math.min(1, (rpm - 3000) / 3000)
    if (Math.random() >= rate * dt) return
    const strength = 0.25 + 0.75 * Math.random() ** 2
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, playbackRate: 0.7 + Math.random() * 0.9 })
    const gain = new GainNode(this.context, { gain: strength })
    source.connect(gain).connect(this.pops)
    source.start(now + Math.random() * dt, enginePops.starts[Math.floor(Math.random() * enginePops.starts.length)], enginePops.seconds)
  }
}

/** 1 at the loop's own engine speed, falling to 0 at its neighbours. */
function nearness({ rpm: own, below, above }: Voice, rpm: number): number {
  const neighbour = rpm < own ? below : above
  return Number.isFinite(neighbour) ? Math.max(0, 1 - Math.abs(rpm - own) / Math.abs(neighbour - own)) : 1
}

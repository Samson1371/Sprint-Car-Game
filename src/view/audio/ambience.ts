import { Drift } from './drift'
import { loadSound } from './loadSound'

const CROWD = 0.95
const FAR_CARS = 0.38
/** The light plant behind the stands. Felt more than heard: far below the crowd. */
const HUM = [[60, 0.002], [120, 0.0014]] as const

/** The sound of the place: a real crowd murmuring, race cars a long way off, and barely a trace of generator. */
export class Ambience {
  private constructor(private readonly drifts: readonly Drift[]) {}

  static async load(context: BaseAudioContext, out: AudioNode): Promise<Ambience> {
    const [crowd, farCars] = await Promise.all([loadSound(context, 'crowd'), loadSound(context, 'far-cars')])
    const level = (gain: number): GainNode => {
      const node = new GainNode(context, { gain })
      node.connect(out)
      return node
    }
    for (const [frequency, gain] of HUM) {
      const tone = new OscillatorNode(context, { frequency })
      tone.connect(level(gain))
      tone.start()
    }
    return new Ambience([
      new Drift(context, crowd, level(CROWD), { slice: [14, 24], fade: 5, spread: 0.15, quietest: 0.85 }),
      new Drift(context, farCars, level(FAR_CARS), { slice: [16, 34], fade: 7, spread: 0.7, quietest: 0.45 }),
    ])
  }

  update(): void {
    for (const drift of this.drifts) drift.update()
  }
}

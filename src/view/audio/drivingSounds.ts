import type { RaceFrame } from '../../shared/race'
import { Engine } from './engine'
import { Tires } from './tires'
import { Wall } from './wall'

/** Seconds to go quiet for a pause and come back. */
const GATE = 0.03

/** Everything the player's own car makes: engine, tires and wall. Silent unless a drive is running. */
export class DrivingSounds {
  private constructor(
    private readonly context: BaseAudioContext,
    private readonly gate: GainNode,
    private readonly engine: Engine,
    private readonly tires: Tires,
    private readonly wall: Wall,
  ) {}

  static async load(context: BaseAudioContext, out: AudioNode): Promise<DrivingSounds> {
    const gate = new GainNode(context, { gain: 0 })
    gate.connect(out)
    const [engine, wall] = await Promise.all([Engine.load(context, gate), Wall.load(context, gate)])
    return new DrivingSounds(context, gate, engine, new Tires(context, gate), wall)
  }

  /** Call every frame. `race` is null whenever no drive is running, the pause screen included. */
  update(race: Readonly<RaceFrame> | null): void {
    this.gate.gain.setTargetAtTime(race ? 1 : 0, this.context.currentTime, GATE)
    if (!race) return
    this.engine.update(race.car)
    this.tires.update(race.car)
    this.wall.update(race.car)
    for (const event of race.events) if (event.type === 'hit') this.wall.hit(event.speed)
  }
}

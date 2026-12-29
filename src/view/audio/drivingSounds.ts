import type { RaceFrame } from '../../shared/race'
import { Engine } from './engine'
import { Tires } from './tires'
import { Wall } from './wall'

/** Seconds to go quiet for a pause and come back. */
const GATE = 0.03
/** Seconds for tires and wall to follow the engine's loudness. */
const FOLLOW = 0.03

/** Everything the player's own car makes: engine, tires and wall. Silent unless a drive is running. */
export class DrivingSounds {
  private constructor(
    private readonly context: BaseAudioContext,
    private readonly gate: GainNode,
    /** Tires and wall. Turned down with the engine, so they never come out on top of it. */
    private readonly contact: GainNode,
    private readonly engine: Engine,
    private readonly tires: Tires,
    private readonly wall: Wall,
  ) {}

  static async load(context: BaseAudioContext, out: AudioNode): Promise<DrivingSounds> {
    const gate = new GainNode(context, { gain: 0 })
    gate.connect(out)
    const contact = new GainNode(context, { gain: 0 })
    contact.connect(gate)
    const [engine, wall] = await Promise.all([Engine.load(context, gate), Wall.load(context, contact)])
    return new DrivingSounds(context, gate, contact, engine, new Tires(context, contact), wall)
  }

  /** Call every frame. `race` is null whenever no drive is running, the pause screen included. */
  update(race: Readonly<RaceFrame> | null): void {
    const lit = Boolean(race && race.pit.engineLit)
    this.gate.gain.setTargetAtTime(lit ? 1 : 0, this.context.currentTime, GATE)
    if (!race || !lit) return
    this.engine.update(race.car)
    this.contact.gain.setTargetAtTime(this.engine.loudness, this.context.currentTime, FOLLOW)
    this.tires.update(race.car)
    this.wall.update(race.car)
    for (const event of race.events) if (event.type === 'hit') this.wall.hit(event.speed)
  }

  /** Shuts at once. For when nobody will be calling update() for a while, so nothing slips out before the next call. */
  shut(): void {
    const { currentTime } = this.context
    this.gate.gain.cancelScheduledValues(currentTime)
    this.gate.gain.setValueAtTime(0, currentTime)
  }
}

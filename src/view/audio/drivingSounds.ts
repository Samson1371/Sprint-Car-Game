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
  private readonly gate: GainNode
  /** Tires and wall follow the engine when it is available. */
  private readonly contact: GainNode
  /** Shut while a truck pushes a dead engine, when the tires and wall still sound. */
  private readonly motor: GainNode
  private engine: Engine | null = null
  private tires: Tires | null = null
  private wall: Wall | null = null

  constructor(private readonly context: BaseAudioContext, out: AudioNode, onFailure: () => void) {
    this.gate = new GainNode(context, { gain: 0 })
    this.gate.connect(out)
    this.contact = new GainNode(context, { gain: 0 })
    this.contact.connect(this.gate)
    this.motor = new GainNode(context, { gain: 1 })
    this.motor.connect(this.gate)
    try { this.tires = new Tires(context, this.contact) } catch { onFailure() }
    void Engine.load(context, this.motor).then((engine) => { this.engine = engine }, onFailure)
    void Wall.load(context, this.contact).then((wall) => { this.wall = wall }, onFailure)
  }

  /** Call every frame. `race` is null whenever no drive is running, the pause screen included. */
  update(race: Readonly<RaceFrame> | null): void {
    const lit = Boolean(race && race.pit.engineLit)
    this.gate.gain.setTargetAtTime(race ? 1 : 0, this.context.currentTime, GATE)
    this.motor.gain.setTargetAtTime(lit ? 1 : 0, this.context.currentTime, GATE)
    if (!race) return
    if (lit) this.engine?.update(race.car)
    this.contact.gain.setTargetAtTime(lit ? this.engine?.loudness ?? 1 : 1, this.context.currentTime, FOLLOW)
    this.tires?.update(race.car)
    this.wall?.update(race.car)
    for (const event of race.events) if (event.type === 'hit') this.wall?.hit(event.speed)
  }

  /** Shuts at once. For when nobody will be calling update() for a while, so nothing slips out before the next call. */
  shut(): void {
    const { currentTime } = this.context
    this.gate.gain.cancelScheduledValues(currentTime)
    this.gate.gain.setValueAtTime(0, currentTime)
  }
}

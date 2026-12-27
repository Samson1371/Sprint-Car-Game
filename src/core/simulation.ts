import RAPIER, { type World } from '@dimforge/rapier3d-compat'
import { trackConfig } from '../../config/track'
import { defaultTuning, type Tuning } from '../../config/tuning'
import type { RaceFrame } from '../shared/race'
import { Car, type Pedals } from './car/car'
import { Touch } from './car/touch'
import { WallContact } from './car/wallContact'
import type { DriverInput } from './controls'
import { createRaceFrame } from './frame'
import { KeyRamp } from './keyRamp'
import { LapClock } from './laps'
import { clamp } from './math'
import { STEP } from './step'
import { FINISH_LINE, locate, type TrackSpot } from './track/shape'
import { addInfield } from './track/solids'
import { Roughness } from './track/surface'

const { start } = trackConfig

export interface SimulationOptions {
  /** Lays out the small bumps and patches in the dirt. The same seed and inputs give the same drive. */
  seed: number
  /** 0 to 1. */
  steeringHelp: number
  tuning?: Tuning
}

/** Loads the physics engine. Wait for it once before the first `new Simulation()`. */
export async function loadPhysics(): Promise<void> {
  await RAPIER.init()
}

/** One drive: the car, the track and the lap clock. */
export class Simulation {
  steeringHelp: number
  tuning: Tuning
  /** Times the car went bad and was put back by itself. Should stay 0. */
  recoveries = 0
  private readonly world: World
  private readonly car: Car
  private readonly touch: Touch
  private readonly wall: WallContact
  private readonly laps: LapClock
  private readonly keys = new KeyRamp()
  private readonly current = createRaceFrame()
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }

  constructor({ seed, steeringHelp, tuning = defaultTuning() }: SimulationOptions) {
    this.steeringHelp = steeringHelp
    this.tuning = tuning
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = STEP
    addInfield(this.world)
    this.car = new Car(this.world, new Roughness(seed))
    this.wall = new WallContact(this.world, this.car)
    this.touch = new Touch(this.world, this.car, this.wall)
    const along = FINISH_LINE - start.beforeLine
    this.laps = new LapClock(along)
    this.car.putAt(along, start.out)
    this.write()
  }

  get frame(): Readonly<RaceFrame> {
    return this.current
  }

  step(input: Readonly<DriverInput>): void {
    this.current.events.length = 0
    const { speed, slideAngle } = this.current.car
    this.keys.step(input.keys, this.tuning.steeringSpeed, STEP, { speed, slide: slideAngle })
    const pedals: Pedals = {
      steer: clamp(input.steer + this.keys.steer, -1, 1),
      gas: clamp(Math.max(input.gas, this.keys.gas), 0, 1),
      brake: clamp(Math.max(input.brake, this.keys.brake), 0, 1),
    }
    this.car.push(pedals, this.steeringHelp, this.tuning, STEP)
    this.touch.before()
    this.wall.push(STEP)
    this.world.step()
    this.touch.after(STEP, this.current.events)
    if (this.touch.scrape > 0) this.car.dropLine()
    if (!this.car.isSound()) {
      this.recoveries++
      this.putBack()
    }
    const { x, z } = this.car.body.translation()
    locate(x, z, this.spot)
    this.laps.step(this.spot.along, this.spot.out, STEP)
    this.write()
  }

  /** R: stands the car up on the track beside where it is, or where it left the clay. The lap clock keeps running. */
  reset(): void {
    this.current.events.length = 0
    this.putBack()
    this.write()
  }

  /** Frees the physics engine's memory. The simulation can't be used after this. */
  dispose(): void {
    this.world.free()
  }

  private putBack(): void {
    const along = this.laps.returnTo
    this.laps.putBack()
    this.car.putAt(along, start.out)
    this.touch.reset()
    // A key still down counts from zero again, as a new press.
    this.keys.reset()
    this.current.events.push({ type: 'reset' })
  }

  private write(): void {
    this.car.write(this.current)
    this.current.car.scrape = this.touch.scrape
    this.laps.write(this.current.lap)
  }
}

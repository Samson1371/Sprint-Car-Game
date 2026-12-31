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
import { clamp, headingOf } from './math'
import { STEP } from './step'
import { FINISH_LINE, locate, placeAt, type TrackSpot, wrapAngle } from './track/shape'
import { addInfield, addPitSolids } from './track/solids'
import { Roughness } from './track/surface'
import { PitController } from './pits'
import { Heat } from './race/heat'
import { raceConfig } from '../../config/race'
import { WreckController } from './wreck'

const { start } = trackConfig
/** The slow lap after the checkered flag: speeds in metres a second, distances in metres. */
const COOL_DOWN = { speed: 12, gas: 0.3, brake: 0.6, ahead: 9, lead: 0.5, steer: 1.6 }

export interface SimulationOptions {
  /** Lays out the small bumps and patches in the dirt. The same seed and inputs give the same drive. */
  seed: number
  /** 0 to 1. */
  steeringHelp: number
  tuning?: Tuning
  /** Opens the backstretch pit gates and pit yard. */
  pitsOpen?: boolean
  /** Starts in the pit staging lane for a push-start onto the track. */
  startInPits?: boolean
  /** Push rig type for push-starts ('truck' or 'atv'). */
  pushVehicle?: 'truck' | 'atv'
  /** A heat race against the bots, from a grid on the front straight. There is no pushing off in one. */
  heat?: boolean
  /** Enables realistic wall wrecks: broken front/rear ends, flips, and tow/push recovery. */
  wrecks?: boolean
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
  private readonly pits: PitController
  private readonly wreck: WreckController
  private readonly pitsOpen: boolean
  private readonly heat: Heat | null
  private readonly keys = new KeyRamp()
  private readonly current = createRaceFrame()
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }

  constructor({ seed, steeringHelp, tuning = defaultTuning(), pitsOpen = false, startInPits = false, pushVehicle = 'truck', heat = false, wrecks = false }: SimulationOptions) {
    this.heat = heat ? new Heat() : null
    if (heat) {
      startInPits = false
      pitsOpen = false
    }
    this.steeringHelp = steeringHelp
    this.tuning = tuning
    this.pitsOpen = pitsOpen
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = STEP
    addInfield(this.world)
    if (pitsOpen) addPitSolids(this.world)
    this.car = new Car(this.world, new Roughness(seed))
    this.wall = new WallContact(this.world, this.car, pitsOpen)
    this.touch = new Touch(this.world, this.car, this.wall)
    this.pits = new PitController(pitsOpen)
    this.wreck = new WreckController(wrecks)
    const along = FINISH_LINE - start.beforeLine
    if (pitsOpen && startInPits) {
      const staged = this.pits.stagePush(pushVehicle)
      this.car.putAtWorld(staged.x, staged.z, staged.heading)
      this.laps = new LapClock(locate(staged.x, staged.z, this.spot).along)
    } else {
      const spot = heat ? { along: FINISH_LINE - raceConfig.grid.player.back, out: raceConfig.grid.player.out } : { along, out: start.out }
      this.car.putAt(spot.along, spot.out)
      this.laps = new LapClock(spot.along)
      this.pits.parkRigInfield()
    }
    this.write()
  }

  get frame(): Readonly<RaceFrame> {
    return this.current
  }

  step(input: Readonly<DriverInput>): void {
    this.current.events.length = 0
    if (this.wreck.isBeingRecovered) {
      this.wreck.step(this.car, STEP)
      // The race and the lap clock go on while the truck has you.
      this.heat?.advance(STEP)
      this.laps.idle(STEP)
      if (this.wreck.readyToRepair) this.putBack()
      this.write()
      return
    }
    const { speed, slideAngle } = this.current.car
    this.keys.step(input.keys, this.tuning.steeringSpeed, STEP, { speed, slide: slideAngle, help: this.steeringHelp })
    const playerPedals: Pedals = {
      steer: clamp(input.steer + this.keys.steer, -1, 1),
      gas: clamp(Math.max(input.gas, this.keys.gas), 0, 1),
      brake: clamp(Math.max(input.brake, this.keys.brake), 0, 1),
    }
    if (this.heat?.waiting) Object.assign(playerPedals, { gas: 0, brake: 1 })
    // After the checkered flag the car takes a slow lap by itself, and nothing can break it.
    const finished = this.heat?.finished ?? false
    if (finished) Object.assign(playerPedals, this.coolDown(speed))
    const pos = this.car.body.translation()
    const rot = this.car.body.rotation()
    const pushStep = this.pits.beforeCar(pos, rot, speed, playerPedals, STEP)
    const engineLit = pushStep.engineLit && !this.wreck.active
    this.car.push(pushStep.pedals, finished ? 1 : this.steeringHelp, this.tuning, STEP, engineLit, pushStep.pushForce, this.wreck.kind)
    this.touch.before()
    this.wall.push(STEP)
    this.car.onWall = this.wall.grazing
    if (this.wall.into > 0 && !this.pits.isPushing && !finished) this.wreck.onWallHit(this.wall.into, this.wall.at, this.car, this.current.events)
    this.world.step()
    this.touch.after(STEP, this.current.events)
    if (this.touch.scrape > 0) this.car.dropLine()
    if (!this.car.isSound(this.pitsOpen)) {
      this.recoveries++
      this.putBack()
    }
    this.wreck.step(this.car, STEP)
    const afterPos = this.car.body.translation()
    const afterRot = this.car.body.rotation()
    const afterVel = this.car.body.linvel()
    const afterSpeed = Math.hypot(afterVel.x, afterVel.y, afterVel.z)
    this.pits.afterCar(afterPos, afterRot, afterSpeed, playerPedals.gas, STEP, this.current.events)
    if (this.current.events.some((e) => e.type === 'fired')) this.car.dropLine()
    locate(afterPos.x, afterPos.z, this.spot)
    this.heat?.step(this.car, this.spot.along, this.spot.out, STEP, this.current.events)
    const inPits = this.pitsOpen && afterPos.z < trackConfig.pits.bounds.zMax
    this.laps.step(this.spot.along, this.spot.out, STEP, inPits)
    if (this.wreck.active) this.laps.spoil()
    this.write()
  }

  /** R: stands the car up on the track beside where it is, or where it left the clay. The lap clock keeps running. */
  reset(): void {
    this.current.events.length = 0
    this.putBack()
    this.write()
  }

  /** Stages the car in the pit lane for a fresh push-start onto the back straight. */
  stagePush(vehicle: 'truck' | 'atv'): void {
    if (!this.pitsOpen || this.heat) return
    this.current.events.length = 0
    this.wreck.reset()
    const staged = this.pits.stagePush(vehicle)
    this.car.putAtWorld(staged.x, staged.z, staged.heading)
    this.laps.relocate(locate(staged.x, staged.z, this.spot).along)
    this.touch.reset()
    this.keys.reset()
    this.current.events.push({ type: 'reset' })
    this.write()
  }

  /** Frees the physics engine's memory. The simulation can't be used after this. */
  dispose(): void {
    this.world.free()
  }

  /** Pedals and steering that bring the finished car round the middle of the track at an easy pace. */
  private coolDown(speed: number): Pedals {
    const pos = this.car.body.translation()
    const { along } = locate(pos.x, pos.z, this.spot)
    const aim = placeAt(along + COOL_DOWN.ahead + speed * COOL_DOWN.lead, trackConfig.lapLine)
    const turn = wrapAngle(Math.atan2(aim.x - pos.x, aim.z - pos.z) - headingOf(this.car.body.rotation()))
    return {
      steer: clamp(turn * COOL_DOWN.steer, -1, 1),
      gas: speed < COOL_DOWN.speed ? COOL_DOWN.gas : 0,
      brake: speed > COOL_DOWN.speed + 2 ? COOL_DOWN.brake : 0,
    }
  }

  private putBack(): void {
    this.wreck.reset()
    if (this.heat?.waiting) {
      const along = FINISH_LINE - raceConfig.grid.player.back
      this.laps.putBack()
      this.car.putAt(along, raceConfig.grid.player.out)
      this.heat.relocate(along)
    } else {
      const along = this.laps.returnTo
      this.laps.putBack()
      this.car.putAt(along, start.out)
      this.heat?.relocate(along)
    }
    if (this.pitsOpen) {
      if (this.pits.isPushing) this.pits.parkRigInfield()
      else this.pits.leavePits()
    }
    this.touch.reset()
    // A key still down counts from zero again, as a new press.
    this.keys.reset()
    this.current.events.push({ type: 'reset' })
  }

  private write(): void {
    this.car.write(this.current, this.pits.isEngineLit && !this.wreck.active)
    this.current.car.scrape = this.wreck.isBeingRecovered ? 0 : this.touch.scrape
    this.laps.write(this.current.lap)
    this.pits.write(this.current.pit)
    this.wreck.write(this.current.wreck)
    if (this.heat) this.current.heat = this.heat.write(this.current.heat)
  }
}

import { trackConfig } from '../../config/track'
import type { RaceFrame, Vec3 } from '../shared/race'
import type { DriverInput } from './controls'
import { createRaceFrame } from './frame'
import { KeyRamp } from './keyRamp'
import { heightAt, normalAt } from './track/ground'
import { FINISH_LINE, locate, placeAt, wrapAngle } from './track/shape'

/** Seconds in one step of the simulation. Never changes, whatever the frame rate. */
export const STEP = 1 / 120

const TOP_SPEED = 38
const WHEELBASE = 2.2
const MOST_STEER = 0.35
const FRONT_RADIUS = 0.344
const REAR_RADII = [0.38, 0.4245] as const

/** Stand-in car: it rolls where it is steered and sits on the real ground. The real physics replaces it. */
export class Simulation {
  private readonly current = createRaceFrame()
  private readonly keys = new KeyRamp()
  private readonly up: Vec3 = { x: 0, y: 1, z: 0 }
  private x = 0
  private z = 0
  private heading = 0
  private speed = 0

  constructor() {
    this.putAt(FINISH_LINE - trackConfig.start.beforeLine, trackConfig.start.out)
  }

  get frame(): Readonly<RaceFrame> {
    return this.current
  }

  step(input: Readonly<DriverInput>): void {
    this.current.events.length = 0
    this.keys.step(input.keys, STEP)
    const steer = MOST_STEER * Math.min(1, Math.max(-1, input.steer + this.keys.steer))
    const gas = Math.max(input.gas, this.keys.gas)
    const brake = Math.max(input.brake, this.keys.brake)
    this.speed = Math.max(0, this.speed + (gas * 12 * (1 - this.speed / TOP_SPEED) - brake * 14 - this.speed * 0.05) * STEP)
    this.heading += ((this.speed * Math.tan(steer)) / WHEELBASE / (1 + this.speed / 12)) * STEP
    const x = this.x + Math.sin(this.heading) * this.speed * STEP
    const z = this.z + Math.cos(this.heading) * this.speed * STEP
    const { out } = locate(x, z, { along: 0, out: 0, heading: 0 })
    if (out < trackConfig.clayWidth - 1 && out > -20) {
      this.x = x
      this.z = z
    } else this.speed = 0
    this.write(steer, gas, brake)
  }

  reset(): void {
    const spot = locate(this.x, this.z, { along: 0, out: 0, heading: 0 })
    this.putAt(spot.along, trackConfig.start.out)
    this.current.events.push({ type: 'reset' })
  }

  private putAt(along: number, out: number): void {
    const place = placeAt(along, out)
    this.x = place.x
    this.z = place.z
    this.heading = place.heading
    this.speed = 0
    this.keys.reset()
    this.write(0, 0, 0)
  }

  private write(steer: number, gas: number, brake: number): void {
    const { car } = this.current
    const ground = normalAt(this.x, this.z, this.up)
    Object.assign(car.position, { x: this.x, y: heightAt(this.x, this.z), z: this.z })
    // Turn to the heading, then tip from upright to the way the ground faces.
    const half = this.heading / 2
    const tip = { x: ground.z, y: 0, z: -ground.x, w: 1 + ground.y }
    const size = Math.hypot(tip.x, tip.z, tip.w)
    const [tx, tz, tw] = [tip.x / size, tip.z / size, tip.w / size]
    const [hy, hw] = [Math.sin(half), Math.cos(half)]
    Object.assign(car.rotation, { x: tx * hw - tz * hy, y: tw * hy, z: tx * hy + tz * hw, w: tw * hw })
    Object.assign(car.velocity, { x: Math.sin(this.heading) * this.speed, y: 0, z: Math.cos(this.heading) * this.speed })
    car.speed = this.speed
    car.slideAngle = wrapAngle(0)
    car.steer = steer
    car.throttle = gas
    car.brake = brake
    car.engineRpm = 1500 + (this.speed / TOP_SPEED) * 7500
    for (const [i, wheel] of car.wheels.entries()) {
      wheel.spinSpeed = this.speed / (i < 2 ? FRONT_RADIUS : REAR_RADII[i - 2]!)
      wheel.angle += wheel.spinSpeed * STEP
      wheel.load = 1580
    }
  }
}

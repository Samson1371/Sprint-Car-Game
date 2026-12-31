import { type PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { trackConfig } from '../../../config/track'
import type { CarFrame } from '../../shared/race'
import type { RaceCameraId } from '../../shared/view'
import { type GroundHeight, keepInside } from '../track/course'

/** Speed at which the picture is as wide as it gets, in metres a second. */
const FAST = 45
const CHASE = { back: 5.3, height: 1.72, lookUp: 0.92, lookAhead: 1.6, fov: 54, fovFast: 68, follow: 4.5, fastestTurn: 2.6, lowest: 0.75, mostOut: 16.4, bank: 0.35 }
/** The driver's eye, in the car's own axes. */
export const DRIVER_EYE: Readonly<Vector3> = new Vector3(0, 1.225, -0.475)
const HELMET = { from: DRIVER_EYE, to: new Vector3(0, 1.02, 3), fov: 76, fovFast: 82, turnHead: 0.5, mostTurn: 0.42 }
const MOST_STEP = 1 / 60
/** While the push vehicle is behind the car, the chase camera goes out to one side and up to see past it. */
const PUSHED = { back: 6, height: 3.4, side: 3.4, in: 6, out: 1.1 }
const PITS = trackConfig.pits

/** Out in the pit lane, behind one of its two gates. */
const inPitLane = ({ x, z }: Vector3): boolean =>
  z < PITS.bounds.zMax && [PITS.exitGate, PITS.entryGate].some(({ xMin, xMax }) => x > xMin - 3 && x < xMax + 3)

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
const wrap = (angle: number): number => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
const clamp = (x: number, most: number): number => Math.min(most, Math.max(-most, x))

/** The two views while driving. */
export class RaceCamera {
  /** The way the chase camera looks, radians about +Y from +Z, and how fast that is turning. */
  private yaw = 0
  private yawRate = 0
  /** Runs a little behind the car's speed, so the car pulls away on the gas and comes back on the brakes. */
  private easedSpeed = 0
  private head = 0
  private shake = 0
  private time = 0
  private fresh = true
  /** 0 to 1, how far the camera has moved to see past a push vehicle. */
  private lifted = 0
  private pushed = false
  private readonly travel = [0, 0, 0, 0]
  private readonly position = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly nose = new Vector3()
  private readonly up = new Vector3()
  private readonly look = new Vector3()

  constructor(private readonly ground: GroundHeight) {}

  /** The car jumped, or a drive began: go straight to the new place. */
  cut(): void {
    this.fresh = true
  }

  /** Metres a second into the wall. */
  hit(speed: number): void {
    this.shake = Math.min(1, this.shake + speed / 14)
  }

  /** `dt` is 0 while the drive stands still. */
  update(camera: PerspectiveCamera, view: RaceCameraId, car: Readonly<CarFrame>, dt: number, pushed = false, flipped = false): void {
    this.pushed = pushed
    this.position.copy(car.position as Vector3)
    this.rotation.copy(car.rotation as Quaternion)
    this.nose.set(0, 0, 1).applyQuaternion(this.rotation)
    this.up.set(0, 1, 0).applyQuaternion(this.rotation)
    if (this.fresh) this.settle(car)
    for (let left = dt; left > 1e-6; left -= MOST_STEP) this.step(car, Math.min(left, MOST_STEP))
    this.feelBumps(car, dt)
    if (view === 'chase') this.placeChase(camera, car, flipped)
    else this.placeHelmet(camera, car)
    camera.far = 400
  }

  private settle(car: Readonly<CarFrame>): void {
    this.yaw = this.headingOf(car) ?? Math.atan2(this.nose.x, this.nose.z)
    this.yawRate = 0
    this.easedSpeed = car.speed
    this.head = 0
    this.shake = 0
    car.wheels.forEach((wheel, i) => (this.travel[i] = wheel.travel))
    this.lifted = this.pushed ? 1 : 0
    this.fresh = false
  }

  /** Where the car is going. Standing still or creeping, that says nothing, so it fades over to where the car points. */
  private headingOf(car: Readonly<CarFrame>): number | null {
    const { x, z } = car.velocity
    const flat = Math.hypot(x, z), moving = smoothstep(1.5, 7, flat)
    const byNose = (1 - moving) * 0.8, byWay = flat > 0.01 ? moving / flat : 0
    const wantX = x * byWay + this.nose.x * byNose, wantZ = z * byWay + this.nose.z * byNose
    // Rolling backward the two cancel out for a moment. Hold still until one wins.
    return Math.hypot(wantX, wantZ) < 0.15 ? null : Math.atan2(wantX, wantZ)
  }

  private step(car: Readonly<CarFrame>, dt: number): void {
    const heading = this.headingOf(car)
    if (heading !== null) {
      // Follows the turning too, so it doesn't trail behind through a long corner.
      const off = wrap(heading - this.yaw)
      this.yawRate = clamp(this.yawRate + off * CHASE.follow * CHASE.follow * dt, CHASE.fastestTurn)
      this.yaw = wrap(this.yaw + clamp(this.yawRate + off * 2 * CHASE.follow, 2 * CHASE.fastestTurn) * dt)
    }
    const ease = (rate: number): number => 1 - Math.exp(-rate * dt)
    this.easedSpeed += (car.speed - this.easedSpeed) * ease(2.2)
    const turn = clamp(-car.slideAngle * HELMET.turnHead, HELMET.mostTurn) * smoothstep(3, 9, car.speed)
    this.head += (turn - this.head) * ease(5)
    this.shake *= Math.exp(-5.5 * dt)
    // Quick to rise, slow to come down, so the vehicle has peeled away first.
    this.lifted += ((this.pushed ? 1 : 0) - this.lifted) * ease(this.pushed ? PUSHED.in : PUSHED.out)
    this.time += dt
  }

  /** Ruts reach the camera only through the wheels that ran over them. */
  private feelBumps(car: Readonly<CarFrame>, dt: number): void {
    car.wheels.forEach((wheel, i) => {
      if (dt > 0) this.shake = Math.max(this.shake, Math.min(0.12, (Math.abs(wheel.travel - this.travel[i]!) / dt) * 0.10))
      this.travel[i] = wheel.travel
    })
  }

  private placeChase(camera: PerspectiveCamera, car: Readonly<CarFrame>, flipped = false): void {
    const { position, look } = this
    const wayX = Math.sin(this.yaw), wayZ = Math.cos(this.yaw)
    const back = CHASE.back + (PUSHED.back - CHASE.back) * this.lifted + (flipped ? 2.2 : 0) + Math.min(0.9, Math.max(-0.6, (car.speed - this.easedSpeed) * 0.12))
    look.set(position.x + wayX * CHASE.lookAhead, position.y + CHASE.lookUp, position.z + wayZ * CHASE.lookAhead)
    const side = PUSHED.side * this.lifted
    camera.position.set(position.x - wayX * back + wayZ * side, 0, position.z - wayZ * back - wayX * side)
    // Only clamp the camera inside the oval wall when the car itself is inside the oval.
    // Following the car out of the pits, it stays in the lane until it has come through the gate itself.
    if (position.z > -42.5 && !inPitLane(camera.position)) keepInside(camera.position, CHASE.mostOut)
    camera.position.y = Math.max(position.y + CHASE.height + (PUSHED.height - CHASE.height) * this.lifted, this.ground.at(camera.position.x, camera.position.z) + CHASE.lowest)
    this.jolt(camera.position, 0.10)
    camera.up.set(0, 1, 0)
    if (!flipped) camera.up.lerp(this.up, CHASE.bank)
    camera.lookAt(look)
    camera.fov = CHASE.fov + (CHASE.fovFast - CHASE.fov) * smoothstep(0, FAST, this.easedSpeed)
    camera.near = 0.15
  }

  private placeHelmet(camera: PerspectiveCamera, car: Readonly<CarFrame>): void {
    const { position, rotation, look } = this
    camera.position.copy(HELMET.from)
    // The head rocks back on the gas and leans out of the turn a little.
    camera.position.z -= clamp((car.speed - this.easedSpeed) * 0.006, 0.025)
    this.jolt(camera.position, 0.02)
    camera.position.applyQuaternion(rotation).add(position)
    look.copy(HELMET.to).sub(HELMET.from)
    const sin = Math.sin(this.head), cos = Math.cos(this.head)
    look.set(look.z * sin, look.y, look.z * cos).add(HELMET.from).applyQuaternion(rotation).add(position)
    camera.up.copy(this.up)
    camera.lookAt(look)
    camera.fov = HELMET.fov + (HELMET.fovFast - HELMET.fov) * smoothstep(0, FAST, this.easedSpeed)
    camera.near = 0.02
  }

  private jolt(point: Vector3, most: number): void {
    const size = this.shake * most
    point.x += Math.sin(this.time * 61) * size * 0.6
    point.y += Math.sin(this.time * 83 + 1) * size
    point.z += Math.sin(this.time * 47 + 2) * size * 0.5
  }
}

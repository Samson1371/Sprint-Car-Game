import { trackConfig } from '../../config/track'
import type { DrivePhase, PitFrame, PushRigFrame, RaceEvent } from '../shared/race'
import type { Pedals } from './car/car'
import { clamp, headingOf } from './math'
import { heightAt } from './track/ground'
import { wrapAngle } from './track/shape'

const { pits } = trackConfig

/** Target infield parking spot for the push vehicle after peeling off the back straight. */
const PEEL_TARGET = { x: 6, z: -19.5 }
/** Controlled speed (m/s) while climbing the pit gate ramp and turning onto the back straight. */
const GATE_PUSH_SPEED = 5.8
/** Target push speed in m/s (~23 mph) once aligned down the back straight. */
const TARGET_PUSH_SPEED = 10.5
/** Speed on the back straight at which the 410 fires automatically (m/s). */
const AUTO_FIRE_SPEED = 8.8
/** Minimum speed on the back straight to fire the 410 when the player presses gas (m/s). */
const MANUAL_FIRE_SPEED = 6.0
/** Backstretch racing heading (-X). */
const BACKSTRAIGHT_HEADING = -Math.PI / 2
/** Fallback time limit (seconds) so a push can never hang. */
const MAX_PUSH_TIME = 11.0

export interface PushStep {
  pedals: Pedals
  engineLit: boolean
  pushForce: number
}

/**
 * Coordinates the backstretch pits, team trailer bay detection, and the push truck / four-wheeler
 * push-start sequence from the pit staging lane onto the back straight.
 */
export class PitController {
  private phase: DrivePhase = 'racing'
  private engineLit = true
  private atTrailer = false
  private pushTime = 0
  private pushOffset = 4.8
  private readonly rig: PushRigFrame = {
    visible: false,
    state: 'parked',
    position: { x: PEEL_TARGET.x, y: 0, z: PEEL_TARGET.z },
    heading: BACKSTRAIGHT_HEADING,
    speed: 0,
    beacon: false,
  }

  constructor(readonly enabled: boolean) {}

  get isPushing(): boolean {
    return this.enabled && this.phase === 'pushing'
  }

  get isEngineLit(): boolean {
    return !this.enabled || this.engineLit
  }

  /** Sets up a fresh push-start from the pit staging lane. */
  stagePush(vehicle: 'truck' | 'atv'): { x: number; z: number; heading: number } {
    this.pushOffset = vehicle === 'atv' ? 3.15 : 4.8
    const { x, z, heading } = pits.staging
    this.phase = 'pushing'
    this.engineLit = false
    this.atTrailer = false
    this.pushTime = 0
    this.rig.visible = true
    this.rig.state = 'pushing'
    this.rig.beacon = true
    this.rig.speed = 0
    this.placeRigBehind(x, z, heading)
    return { x, z, heading }
  }

  /** Places the push rig quietly parked on the infield when starting directly on the track. */
  parkRigInfield(): void {
    this.phase = 'racing'
    this.engineLit = true
    this.atTrailer = false
    this.pushTime = 0
    this.rig.visible = this.enabled
    this.rig.state = 'parked'
    this.rig.beacon = false
    this.rig.speed = 0
    this.rig.position.x = PEEL_TARGET.x
    this.rig.position.z = PEEL_TARGET.z
    this.rig.position.y = heightAt(PEEL_TARGET.x, PEEL_TARGET.z)
    this.rig.heading = BACKSTRAIGHT_HEADING
  }

  /** Marks the car back on the racing surface without moving a peeling or parked push rig. */
  leavePits(): void {
    this.phase = 'racing'
    this.engineLit = true
    this.atTrailer = false
  }

  /** Computes push-start steering/force before Car.push() runs. */
  beforeCar(
    carPos: Readonly<{ x: number; z: number }>,
    carRot: Readonly<{ x: number; y: number; z: number; w: number }>,
    carSpeed: number,
    playerPedals: Readonly<Pedals>,
    dt: number,
  ): PushStep {
    if (!this.enabled || this.phase !== 'pushing') {
      return { pedals: playerPedals, engineLit: this.isEngineLit, pushForce: 0 }
    }
    this.pushTime += dt
    const carHeading = headingOf(carRot)
    const throughGate = carPos.z > -41.8
    // Sub-stage 1: climb straight through the pit exit gate.
    // Sub-stage 2: curve smoothly left onto the back straight line (z = -35.5, heading -PI/2).
    const targetX = throughGate ? carPos.x - 14 : 36.2
    const targetZ = throughGate ? -35.5 : -39.5
    const desiredHeading = Math.atan2(targetX - carPos.x, targetZ - carPos.z)
    const headingError = wrapAngle(desiredHeading - carHeading)
    const autoSteer = clamp(headingError * 2.2, -0.95, 0.95)
    const steer = clamp(autoSteer + playerPedals.steer * 0.2, -1, 1)
    const aligned = Math.abs(wrapAngle(BACKSTRAIGHT_HEADING - carHeading)) < 0.55
    const wantedSpeed = throughGate && aligned ? TARGET_PUSH_SPEED : GATE_PUSH_SPEED
    const pushForce = clamp((wantedSpeed - carSpeed) * 1100, 0, 5600)
    return {
      pedals: { steer, gas: 0, brake: 0 },
      engineLit: false,
      pushForce,
    }
  }

  /** Updates pit state, engine fire-off, trailer parking, and push rig movement after world.step(). */
  afterCar(
    carPos: Readonly<{ x: number; z: number }>,
    carRot: Readonly<{ x: number; y: number; z: number; w: number }>,
    carSpeed: number,
    playerGas: number,
    dt: number,
    events: RaceEvent[],
  ): void {
    if (!this.enabled) return
    const carHeading = headingOf(carRot)

    if (this.phase === 'pushing') {
      this.placeRigBehind(carPos.x, carPos.z, carHeading)
      this.rig.speed = carSpeed
      const onBackstretch = carPos.z > -41.0
      const linedUp = Math.abs(wrapAngle(BACKSTRAIGHT_HEADING - carHeading)) < 0.24
      const fired =
        (onBackstretch && linedUp && (carSpeed >= AUTO_FIRE_SPEED || (carSpeed >= MANUAL_FIRE_SPEED && playerGas > 0.2))) ||
        this.pushTime >= MAX_PUSH_TIME
      if (fired) {
        this.engineLit = true
        this.phase = 'racing'
        this.rig.state = 'peeling'
        events.push({ type: 'fired' })
      }
      return
    }

    if (this.rig.state === 'peeling') {
      this.stepPeelOff(dt)
    }

    const inPits = carPos.z < pits.bounds.zMax
    if (!inPits) {
      this.phase = 'racing'
      this.atTrailer = false
      return
    }

    const { trailerBay } = pits
    const inBay =
      Math.abs(carPos.x - trailerBay.x) <= trailerBay.halfWidth &&
      Math.abs(carPos.z - trailerBay.z) <= trailerBay.halfLength
    this.atTrailer = inBay && carSpeed < 2.2
    this.phase = this.atTrailer ? 'parked' : 'pits'
  }

  write(out: PitFrame): void {
    out.phase = this.phase
    out.engineLit = this.isEngineLit
    out.atTrailer = this.atTrailer
    out.pushRig.visible = this.rig.visible
    out.pushRig.state = this.rig.state
    out.pushRig.position.x = this.rig.position.x
    out.pushRig.position.y = this.rig.position.y
    out.pushRig.position.z = this.rig.position.z
    out.pushRig.heading = this.rig.heading
    out.pushRig.speed = this.rig.speed
    out.pushRig.beacon = this.rig.beacon
  }

  private placeRigBehind(carX: number, carZ: number, carHeading: number): void {
    const rx = carX - Math.sin(carHeading) * this.pushOffset
    const rz = carZ - Math.cos(carHeading) * this.pushOffset
    this.rig.position.x = rx
    this.rig.position.z = rz
    this.rig.position.y = heightAt(rx, rz)
    this.rig.heading = carHeading
  }

  private stepPeelOff(dt: number): void {
    const dx = PEEL_TARGET.x - this.rig.position.x
    const dz = PEEL_TARGET.z - this.rig.position.z
    const dist = Math.hypot(dx, dz)
    if (dist < 1.2) {
      this.rig.state = 'parked'
      this.rig.speed = 0
      this.rig.beacon = false
      return
    }
    const desired = Math.atan2(dx, dz)
    const err = wrapAngle(desired - this.rig.heading)
    const maxTurn = 1.65 * dt
    this.rig.heading = wrapAngle(this.rig.heading + clamp(err, -maxTurn, maxTurn))
    const targetSpeed = clamp(dist * 0.55, 1.5, 6.5)
    this.rig.speed += (targetSpeed - this.rig.speed) * Math.min(1, dt * 2.4)
    this.rig.position.x += Math.sin(this.rig.heading) * this.rig.speed * dt
    this.rig.position.z += Math.cos(this.rig.heading) * this.rig.speed * dt
    this.rig.position.y = heightAt(this.rig.position.x, this.rig.position.z)
  }
}

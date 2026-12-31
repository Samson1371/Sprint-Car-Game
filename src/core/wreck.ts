import type { PushRigFrame, Quat, RaceEvent, Vec3, WreckFrame, WreckKind, WreckStage } from '../shared/race'
import type { Car } from './car/car'
import { clamp, dot, headingOf, mix, readAxes, standOn } from './math'
import { heightAt, normalAt } from './track/ground'
import { wrapAngle } from './track/shape'

/** Wall impact speed (m/s normal into the wall) that breaks the front or rear end on a single slam. */
const BREAK_HIT_SPEED = 10.5
/** Wall impact speed (m/s normal into the wall) above which repeated heavy hits accumulate structural wear. */
const WEAR_HIT_SPEED = 7.5
/** Wall impact speed (m/s normal into the wall) that launches the sprint car into a flip. */
const FLIP_HIT_SPEED = 15.0
/** Second hard hit on an already broken car that flips it. */
const BROKEN_FLIP_SPEED = 11.5
/** Minimum seconds between counted wall hits so a single scrape doesn't stack. */
const HIT_COOLDOWN = 0.65
/** Seconds the car must stay settled before the recovery truck rolls out. */
const SETTLE_TIME = 1.0
/** Maximum tumbling wait before recovery starts anyway. */
const MAX_TUMBLE_TIME = 6.5
/** Seconds the truck pauses to hook the tow sling or line up its push bumper. */
const HOOK_TIME = 1.2
/** Maximum tow/push time before automatically finishing recovery. */
const MAX_RECOVER_TIME = 12.0
/** Seconds after reaching the infield/pit area before auto-repairing. */
const DONE_HOLD = 0.8

/** Metres between the middles of the truck and the car: pushing it from behind, or towing it. */
const PUSH_GAP = 4.8
const TOW_GAP = 4.35

/** Infield recovery exit point (near the backstretch infield apron / pit exit). */
const RECOVERY_EXIT = { x: -12, z: -18 }

function blendQuat(from: Readonly<Quat>, to: Readonly<Quat>, t: number): Quat {
  const sign = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w < 0 ? -1 : 1
  const x = mix(from.x * sign, to.x, t)
  const y = mix(from.y * sign, to.y, t)
  const z = mix(from.z * sign, to.z, t)
  const w = mix(from.w * sign, to.w, t)
  const len = Math.hypot(x, y, z, w) || 1
  return { x: x / len, y: y / len, z: z / len, w: w / len }
}

/**
 * Manages realistic sprint car wrecks: broken front axles, broken rear ends, high-speed wall flips,
 * and automatic infield recovery by either a tow truck (wrecker) for flips or a push truck for broken cars.
 */
export class WreckController {
  kind: WreckKind = 'none'
  stage: WreckStage = 'none'
  tow = false
  crumple = 0
  private wear = 0
  private sinceHit = HIT_COOLDOWN
  private stageTime = 0
  private settledFor = 0
  private hookStartRot: Quat = { x: 0, y: 0, z: 0, w: 1 }
  private hookStartPos: Vec3 = { x: 0, y: 0, z: 0 }
  private truckStart = { x: 0, z: 0, heading: 0 }
  private truckMark = { x: 0, z: 0, heading: 0 }
  private readonly truck: PushRigFrame = {
    visible: false,
    state: 'parked',
    position: { x: 0, y: 0, z: -18 },
    heading: 0,
    speed: 0,
    beacon: false,
  }

  constructor(readonly enabled: boolean) {}

  get active(): boolean {
    return this.enabled && this.kind !== 'none'
  }

  get isFlipped(): boolean {
    return this.enabled && this.kind === 'flipped'
  }

  /** True once the recovery truck has hooked onto the car and is moving it off the track. */
  get isBeingRecovered(): boolean {
    return this.enabled && (this.stage === 'hooking' || this.stage === 'recovering' || this.stage === 'done')
  }

  /** True when recovery has finished and the car is ready to be repaired/reset. */
  get readyToRepair(): boolean {
    return this.enabled && this.stage === 'done' && this.stageTime >= DONE_HOLD
  }

  reset(): void {
    this.kind = 'none'
    this.stage = 'none'
    this.tow = false
    this.crumple = 0
    this.wear = 0
    this.sinceHit = HIT_COOLDOWN
    this.stageTime = 0
    this.settledFor = 0
    this.truck.visible = false
    this.truck.state = 'parked'
    this.truck.speed = 0
    this.truck.beacon = false
  }

  /** Evaluates a wall impact and breaks the front/rear end or launches the car into a flip. */
  onWallHit(hitSpeed: number, hitAt: Readonly<Vec3>, car: Car, events: RaceEvent[]): void {
    if (!this.enabled || this.isBeingRecovered) return
    if (this.kind === 'flipped') return
    if (this.sinceHit < HIT_COOLDOWN) return

    const pos = car.body.translation()
    const axes = readAxes(car.body.rotation(), {
      left: { x: 0, y: 0, z: 0 },
      up: { x: 0, y: 0, z: 0 },
      forward: { x: 0, y: 0, z: 0 },
    })
    const dx = hitAt.x - pos.x
    const dy = hitAt.y - pos.y
    const dz = hitAt.z - pos.z
    const localZ = dot({ x: dx, y: dy, z: dz }, axes.forward)
    const localX = dot({ x: dx, y: dy, z: dz }, axes.left)

    const shouldFlip = hitSpeed >= FLIP_HIT_SPEED || (this.kind !== 'none' && hitSpeed >= BROKEN_FLIP_SPEED)
    if (shouldFlip) {
      this.sinceHit = 0
      this.kind = 'flipped'
      this.stage = 'tumbling'
      this.tow = true
      this.crumple = clamp((hitSpeed - 12) / 8, 0.6, 1)
      this.stageTime = 0
      this.settledFor = 0
      // Launch the car upward and into a realistic sprint-car barrel roll away from the wall.
      const vel = car.body.linvel()
      const lift = clamp(hitSpeed * 0.36, 3.8, 6.2)
      car.body.setLinvel({ x: vel.x * 0.72, y: Math.max(vel.y, 0) + lift, z: vel.z * 0.72 }, true)
      const rollSign = localX <= 0 ? -1 : 1
      const rollRate = rollSign * clamp(hitSpeed * 0.48, 5.5, 9.5)
      const pitchRate = -Math.sign(localZ || 1) * clamp(hitSpeed * 0.16, 1.5, 3.2)
      const ang = car.body.angvel()
      car.body.setAngvel(
        {
          x: ang.x + axes.forward.x * rollRate + axes.left.x * pitchRate,
          y: ang.y + axes.forward.y * rollRate + axes.left.y * pitchRate,
          z: ang.z + axes.forward.z * rollRate + axes.left.z * pitchRate,
        },
        true,
      )
      car.dropLine()
      events.push({ type: 'wreck', kind: 'flipped' })
      return
    }

    if (this.kind === 'none' && hitSpeed >= WEAR_HIT_SPEED) {
      this.sinceHit = 0
      this.wear += hitSpeed >= BREAK_HIT_SPEED ? 1 : (hitSpeed - WEAR_HIT_SPEED) / (BREAK_HIT_SPEED - WEAR_HIT_SPEED) * 0.55
      if (this.wear >= 1) {
        this.kind = localZ >= -0.15 ? 'front' : 'rear'
        this.stage = 'tumbling'
        this.tow = false
        this.crumple = clamp((hitSpeed - 7) / 6, 0.55, 1)
        this.stageTime = 0
        this.settledFor = 0
        car.dropLine()
        events.push({ type: 'wreck', kind: this.kind })
      }
    }
  }

  /** Steps the recovery sequence (settling → truck approaching → hooking → towing/pushing off → done). */
  step(car: Car, dt: number): void {
    this.sinceHit += dt
    if (!this.active) return
    this.stageTime += dt
    const pos = car.body.translation()
    const vel = car.body.linvel()
    const ang = car.body.angvel()
    const speed = Math.hypot(vel.x, vel.y, vel.z)
    const angSpeed = Math.hypot(ang.x, ang.y, ang.z)

    if (this.stage === 'tumbling') {
      if (speed < 0.9 && angSpeed < 0.65) this.settledFor += dt
      else this.settledFor = 0
      if (this.settledFor >= SETTLE_TIME || this.stageTime >= MAX_TUMBLE_TIME) {
        this.beginApproach(pos)
      }
      return
    }

    if (this.stage === 'approaching') {
      const carHeading = headingOf(car.body.rotation())
      // Wrecker pulls up in front of the flipped car facing toward the infield exit;
      // Push truck pulls up behind the broken car's tail tank to push it off.
      const exitHeading = Math.atan2(RECOVERY_EXIT.x - pos.x, RECOVERY_EXIT.z - pos.z)
      const targetX = this.tow ? pos.x + Math.sin(exitHeading) * TOW_GAP : pos.x - Math.sin(carHeading) * PUSH_GAP
      const targetZ = this.tow ? pos.z + Math.cos(exitHeading) * TOW_GAP : pos.z - Math.cos(carHeading) * PUSH_GAP
      const dist = this.driveTruckToward(targetX, targetZ, 7.5, dt)
      if (dist < 1.25 || this.stageTime > 8.5) {
        this.stage = 'hooking'
        this.stageTime = 0
        this.truck.speed = 0
        this.hookStartRot = { ...car.body.rotation() }
        this.hookStartPos = { ...pos }
        this.truckStart = { x: this.truck.position.x, z: this.truck.position.z, heading: this.truck.heading }
        this.truckMark = { x: targetX, z: targetZ, heading: this.tow ? exitHeading : carHeading }
        car.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        car.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      }
      return
    }

    if (this.stage === 'hooking') {
      const t = clamp(this.stageTime / HOOK_TIME, 0, 1)
      const exitHeading = Math.atan2(RECOVERY_EXIT.x - this.hookStartPos.x, RECOVERY_EXIT.z - this.hookStartPos.z)
      // The truck swings round onto its mark, so neither it nor the car jumps.
      const { truckStart: from, truckMark: to } = this
      this.truck.position.x = mix(from.x, to.x, t)
      this.truck.position.z = mix(from.z, to.z, t)
      this.truck.position.y = heightAt(this.truck.position.x, this.truck.position.z)
      this.truck.heading = wrapAngle(from.heading + wrapAngle(to.heading - from.heading) * t)
      if (this.tow) {
        // Right the flipped car onto its wheels and lift the nose slightly onto the wrecker's sling.
        const upright = standOn(normalAt(this.hookStartPos.x, this.hookStartPos.z, { x: 0, y: 1, z: 0 }), exitHeading)
        const targetY = heightAt(this.hookStartPos.x, this.hookStartPos.z) + 0.14
        car.body.setTranslation(
          { x: this.hookStartPos.x, y: mix(this.hookStartPos.y, targetY, t), z: this.hookStartPos.z },
          true,
        )
        car.body.setRotation(blendQuat(this.hookStartRot, upright, t), true)
      }
      car.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      car.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      if (this.stageTime >= HOOK_TIME) {
        this.stage = 'recovering'
        this.stageTime = 0
      }
      return
    }

    if (this.stage === 'recovering') {
      const dist = this.driveTruckToward(RECOVERY_EXIT.x, RECOVERY_EXIT.z, 5.2, dt)
      const fwdX = Math.sin(this.truck.heading)
      const fwdZ = Math.cos(this.truck.heading)
      // Wrecker tows the car behind its boom; push truck pushes the car ahead of its push bumper.
      const offset = this.tow ? -TOW_GAP : PUSH_GAP
      const cx = this.truck.position.x + fwdX * offset
      const cz = this.truck.position.z + fwdZ * offset
      const cy = heightAt(cx, cz) + (this.tow ? 0.14 : 0)
      const norm = normalAt(cx, cz, { x: 0, y: 1, z: 0 })
      car.body.setTranslation({ x: cx, y: cy, z: cz }, true)
      car.body.setRotation(standOn(norm, this.truck.heading), true)
      car.body.setLinvel({ x: fwdX * this.truck.speed, y: 0, z: fwdZ * this.truck.speed }, true)
      car.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      if (dist < 2.5 || this.stageTime >= MAX_RECOVER_TIME) {
        this.stage = 'done'
        this.stageTime = 0
        this.truck.speed = 0
      }
      return
    }

    if (this.stage === 'done') {
      car.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      car.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }
  }

  write(out: WreckFrame): void {
    out.kind = this.kind
    out.stage = this.stage
    out.tow = this.tow
    out.crumple = this.crumple
    out.truck.visible = this.truck.visible
    out.truck.state = this.truck.state
    out.truck.position.x = this.truck.position.x
    out.truck.position.y = this.truck.position.y
    out.truck.position.z = this.truck.position.z
    out.truck.heading = this.truck.heading
    out.truck.speed = this.truck.speed
    out.truck.beacon = this.truck.beacon
  }

  private beginApproach(carPos: Readonly<Vec3>): void {
    this.stage = 'approaching'
    this.stageTime = 0
    // Start the wrecker/push truck on the infield grass well clear of the car, aimed toward it.
    const sx = clamp(carPos.x * 0.35, -24, 24)
    const sz = clamp(carPos.z * 0.35, -15, 15)
    this.truck.visible = true
    this.truck.state = 'pushing'
    this.truck.beacon = true
    this.truck.position.x = sx
    this.truck.position.z = sz
    this.truck.position.y = heightAt(sx, sz)
    this.truck.heading = Math.atan2(carPos.x - sx, carPos.z - sz)
    this.truck.speed = 0
  }

  private driveTruckToward(tx: number, tz: number, maxSpeed: number, dt: number): number {
    const dx = tx - this.truck.position.x
    const dz = tz - this.truck.position.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.05) {
      this.truck.speed = 0
      return dist
    }
    const desired = Math.atan2(dx, dz)
    const err = wrapAngle(desired - this.truck.heading)
    const maxTurn = 2.1 * dt
    this.truck.heading = wrapAngle(this.truck.heading + clamp(err, -maxTurn, maxTurn))
    const wantedSpeed = clamp(dist * 1.1, 1.4, maxSpeed) * (Math.abs(err) > 1.0 ? 0.45 : 1)
    this.truck.speed += (wantedSpeed - this.truck.speed) * Math.min(1, dt * 3.0)
    this.truck.position.x += Math.sin(this.truck.heading) * this.truck.speed * dt
    this.truck.position.z += Math.cos(this.truck.heading) * this.truck.speed * dt
    this.truck.position.y = heightAt(this.truck.position.x, this.truck.position.z)
    return dist
  }
}

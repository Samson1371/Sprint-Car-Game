import RAPIER, { type Collider, type RigidBody, type World } from '@dimforge/rapier3d-compat'
import { carConfig } from '../../../config/car'
import { trackConfig } from '../../../config/track'
import { helpConfig } from '../../../config/help'
import type { Tuning } from '../../../config/tuning'
import type { Vec3 } from '../../shared/race'
import type { MutableRaceFrame } from '../frame'
import { type Axes, clamp, cross, dot, headingOf, mix, normalize, readAxes, smoothStep, standOn } from '../math'
import { heightAt, heightOnTrack, normalAt } from '../track/ground'
import { locate, placeAt, type TrackSpot } from '../track/shape'
import { type Roughness, type Surface, surfaceAt } from '../track/surface'
import { brakeAxle, Engine } from './driveline'
import { helpWithGas } from './gasHelp'
import { StraightHands } from './straightHands'
import { turnToward, wantedSteer } from './steering'
import { Tire } from './tire'
import { dragPerSpeed, frontWing, topWing, type WingForce, wingForce } from './wings'

const { body: bodyConfig, wheels: wheelConfig, suspension, driveline, brakes, tires, upright, outline } = carConfig
const GRAVITY = 9.81
/** The tires react much faster than the car moves, so they are worked out in smaller slices of each step. */
const TIRE_SLICES = 4

/** What the driver's hands and feet are doing, after key ramps and help. */
export interface Pedals {
  /** -1 to 1. Positive is left. */
  steer: number
  gas: number
  brake: number
}

/** One corner of the car: where it meets the ground, and the tire that stands there. */
interface Corner {
  readonly config: (typeof wheelConfig)[number]
  readonly tire: Tire
  /** Newtons it carries when the car stands still on flat ground. */
  readonly restLoad: number
  readonly surface: Surface
  readonly foot: Vec3
  readonly normal: Vec3
  /** Along the wheel, and to its left, flat on the ground. */
  readonly along: Vec3
  readonly across: Vec3
  spin: number
  angle: number
  travel: number
  load: number
  grip: number
  speedAlong: number
  speedAcross: number
  /** Averages over the slices of a step. */
  pushAlong: number
  pushAcross: number
}

const zero = (): Vec3 => ({ x: 0, y: 0, z: 0 })

function restLoads(): number[] {
  const weight = bodyConfig.mass * GRAVITY
  const [fl, fr, rl, rr] = wheelConfig
  const frontShare = (bodyConfig.center.z - rl.z) / (fl.z - rl.z)
  const leftShare = (left: number, right: number): number => (bodyConfig.center.x - right) / (left - right)
  const frontLeft = leftShare(fl.x, fr.x)
  const rearLeft = leftShare(rl.x, rr.x)
  return [frontShare * frontLeft, frontShare * (1 - frontLeft), (1 - frontShare) * rearLeft, (1 - frontShare) * (1 - rearLeft)].map((share) => share * weight)
}

/** The sprint car: one solid body that Rapier moves, pushed around by its tires, springs, wings and engine. */
export class Car {
  readonly body: RigidBody
  readonly collider: Collider
  private readonly corners: Corner[]
  private readonly engine = new Engine()
  private readonly axes: Axes = { left: zero(), up: zero(), forward: zero() }
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }
  private readonly force = zero()
  private readonly torque = zero()
  private readonly wing: WingForce = { left: 0, down: 0, back: 0 }
  private rearSpin = 0
  private steer = 0
  /** The side the driver last steered to, 1 for left. 0 before any. */
  private steeredTo = 0
  private lastSlide = 0
  private slidBefore = 0
  private readonly hands = new StraightHands()
  /** The pedal after help. */
  private gas = 0
  private pedals: Pedals = { steer: 0, gas: 0, brake: 0 }

  constructor(
    world: World,
    private readonly roughness: Roughness,
  ) {
    const { mass, center, inertia } = bodyConfig
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setAdditionalMassProperties(mass, center, inertia, { x: 0, y: 0, z: 0, w: 1 }).setCcdEnabled(true).setCanSleep(false),
    )
    const corners = outline.points.flatMap(([x, z]) => [x, outline.bottom, z, x, outline.top, z])
    const shape = RAPIER.ColliderDesc.roundConvexHull(new Float32Array(corners), outline.rounding)
    if (!shape) throw new Error('config/car.ts: the outline points do not make a solid shape')
    // The least friction of the two wins, so a wall never grabs harder than the car's own setting.
    shape.setDensity(0).setFriction(outline.friction).setRestitution(outline.bounce).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
    this.collider = world.createCollider(shape, this.body)
    const loads = restLoads()
    this.corners = wheelConfig.map((config, i) => ({
      config,
      tire: new Tire(),
      restLoad: loads[i]!,
      surface: { id: 'slick', grip: 1, slip: 1, drag: 0 },
      foot: zero(),
      normal: { x: 0, y: 1, z: 0 },
      along: zero(),
      across: zero(),
      spin: 0,
      angle: 0,
      travel: 0,
      load: 0,
      grip: 1,
      speedAlong: 0,
      speedAcross: 0,
      pushAlong: 0,
      pushAcross: 0,
    }))
  }

  /** Stands the car still at a track position, facing the racing direction. */
  putAt(along: number, out: number): void {
    const { x, z, heading } = placeAt(along, out)
    this.putAtWorld(x, z, heading)
  }

  /** Stands the car still at an arbitrary world (x, z) and heading. */
  putAtWorld(x: number, z: number, heading: number): void {
    this.body.setTranslation({ x, y: heightAt(x, z), z }, true)
    this.body.setRotation(standOn(normalAt(x, z, zero()), heading), true)
    this.body.setLinvel(zero(), true)
    this.body.setAngvel(zero(), true)
    this.engine.reset()
    this.rearSpin = 0
    this.steer = 0
    this.steeredTo = 0
    this.onWall = false
    this.lastSlide = 0
    this.slidBefore = 0
    this.hands.reset()
    this.gas = 0
    this.pedals = { steer: 0, gas: 0, brake: 0 }
    for (const corner of this.corners) {
      corner.tire.reset()
      corner.spin = 0
      corner.travel = 0
      corner.load = corner.restLoad
      corner.speedAlong = 0
      corner.speedAcross = 0
    }
  }

  /** Radians the front wheels are turned. Positive is left. */
  get steerAngle(): number {
    return this.steer
  }

  /** Set while the wall touches the car, from the step before. */
  onWall = false

  /** After a hit the car goes another way, so the help must not steer back to the one from before. */
  dropLine(): void {
    this.hands.reset()
  }

  /** Works out every force for the coming step and hands the total to Rapier. */
  push(pedals: Readonly<Pedals>, help: number, tuning: Readonly<Tuning>, dt: number, engineLit = true, pushForce = 0, damage: import('../../shared/race').WreckKind = 'none'): void {
    this.pedals = pedals
    if (Math.abs(pedals.steer) > 0.35) this.steeredTo = Math.sign(pedals.steer)
    else if (Math.abs(pedals.steer) < 0.05 && Math.abs(this.lastSlide) < 0.04) this.steeredTo = 0
    const position = this.body.translation()
    const velocity = this.body.linvel()
    const turning = this.body.angvel()
    const axes = readAxes(this.body.rotation(), this.axes)
    const middle = this.body.worldCom()
    Object.assign(this.force, zero())
    Object.assign(this.torque, zero())

    const forward = dot(velocity, axes.forward)
    const left = dot(velocity, axes.left)
    const frontAxle = wheelConfig[0].z - bodyConfig.center.z
    const slide = Math.atan2(-left, forward)
    const slideTurn = slide - this.lastSlide
    // The angle jumps from PI to -PI as the car goes around backward.
    const slideGrowth = Math.abs(slideTurn) > 1 ? 0 : slideTurn / dt
    this.lastSlide = slide
    // A car that hardly moves can go any way without sliding.
    const speed = Math.hypot(forward, left)
    const sliding = smoothStep(helpConfig.still.from, helpConfig.still.to, speed)
    this.slidBefore *= Math.max(0, 1 - dt / helpConfig.swingBack.memory)
    if (Math.abs(slide * sliding) > Math.abs(this.slidBefore)) this.slidBefore = slide * sliding
    // At a crawl there is no direction to follow yet, and a little wheelspin is what gets the car going.
    const rolling = smoothStep(0, helpConfig.followFrom, forward)
    const upTurning = dot(turning, axes.up)
    const moving = smoothStep(0, helpConfig.followFrom, speed)
    const heading = { x: position.x, z: position.z, nose: headingOf(this.body.rotation()), course: Math.atan2(velocity.x, velocity.z), turning: upTurning, bend: (upTurning - slideGrowth) * moving, slide: slide * moving, forward }
    const hands = { steer: this.hands.step(pedals.steer, heading, dt), holding: this.hands.holding }
    const motion = { forward, frontLeft: left + upTurning * frontAxle, slide: slide * sliding, slideGrowth: slideGrowth * sliding, slidBefore: this.slidBefore }
    const wanted = damage === 'front' ? -0.45 + pedals.steer * 0.12 : wantedSteer(pedals.steer, this.steeredTo, motion, rolling, hands, help, tuning)
    this.steer = turnToward(this.steer, wanted, tuning, dt)
    const treadSpeed = (this.rearSpin * (wheelConfig[2].radius + wheelConfig[3].radius)) / 2
    const canDrive = engineLit && damage === 'none'
    this.gas = canDrive ? helpWithGas(pedals.gas, treadSpeed, speed, slide, rolling, help) : 0
    // On the gas a car lies flat along the wall, too fast to turn off it. Steering away from it, which is left going
    // the racing way, the scrape takes the power as lifting would. A slow car keeps it all, to work itself free.
    const along = smoothStep(outline.wall.friction.slowBelow, outline.wall.friction.fastAbove, speed)
    if (this.onWall && pedals.steer > 0) this.gas *= mix(1, outline.wall.gasLeft, pedals.steer * along)
    this.engine.followPedal(this.gas, tuning.throttleBite, dt)

    for (const corner of this.corners) this.standCorner(corner, position, velocity, turning, middle)
    if (damage === 'front') this.corners[1]!.grip *= 0.15
    else if (damage === 'rear') this.corners[3]!.grip *= 0.2
    this.turnWheels(damage !== 'none' ? Math.max(pedals.brake, 0.35) : pedals.brake, tuning, dt, canDrive)
    for (const corner of this.corners) this.pushCorner(corner, middle)
    if (damage === 'front' || damage === 'rear') {
      // Broken axle / spindle dragging in the clay pulls the disabled car to a halt.
      const dragForce = damage === 'front' ? 2600 : 2200
      if (speed > 0.15) {
        const inv = 1 / Math.max(speed, 0.15)
        this.force.x -= velocity.x * inv * dragForce
        this.force.z -= velocity.z * inv * dragForce
      }
    }
    this.pushAir(position, velocity, forward, left, middle, tuning)
    if (pushForce > 0) {
      this.force.x += axes.forward.x * pushForce
      this.force.y += axes.forward.y * pushForce
      this.force.z += axes.forward.z * pushForce
    }
    if (damage === 'flipped') this.standCage(position, velocity, turning, middle)
    else this.keepUpright(position, turning)

    this.body.resetForces(true)
    this.body.resetTorques(true)
    this.body.addForce(this.force, true)
    this.body.addTorque(this.torque, true)
  }

  /** Finds the ground under one corner, how far its spring is squeezed and how fast its tire moves over the dirt. */
  private standCorner(corner: Corner, position: Vec3, velocity: Vec3, turning: Vec3, middle: Vec3): void {
    const { config, foot, normal, along, across } = corner
    const { left, up, forward } = this.axes
    foot.x = position.x + left.x * config.x + forward.x * config.z
    foot.y = position.y + left.y * config.x + forward.y * config.z
    foot.z = position.z + left.z * config.x + forward.z * config.z
    const spot = locate(foot.x, foot.z, this.spot)
    surfaceAt(spot.out, corner.surface)
    corner.grip = this.roughness.gripAt(spot.along, spot.out)
    // A wide tire bridges ruts, so it rides on the average of its middle and both edges.
    const edgeX = left.x * config.halfWidth
    const edgeZ = left.z * config.halfWidth
    const ground =
      (heightOnTrack(spot.along, spot.out) + heightAt(foot.x + edgeX, foot.z + edgeZ) + heightAt(foot.x - edgeX, foot.z - edgeZ)) / 3 +
      this.roughness.bumpAt(spot.along, spot.out)
    normalAt(foot.x, foot.z, normal)

    const facing = Math.max(0.3, dot(up, normal))
    const hang = corner.restLoad / suspension.spring
    corner.travel = clamp(((ground - foot.y) * normal.y) / facing, -hang, 0.4)

    const arm = { x: foot.x - middle.x, y: foot.y - middle.y, z: foot.z - middle.z }
    const swing = cross(turning, arm, zero())
    const speed = { x: velocity.x + swing.x, y: velocity.y + swing.y, z: velocity.z + swing.z }
    const closing = -dot(speed, normal) / facing
    const past = Math.max(0, corner.travel - suspension.bumpTravel)
    const springs = corner.restLoad + corner.travel * suspension.spring + past * suspension.bumpSpring
    const { damper, bumpRelease, bumpFull, mostLoad } = suspension
    const held = closing > 0 ? damper.squeeze : damper.release + bumpRelease * Math.min(1, past / bumpFull)
    // At full droop the wheel hangs in the air and carries nothing.
    corner.load = corner.travel <= -hang ? 0 : clamp(Math.min(springs, mostLoad) + closing * held, 0, mostLoad)

    const angle = config.rear ? 0 : this.steer
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    along.x = forward.x * cos + left.x * sin
    along.y = forward.y * cos + left.y * sin
    along.z = forward.z * cos + left.z * sin
    const lift = dot(along, normal)
    along.x -= normal.x * lift
    along.y -= normal.y * lift
    along.z -= normal.z * lift
    normalize(along)
    cross(normal, along, across)
    corner.speedAlong = dot(speed, along)
    corner.speedAcross = dot(speed, across)
    corner.pushAlong = 0
    corner.pushAcross = 0
  }

  /** Turns the wheels through one step. Both rear wheels share one axle, so stagger and wheelspin come out by themselves. */
  private turnWheels(brake: number, tuning: Readonly<Tuning>, dt: number, engineLit = true): void {
    const slice = dt / TIRE_SLICES
    const slidingShare = clamp(1 - (1 - tires.slidingShare) * (2 - tuning.slideForgiveness), 0.3, 1)
    const [fl, fr, rl, rr] = this.corners as [Corner, Corner, Corner, Corner]
    const grab = (corner: Corner, spin: number): number => {
      const { tire, config } = corner
      const tread = spin * config.radius
      const grip = corner.grip * (config.rear ? tuning.rearGrip : tuning.frontGrip)
      tire.step(
        config.rear ? tires.rear : tires.front,
        corner.surface,
        grip,
        slidingShare,
        corner.load,
        corner.speedAlong - tread,
        corner.speedAcross,
        Math.abs(tread),
        slice,
        Math.hypot(corner.speedAlong, corner.speedAcross),
      )
      corner.pushAlong += tire.forceAlong / TIRE_SLICES
      corner.pushAcross += tire.forceAcross / TIRE_SLICES
      return tire.forceAlong * config.radius
    }
    for (let i = 0; i < TIRE_SLICES; i++) {
      for (const corner of [fl, fr]) {
        const spun = corner.spin - (grab(corner, corner.spin) / driveline.frontInertia) * slice
        corner.spin = brakeAxle(spun, brakes.front * brake * tuning.brakePower, driveline.frontInertia, slice)
      }
      const held = grab(rl, this.rearSpin) + grab(rr, this.rearSpin)
      const driveTorque = engineLit ? this.engine.axleTorque(this.rearSpin, tuning.liftRotation) : 0
      const spun = this.rearSpin + ((driveTorque - held) / driveline.rearInertia) * slice
      this.rearSpin = brakeAxle(spun, brakes.rear * brake * tuning.brakePower, driveline.rearInertia, slice)
    }
    rl.spin = this.rearSpin
    rr.spin = this.rearSpin
    for (const corner of this.corners) corner.angle += corner.spin * dt
  }

  private pushCorner(corner: Corner, middle: Vec3): void {
    const { normal, along, across, load, pushAlong, pushAcross, surface, speedAlong, speedAcross, foot } = corner
    // Loose dirt and grass hold the car back even with the wheels rolling free.
    const speed = Math.hypot(speedAlong, speedAcross)
    const plow = (surface.drag * load) / Math.max(1, speed)
    const forward = pushAlong - plow * speedAlong
    const sideways = pushAcross - plow * speedAcross
    this.pushAt(
      {
        x: normal.x * load + along.x * forward + across.x * sideways,
        y: normal.y * load + along.y * forward + across.y * sideways,
        z: normal.z * load + along.z * forward + across.z * sideways,
      },
      foot,
      middle,
    )
  }

  private pushAir(position: Vec3, velocity: Vec3, forward: number, left: number, middle: Vec3, tuning: Readonly<Tuning>): void {
    const { axes } = this
    for (const wing of [topWing, frontWing]) {
      const push = wingForce(wing, forward, left, tuning.wingGrip, this.wing)
      const at = {
        x: position.x + axes.up.x * wing.at.y + axes.forward.x * wing.at.z,
        y: position.y + axes.up.y * wing.at.y + axes.forward.y * wing.at.z,
        z: position.z + axes.up.z * wing.at.y + axes.forward.z * wing.at.z,
      }
      this.pushAt(
        {
          x: axes.left.x * push.left - axes.up.x * push.down - axes.forward.x * push.back,
          y: axes.left.y * push.left - axes.up.y * push.down - axes.forward.y * push.back,
          z: axes.left.z * push.left - axes.up.z * push.down - axes.forward.z * push.back,
        },
        at,
        middle,
      )
    }
    const drag = dragPerSpeed(Math.hypot(velocity.x, velocity.y, velocity.z))
    this.force.x -= velocity.x * drag
    this.force.y -= velocity.y * drag
    this.force.z -= velocity.z * drag
  }

  /** Stops the car rolling over, which waits for the wreck stage. Does nothing at the lean of normal driving. */
  private keepUpright(position: Vec3, turning: Vec3): void {
    const normal = normalAt(position.x, position.z, zero())
    const axis = cross(this.axes.up, normal, zero())
    const lean = Math.atan2(Math.hypot(axis.x, axis.y, axis.z), dot(this.axes.up, normal))
    if (lean <= upright.freeLean) return
    normalize(axis)
    const falling = -dot(turning, axis)
    const most = clamp((lean - upright.freeLean) * upright.spring + falling * upright.damper, 0, upright.most)
    this.torque.x += axis.x * most
    this.torque.y += axis.y * most
    this.torque.z += axis.z * most
  }

  /** Roll-cage, wing, and nose/tail ground contacts while the car is tumbling or resting upside down. */
  private standCage(position: Vec3, velocity: Vec3, turning: Vec3, middle: Vec3): void {
    const { left, up, forward } = this.axes
    const points: readonly [number, number, number][] = [
      [0.65, 1.55, 0.7],
      [-0.65, 1.55, 0.7],
      [0.65, 1.55, -0.95],
      [-0.65, 1.55, -0.95],
      [0, 0.65, 1.45],
      [0, 0.65, -1.35],
    ]
    for (const [lx, ly, lz] of points) {
      const at = {
        x: position.x + left.x * lx + up.x * ly + forward.x * lz,
        y: position.y + left.y * lx + up.y * ly + forward.y * lz,
        z: position.z + left.z * lx + up.z * ly + forward.z * lz,
      }
      const ground = heightAt(at.x, at.z)
      const depth = ground - at.y
      if (depth <= 0) continue
      const normal = normalAt(at.x, at.z, zero())
      const arm = { x: at.x - middle.x, y: at.y - middle.y, z: at.z - middle.z }
      const spinVel = cross(turning, arm, zero())
      const vx = velocity.x + spinVel.x
      const vy = velocity.y + spinVel.y
      const vz = velocity.z + spinVel.z
      const vn = vx * normal.x + vy * normal.y + vz * normal.z
      const push = clamp(depth * 24000 - vn * 2600, 0, 14000)
      if (push <= 0) continue
      const tx = vx - normal.x * vn
      const ty = vy - normal.y * vn
      const tz = vz - normal.z * vn
      const slideSpeed = Math.hypot(tx, ty, tz)
      const drag = slideSpeed > 0.05 ? Math.min(push * 0.75, slideSpeed * 900) / slideSpeed : 0
      this.pushAt(
        {
          x: normal.x * push - tx * drag,
          y: normal.y * push - ty * drag,
          z: normal.z * push - tz * drag,
        },
        at,
        middle,
      )
    }
    // Gentle angular damping in the dirt so a tumbled car comes to rest cleanly.
    this.torque.x -= turning.x * 160
    this.torque.y -= turning.y * 160
    this.torque.z -= turning.z * 160
  }

  private pushAt(force: Vec3, at: Vec3, middle: Vec3): void {
    const twist = cross({ x: at.x - middle.x, y: at.y - middle.y, z: at.z - middle.z }, force, zero())
    this.force.x += force.x
    this.force.y += force.y
    this.force.z += force.z
    this.torque.x += twist.x
    this.torque.y += twist.y
    this.torque.z += twist.z
  }

  /** Radians from where the car goes to where it points. Positive: nose to the left. 0 when it hardly moves. */
  slideAngle(): number {
    const velocity = this.body.linvel()
    const axes = readAxes(this.body.rotation(), this.axes)
    const forward = dot(velocity, axes.forward)
    const left = dot(velocity, axes.left)
    // The direction of a car that only creeps is noise.
    return -Math.atan2(left, forward) * smoothStep(0.3, 1.5, Math.hypot(forward, left))
  }

  write(frame: MutableRaceFrame, engineLit = true): void {
    const { car } = frame
    const position = this.body.translation()
    const velocity = this.body.linvel()
    Object.assign(car.position, position)
    Object.assign(car.rotation, this.body.rotation())
    Object.assign(car.velocity, velocity)
    car.speed = Math.hypot(velocity.x, velocity.y, velocity.z)
    car.slideAngle = this.slideAngle()
    car.steer = this.steer
    car.throttle = this.gas
    car.brake = this.pedals.brake
    car.engineRpm = engineLit ? this.engine.rpm(this.rearSpin) : 0
    for (const [i, corner] of this.corners.entries()) {
      const wheel = car.wheels[i]!
      wheel.angle = corner.angle
      wheel.spinSpeed = corner.spin
      wheel.travel = corner.travel
      wheel.slip = corner.load > 0 ? Math.hypot(corner.speedAlong - corner.spin * corner.config.radius, corner.speedAcross) : 0
      wheel.load = corner.load
      wheel.surface = corner.surface.id
      wheel.onGround = corner.load > 0
    }
  }

  /** True while every number is real and the car is on the ground side of the world. */
  isSound(pitsOpen = false): boolean {
    const { x, y, z } = this.body.translation()
    const velocity = this.body.linvel()
    const q = this.body.rotation()
    const real = [x, y, z, velocity.x, velocity.y, velocity.z, q.x, q.y, q.z, q.w, this.rearSpin, this.steer].every(Number.isFinite)
    const onOval = locate(x, z, this.spot).out < trackConfig.wall.out
    const inPits = pitsOpen && z < -trackConfig.insideRadius && x >= trackConfig.pits.bounds.xMin - 2 && x <= trackConfig.pits.bounds.xMax + 2 && z >= trackConfig.pits.bounds.zMin - 2
    return real && (onOval || inPits) && y > heightAt(x, z) - 0.5
  }
}

import type { World } from '@dimforge/rapier3d-compat'
import { carConfig } from '../../../config/car'
import type { Vec3 } from '../../shared/race'
import { cross, dot, mix, rotate, smoothStep } from '../math'
import { locate, type TrackSpot } from '../track/shape'
import { inPitGate, inPitYard, levelGap, wallGap } from '../track/wall'
import type { Car } from './car'

const { outline } = carConfig
const { friction, hitFriction, mostGrab, bounce, bounceFrom, pushOut, mostPushOut, graze } = outline.wall
/** Metres. Farther off than the car is long, so nothing of it can be touching. */
const NOWHERE_NEAR = 4
/** Metres more than a corner can move in one step, plus what the lean of the wall takes off. */
const NOT_THIS_STEP = 1
/** Times the pushes at all the corners are worked out against each other. They settle in fewer. */
const ROUNDS = 12
const AXES = ['x', 'y', 'z'] as const

const zero = (): Vec3 => ({ x: 0, y: 0, z: 0 })

/** One direction the wall can push a corner of the car in. */
class Push {
  readonly way = zero()
  /** How a push of 1 twists the car, and how much faster that makes it turn. */
  readonly twist = zero()
  readonly spun = zero()
  /** Kilograms the corner feels like in this direction. */
  heft = 0
  /** Newton seconds given so far in this step. */
  given = 0

  aim(arm: Vec3, lightness: number, spins: InverseInertia): void {
    cross(arm, this.way, this.twist)
    turnBy(spins, this.twist, this.spun)
    this.heft = 1 / (lightness + dot(this.twist, this.spun))
    this.given = 0
  }
}

/** One corner of the car's outline. */
class Corner {
  /** From the car's middle of weight. */
  readonly arm = zero()
  readonly off = new Push()
  /** The drag along the face, level and up. */
  readonly level = new Push()
  readonly up = new Push()
  /** Metres a second toward the wall just before. */
  into = 0
  /** Metres a second away from the wall it must have after the step. */
  wanted = 0

  constructor(readonly place: Readonly<Vec3>) {}
}

/**
 * Keeps the car's outline in front of the outside wall. The wall is straight or curves around the car, never toward
 * it, so only the outline's own corners can meet it, and checking those is exact.
 *
 * Rapier can do this only with a wall made of pieces. The car catches on the joints between boxes, and a surface of
 * triangles throws it off faster than it came in and reports no force.
 */
export class WallContact {
  /** Newtons the wall pushed with in the last step, and how fast and where the car ran into it. */
  force = 0
  into = 0
  /** True while any of the car is as good as touching, pressed on or not. */
  grazing = false
  readonly at = zero()
  private readonly corners = outline.points.flatMap(([x, z]) => [outline.bottom, outline.top].map((y) => new Corner({ x, y, z })))
  private readonly touching: Corner[] = []
  /** 1 / the car's kilograms. */
  private lightness = 0
  private friction = 0
  /** Newton seconds of drag one corner can take in this step. */
  private mostDrag = 0
  private readonly spot: TrackSpot = { along: 0, out: 0, heading: 0 }
  private readonly velocity = zero()
  private readonly turning = zero()
  private readonly total = zero()
  private readonly twist = zero()

  constructor(
    private readonly world: World,
    private readonly car: Car,
    private readonly pitsOpen = false,
  ) {}

  /** Call with every other force of the step already on the car, just before the world steps. */
  push(dt: number): void {
    this.force = 0
    this.into = 0
    this.grazing = false
    const { body } = this.car
    const position = body.translation()
    if (this.pitsOpen && inPitYard(position.x, position.z) && position.z < -43.6) return
    if (levelGap(position.x, position.z) > NOWHERE_NEAR) return
    // Copied, because Rapier uses the same memory for its next answer.
    const spins = [...body.effectiveWorldInvInertia().elements] as unknown as InverseInertia
    this.lightness = 1 / body.mass()
    const { heading } = locate(position.x, position.z, this.spot)
    const { x, z } = body.linvel()
    const outward = z * Math.sin(heading) - x * Math.cos(heading)
    this.friction = mix(friction.slow, friction.fast, smoothStep(friction.slowBelow, friction.fastAbove, Math.hypot(x, z)))
    this.mostDrag = (hitFriction * Math.max(0, outward) + mostGrab) / this.lightness
    this.findTouching(spins, dt)
    if (this.touching.length === 0) return

    this.moveFreely(spins, dt)
    Object.assign(this.total, zero())
    Object.assign(this.twist, zero())
    for (let round = 0; round < ROUNDS; round++) for (const corner of this.touching) this.settle(corner)
    body.applyImpulse(this.total, true)
    body.applyTorqueImpulse(this.twist, true)
    this.report(dt)
  }

  /** Collects the corners that would reach the wall within this step. */
  private findTouching(spins: InverseInertia, dt: number): void {
    const { body } = this.car
    const position = body.translation()
    const rotation = body.rotation()
    const middle = body.worldCom()
    const { lightness } = this
    Object.assign(this.velocity, body.linvel())
    Object.assign(this.turning, body.angvel())
    this.touching.length = 0
    for (const corner of this.corners) {
      const { place, arm, off, level, up } = corner
      const at = rotate(rotation, place)
      for (const axis of AXES) at[axis] += position[axis]
      if (this.pitsOpen && (inPitGate(at.x, at.z) || inPitYard(at.x, at.z))) continue
      if (levelGap(at.x, at.z) > NOT_THIS_STEP) continue
      const gap = wallGap(at, off.way) - outline.rounding
      for (const axis of AXES) arm[axis] = at[axis] - middle[axis]
      off.aim(arm, lightness, spins)
      corner.into = -this.speedOf(off)
      if (gap < graze) this.grazing = true
      // Twice as far as it moves in a step, because the other forces of the step can bring it closer still.
      if (gap > 2 * Math.max(0, corner.into) * dt + 0.02) continue

      corner.wanted = gap > 0 ? -gap / dt : Math.min(mostPushOut, (-gap / dt) * pushOut)
      if (corner.into > bounceFrom && gap < corner.into * dt) corner.wanted = Math.max(corner.wanted, bounce * corner.into)
      const flat = Math.hypot(off.way.x, off.way.z)
      level.way.x = off.way.z / flat
      level.way.z = -off.way.x / flat
      cross(off.way, level.way, up.way)
      level.aim(arm, lightness, spins)
      up.aim(arm, lightness, spins)
      this.touching.push(corner)
    }
  }

  /** Moves `velocity` and `turning` on to what they would be after the step with no wall there. */
  private moveFreely(spins: InverseInertia, dt: number): void {
    const { body } = this.car
    const force = body.userForce()
    const spun = turnBy(spins, body.userTorque(), zero())
    for (const axis of AXES) {
      this.velocity[axis] += dt * (this.world.gravity[axis] + force[axis] * this.lightness)
      this.turning[axis] += dt * spun[axis]
    }
  }

  /** Corrects the pushes at one corner, given what all the others do now. */
  private settle({ off, level, up, wanted }: Corner): void {
    this.give(off, Math.max(0, off.given + (wanted - this.speedOf(off)) * off.heft))
    // The drag along the face may not be more than its share of the push, whichever way it points.
    const levelDrag = level.given - this.speedOf(level) * level.heft
    const upDrag = up.given - this.speedOf(up) * up.heft
    const share = Math.min(1, Math.min(this.friction * off.given, this.mostDrag) / (Math.hypot(levelDrag, upDrag) || 1))
    this.give(level, levelDrag * share)
    this.give(up, upDrag * share)
  }

  /** Changes a push to a new size, and the car's motion with it. */
  private give(push: Push, size: number): void {
    const more = size - push.given
    push.given = size
    const faster = more * this.lightness
    for (const axis of AXES) {
      this.total[axis] += push.way[axis] * more
      this.twist[axis] += push.twist[axis] * more
      this.velocity[axis] += push.way[axis] * faster
      this.turning[axis] += push.spun[axis] * more
    }
  }

  /** Metres a second a corner moves in the direction of a push. */
  private speedOf({ way, twist }: Push): number {
    return dot(way, this.velocity) + dot(twist, this.turning)
  }

  private report(dt: number): void {
    this.force = Math.hypot(this.total.x, this.total.y, this.total.z) / dt
    const middle = this.car.body.worldCom()
    for (const { off, into, arm } of this.touching) {
      if (off.given === 0 || into <= this.into) continue
      this.into = into
      for (const axis of AXES) this.at[axis] = middle[axis] + arm[axis]
    }
  }
}

/** xx, xy, xz, yy, yz and zz of how easily the car turns about each axis of the world. */
type InverseInertia = readonly [number, number, number, number, number, number]

function turnBy([xx, xy, xz, yy, yz, zz]: InverseInertia, v: Readonly<Vec3>, out: Vec3): Vec3 {
  out.x = xx * v.x + xy * v.y + xz * v.z
  out.y = xy * v.x + yy * v.y + yz * v.z
  out.z = xz * v.x + yz * v.y + zz * v.z
  return out
}

import {
  type BufferGeometry, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3,
} from 'three'
import type { CarFrame, SurfaceId } from '../../shared/race'
import type { Quality } from '../../shared/view'
import { CLOD_COLOUR, CLOD_SHAPE, GRAVITY, lampUniform, PUFF_COLOUR, PUFF_SHAPE } from '../shading/dirt'

/** Where each tire meets the ground, in car space, how wide it is, and how much dirt it digs up. */
const TIRES = [
  { x: 0.66, z: 1.1, radius: 0.344, width: 0.18, digs: 0.22 },
  { x: -0.66, z: 1.1, radius: 0.344, width: 0.18, digs: 0.3 },
  { x: 0.65, z: -1.1, radius: 0.38, width: 0.32, digs: 0.62 },
  { x: -0.75, z: -1.1, radius: 0.4245, width: 0.38, digs: 1.35 },
] as const

/** How much each kind of ground gives up, as clods and as dust. */
const GROUND: Record<SurfaceId, { clods: number; dust: number }> = {
  tacky: { clods: 1.35, dust: 0.62 },
  slick: { clods: 0.6, dust: 0.95 },
  loose: { clods: 2.35, dust: 1.75 },
  infield: { clods: 0.9, dust: 0.7 },
}

/** Most pieces in the air at once, and most made in a second by one tire working as hard as it can. */
const POOLS = {
  low: { clods: 1600, dust: 150, clodRate: 2500, dustRate: 115 },
  high: { clods: 5200, dust: 360, clodRate: 6800, dustRate: 250 },
}
/** Seconds a piece has to stay before nobody would miss it, standing still. The faster the car, the sooner its dirt is behind the camera. */
const STAYS = { clods: 0.85, dust: 2.15 }
/** Metres a second at which half that time is enough. */
const LEFT_BEHIND = 14
/** Every tire digging as hard as it can in the loosest ground, next to one good tire. */
const HARDEST = { clods: 4.5, dust: 3.4 }
/** Metres a second of sliding: below the first a tire throws nothing, and at the second it throws all it can. */
const LEAST_SLIP = 1.2
const MOST_SLIP = 14
const RATED_LOAD = 1900
/** Dust a tire lifts just by rolling fast, next to a full slide. */
const ROLLING_DUST = 0.09
/** Metres a second. No clod leaves faster, however fast the wheel spins. */
const FASTEST = 14.5
/** Share of the car's own speed the wake gives to clods, at most, and to dust. */
const CARRIED_CLODS = 0.55
const CARRIED_DUST = 0.62

/** How much lamp light the dust holds, next to the clay it came from. */
const DUST_GLOW = 0.58

const between = (low: number, high: number): number => low + Math.random() * (high - low)
/** Metres a second to one side or the other, seldom much. Without it the trail leaves the tire with a straight edge, like a wall. */
const billow = (): number => (Math.random() + Math.random() + Math.random() - 1.5) * 2.4

/**
 * Share of the wanted dirt to make, so no piece has to go while it can still be seen. A harder slide still makes more:
 * the room there is gets shared out over the whole range, not used up by a small slide. All in pieces a second.
 */
function share(wanted: number, most: number, room: number): number {
  return wanted > 0 ? Math.min(1, (room * Math.min(1, wanted / most) ** 0.34) / wanted) : 1
}

/** Clay and dust off the player's tires. Each piece stays where the world left it, so the dust hangs over the track behind the car. */
export class Dirt {
  readonly group = new Group()
  private readonly time = { value: 0 }
  private readonly clods: Pool
  private readonly dust: Pool
  private readonly pool: (typeof POOLS)[Quality]
  /** Parts of a piece still owed by each tire. */
  private readonly owed = TIRES.map(() => ({ clods: 0, dust: 0 }))
  /** What each tire would throw this frame, in pieces a second, and how hard it slides, 0 to 1. */
  private readonly wants = TIRES.map(() => ({ clods: 0, dust: 0, slide: 0 }))
  private readonly up = new Vector3()
  private readonly nose = new Vector3()
  private readonly turn = new Quaternion()
  /** The way the bottom of the tire drags across the ground. The dirt goes with it. */
  private readonly drag = new Vector3()
  private readonly from = new Vector3()
  private readonly way = new Vector3()

  constructor(light: { key: Vector3; strength: { value: number } }, quality: Quality) {
    const pool = this.pool = POOLS[quality]
    const lump = new IcosahedronGeometry(1, quality === 'high' ? 1 : 0), square = new PlaneGeometry(1, 1)
    this.clods = new Pool(lump, pool.clods, new ShaderMaterial({
      uniforms: { uTime: this.time, uKey: { value: light.key }, uStrength: light.strength, uLamp: lampUniform },
      vertexShader: /* glsl */ `
        attribute vec4 start; attribute vec4 velocity; attribute vec4 shape;
        uniform float uTime; uniform vec3 uKey;
        ${CLOD_SHAPE}
        void main() {
          float t = uTime - start.w;
          if (t < 0.0 || t > shape.y) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
          // Air slows the small pieces first.
          float drag = mix(2.2, 0.55, clamp(shape.x * 60.0, 0.0, 1.0));
          vec3 v = velocity.xyz * exp(-drag * t); v.y -= ${GRAVITY.toFixed(1)} * t;
          vec3 centre = start.xyz + velocity.xyz * (1.0 - exp(-drag * t)) / drag; centre.y -= ${(GRAVITY / 2).toFixed(1)} * t * t;
          // Gone once it is back on the ground, which slopes the way it did under the tire.
          float height = centre.y - start.y + shape.z * (centre.x - start.x) + velocity.w * (centre.z - start.z);
          float near = smoothstep(1.0, 3.0, distance(centre, cameraPosition));
          gl_Position = projectionMatrix * viewMatrix * vec4(flyingClod(centre, v * 0.45, shape.x * step(-0.08, height) * near, shape.w, uTime, uKey), 1.0);
        }`,
      fragmentShader: CLOD_COLOUR,
    }))
    this.dust = new Pool(square, pool.dust, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: this.time, uStrength: light.strength, uLamp: lampUniform, uGlow: { value: DUST_GLOW } },
      vertexShader: /* glsl */ `
        attribute vec4 start; attribute vec4 velocity; attribute vec4 shape;
        uniform float uTime; varying float vFade; varying float vSeed;
        ${PUFF_SHAPE}
        void main() {
          float t = uTime - start.w, age = t / shape.y;
          vSeed = shape.w;
          vec3 centre = start.xyz + velocity.xyz * (1.0 - exp(-2.2 * t)) / 2.2;
          float size = shape.x * (0.35 + 2.7 * sqrt(max(age, 0.0)));
          centre.y += size * 0.22;
          vec4 view = viewMatrix * vec4(centre, 1.0);
          // Thins out in front of the camera, so driving through it never blanks the picture.
          vFade = smoothstep(0.0, 0.04, age) * pow(max(1.0 - age, 0.0), 1.4) * shape.z * smoothstep(0.8, 3.0, -view.z);
          gl_Position = t < 0.0 || vFade < 0.004 ? vec4(0.0, 0.0, -2.0, 1.0) : dustPuff(view, size, shape.w * 6.28 + t * (shape.w - 0.5) * 0.7);
        }`,
      fragmentShader: PUFF_COLOUR,
    }))
    this.dust.mesh.renderOrder = 5
    this.group.add(this.clods.mesh, this.dust.mesh)
    lump.dispose()
    square.dispose()
  }

  /** The car jumped: nothing it threw before belongs in the picture. */
  clear(): void {
    this.clods.clear()
    this.dust.clear()
    for (const owed of this.owed) owed.clods = owed.dust = 0
  }

  /** Call every frame of a drive. With no time gone by, everything hangs still. */
  update(car: Readonly<CarFrame>, dt: number): void {
    if (dt <= 0) return
    this.time.value += dt
    const { position, rotation, velocity, wheels, speed } = car
    this.turn.set(rotation.x, rotation.y, rotation.z, rotation.w)
    this.up.set(0, 1, 0).applyQuaternion(this.turn)
    this.nose.set(0, 0, 1).applyQuaternion(this.turn)
    let clods = 0, dust = 0
    wheels.forEach((wheel, i) => {
      const tire = TIRES[i]!, wants = this.wants[i]!, ground = GROUND[wheel.surface]
      wants.slide = Math.min(1, Math.max(0, (Math.abs(wheel.slip) - LEAST_SLIP) / (MOST_SLIP - LEAST_SLIP)))
      const work = wheel.onGround ? wants.slide * Math.min(1.4, wheel.load / RATED_LOAD) * tire.digs : 0
      const rolling = wheel.onGround ? ROLLING_DUST * tire.digs * Math.min(1, speed / 40) ** 2 : 0
      clods += wants.clods = work * ground.clods * this.pool.clodRate
      dust += wants.dust = (work + rolling) * ground.dust * this.pool.dustRate
    })
    const hurry = 1 + speed / LEFT_BEHIND
    const clodShare = share(clods, HARDEST.clods * this.pool.clodRate, (this.pool.clods / STAYS.clods) * hurry)
    const dustShare = share(dust, HARDEST.dust * this.pool.dustRate, (this.pool.dust / STAYS.dust) * hurry)
    // Fewer puffs, each a little thicker, hide about as much.
    const thicker = Math.min(1.5, dustShare ** -0.5)
    wheels.forEach((wheel, i) => {
      const tire = TIRES[i]!, owed = this.owed[i]!, { clods, dust, slide } = this.wants[i]!
      owed.clods += clods * clodShare * dt
      owed.dust += dust * dustShare * dt
      if (owed.clods < 1 && owed.dust < 1) return
      this.drag.set(velocity.x, velocity.y, velocity.z).addScaledVector(this.nose, -wheel.spinSpeed * tire.radius)
      for (; owed.clods >= 1; owed.clods--) this.throwClod(position, tire, velocity, (0.4 + 0.7 * slide) * (wheel.surface === 'loose' ? 1.25 : 1), dt)
      for (; owed.dust >= 1; owed.dust--) this.liftDust(position, tire, velocity, slide, thicker, dt)
    })
    this.clods.send()
    this.dust.send()
  }

  private place(position: Readonly<CarFrame['position']>, tire: (typeof TIRES)[number], height: number): void {
    this.from.set(tire.x + (Math.random() - 0.5) * tire.width, height, tire.z - 0.22).applyQuaternion(this.turn)
    this.from.x += position.x
    this.from.y += position.y
    this.from.z += position.z
  }

  private throwClod(position: Readonly<CarFrame['position']>, tire: (typeof TIRES)[number], velocity: Readonly<CarFrame['velocity']>, strength: number, dt: number): void {
    this.place(position, tire, 0.09)
    // Most clay leaves in a low, fast fan. High cushion pieces loft into a tall sprint car rooster tail.
    const high = Math.random() ** 2.2
    this.way.copy(this.drag).multiplyScalar(between(0.32, 0.85) * (0.95 - 0.35 * high)).clampLength(0, FASTEST)
      .addScaledVector(this.up, (1.0 + 7.4 * high + 2.1 * Math.random()) * strength)
    const carried = Math.random() * CARRIED_CLODS
    this.way.x += velocity.x * carried + (Math.random() + Math.random() - 1) * 1.7 * strength
    this.way.z += velocity.z * carried + (Math.random() + Math.random() - 1) * 1.7 * strength
    // Damp clay shears off the tread as crumbs and walnut-sized cushion clods.
    const size = 0.009 + 0.021 * Math.random() ** 4.5
    const { x, y, z } = this.up
    const safeY = Math.abs(y) < 0.05 ? (y < 0 ? -0.05 : 0.05) : y
    this.clods.add(this.from, this.time.value - Math.random() * dt, this.way, z / safeY, size, between(0.65, 1.35), x / safeY)
  }

  private liftDust(position: Readonly<CarFrame['position']>, tire: (typeof TIRES)[number], velocity: Readonly<CarFrame['velocity']>, slide: number, thicker: number, dt: number): void {
    this.place(position, tire, 0.05)
    // Pulled along in the car's wake at first, then it hangs.
    this.way.copy(this.drag).multiplyScalar(between(0.08, 0.28)).clampLength(0, 5)
    this.way.x += velocity.x * CARRIED_DUST + billow()
    this.way.y += between(0.3, 1.3)
    this.way.z += velocity.z * CARRIED_DUST + billow()
    const thick = (0.09 + 0.25 * slide) * thicker
    this.dust.add(this.from, this.time.value - Math.random() * dt, this.way, 0, between(0.9, 1.9) * (0.55 + 0.45 * slide), between(1.1, 2.0), thick)
  }
}

/** A fixed number of flying pieces, moved by the graphics card. The oldest makes way for the newest. */
class Pool {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>
  /** Place and time of birth. */
  private readonly start: InstancedBufferAttribute
  private readonly velocity: InstancedBufferAttribute
  /** Size, seconds it lasts, one spare number, and a seed. */
  private readonly shape: InstancedBufferAttribute
  private next = 0
  private added = 0

  constructor(piece: BufferGeometry, private readonly count: number, material: ShaderMaterial) {
    const geometry = new InstancedBufferGeometry()
    geometry.index = piece.index?.clone() ?? null
    for (const name of ['position', 'normal', 'uv'] as const) geometry.setAttribute(name, piece.getAttribute(name).clone())
    const attribute = (): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute
    this.start = attribute()
    this.velocity = attribute()
    this.shape = attribute()
    this.shape.array.fill(1)
    geometry.setAttribute('start', this.start)
    geometry.setAttribute('velocity', this.velocity)
    geometry.setAttribute('shape', this.shape)
    geometry.instanceCount = count
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.clear()
  }

  add(from: Vector3, born: number, velocity: Vector3, extra: number, size: number, lasts: number, spare: number): void {
    const i = this.next
    this.start.setXYZW(i, from.x, from.y, from.z, born)
    this.velocity.setXYZW(i, velocity.x, velocity.y, velocity.z, extra)
    this.shape.setXYZW(i, size, lasts, spare, Math.random())
    this.next = (i + 1) % this.count
    this.added++
  }

  /** Hands the new pieces to the graphics card. */
  send(): void {
    if (this.added === 0) return
    const first = this.next - this.added
    for (const attribute of [this.start, this.velocity, this.shape]) {
      attribute.clearUpdateRanges()
      if (this.added >= this.count) attribute.addUpdateRange(0, this.count * 4)
      else if (first >= 0) attribute.addUpdateRange(first * 4, this.added * 4)
      else {
        attribute.addUpdateRange(0, this.next * 4)
        attribute.addUpdateRange((first + this.count) * 4, -first * 4)
      }
      attribute.needsUpdate = true
    }
    this.added = 0
  }

  clear(): void {
    // Born long ago, so long gone.
    this.start.array.fill(-1e6)
    this.start.clearUpdateRanges()
    this.start.needsUpdate = true
    this.next = this.added = 0
  }
}

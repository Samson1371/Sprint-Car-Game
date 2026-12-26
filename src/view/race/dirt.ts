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
  { x: 0.73, z: -1.1, radius: 0.38, width: 0.32, digs: 0.55 },
  { x: -0.855, z: -1.1, radius: 0.4245, width: 0.36, digs: 1 },
] as const

/** How much each kind of ground gives up, as clods and as dust. */
const GROUND: Record<SurfaceId, { clods: number; dust: number }> = {
  tacky: { clods: 1.1, dust: 0.45 },
  slick: { clods: 0.55, dust: 0.9 },
  loose: { clods: 1.5, dust: 1.25 },
  infield: { clods: 0.8, dust: 0.6 },
}

/** Most pieces in the air at once, and most made in a second by one tire working as hard as it can. */
const POOLS = {
  low: { clods: 1300, dust: 130, clodRate: 2000, dustRate: 95 },
  high: { clods: 4000, dust: 300, clodRate: 5200, dustRate: 200 },
}
/** Metres a second of sliding: below the first a tire throws nothing, and at the second it throws all it can. */
const LEAST_SLIP = 1.5
const MOST_SLIP = 15
const RATED_LOAD = 1900
/** Dust a tire lifts just by rolling fast, next to a full slide. */
const ROLLING_DUST = 0.07
/** Metres a second. No clod leaves faster, however fast the wheel spins. */
const FASTEST = 11
/** Share of the car's own speed the wake gives to clods, at most, and to dust. */
const CARRIED_CLODS = 0.55
const CARRIED_DUST = 0.62

/** How much lamp light the dust holds, next to the clay it came from. */
const DUST_GLOW = 0.58

const between = (low: number, high: number): number => low + Math.random() * (high - low)
/** Metres a second to one side or the other, seldom much. Without it the trail leaves the tire with a straight edge, like a wall. */
const billow = (): number => (Math.random() + Math.random() + Math.random() - 1.5) * 2.4

/** Clay and dust off the player's tires. Each piece stays where the world left it, so the dust hangs over the track behind the car. */
export class Dirt {
  readonly group = new Group()
  private readonly time = { value: 0 }
  private readonly clods: Pool
  private readonly dust: Pool
  private readonly rates: { clods: number; dust: number }
  /** Parts of a piece still owed by each tire. */
  private readonly owed = TIRES.map(() => ({ clods: 0, dust: 0 }))
  private readonly up = new Vector3()
  private readonly nose = new Vector3()
  private readonly turn = new Quaternion()
  /** The way the bottom of the tire drags across the ground. The dirt goes with it. */
  private readonly drag = new Vector3()
  private readonly from = new Vector3()
  private readonly way = new Vector3()

  constructor(light: { key: Vector3; strength: { value: number } }, quality: Quality) {
    const pool = POOLS[quality]
    this.rates = { clods: pool.clodRate, dust: pool.dustRate }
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
    wheels.forEach((wheel, i) => {
      const tire = TIRES[i]!, owed = this.owed[i]!
      if (!wheel.onGround) return
      const slide = Math.min(1, Math.max(0, (Math.abs(wheel.slip) - LEAST_SLIP) / (MOST_SLIP - LEAST_SLIP)))
      const pressed = Math.min(1.4, wheel.load / RATED_LOAD), ground = GROUND[wheel.surface]
      const work = slide * pressed * tire.digs
      owed.clods += work * ground.clods * this.rates.clods * dt
      owed.dust += (work + ROLLING_DUST * tire.digs * Math.min(1, speed / 40) ** 2) * ground.dust * this.rates.dust * dt
      if (owed.clods < 1 && owed.dust < 1) return
      this.drag.set(velocity.x, velocity.y, velocity.z).addScaledVector(this.nose, -wheel.spinSpeed * tire.radius)
      for (; owed.clods >= 1; owed.clods--) this.throwClod(position, tire, velocity, 0.35 + 0.65 * slide, dt)
      for (; owed.dust >= 1; owed.dust--) this.liftDust(position, tire, velocity, slide, dt)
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
    // Most clay leaves in a low, fast fan. A few pieces ride the tread up and go high.
    const high = Math.random() ** 2.6
    this.way.copy(this.drag).multiplyScalar(between(0.3, 0.8) * (0.95 - 0.35 * high)).clampLength(0, FASTEST)
      .addScaledVector(this.up, (0.8 + 6.2 * high + 1.8 * Math.random()) * strength)
    const carried = Math.random() * CARRIED_CLODS
    this.way.x += velocity.x * carried + (Math.random() + Math.random() - 1) * 1.6 * strength
    this.way.z += velocity.z * carried + (Math.random() + Math.random() - 1) * 1.6 * strength
    // Damp clay shears off the tread as crumbs. The biggest lumps are about the size of a walnut.
    const size = 0.008 + 0.017 * Math.random() ** 5
    const { x, y, z } = this.up
    this.clods.add(this.from, this.time.value - Math.random() * dt, this.way, z / y, size, between(0.6, 1.2), x / y)
  }

  private liftDust(position: Readonly<CarFrame['position']>, tire: (typeof TIRES)[number], velocity: Readonly<CarFrame['velocity']>, slide: number, dt: number): void {
    this.place(position, tire, 0.05)
    // Pulled along in the car's wake at first, then it hangs.
    this.way.copy(this.drag).multiplyScalar(between(0.08, 0.28)).clampLength(0, 5)
    this.way.x += velocity.x * CARRIED_DUST + billow()
    this.way.y += between(0.3, 1.3)
    this.way.z += velocity.z * CARRIED_DUST + billow()
    const thick = 0.09 + 0.25 * slide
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

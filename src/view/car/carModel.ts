import { type Euler, type Group, type MeshStandardMaterial, type Object3D, type Quaternion, type Texture, Vector3 } from 'three'
import type { CarFrame, WreckFrame } from '../../shared/race'
import type { Quality, SchemeId } from '../../shared/view'
import { isMesh, loadModel, loadTexture } from '../render/assets'
import { loadTogether } from '../render/release'
import { type CarLook, type CarTextures, createBodyMaterial, createCarLook, createTireMaterial } from './carMaterial'

const SCHEMES: readonly SchemeId[] = [0, 1, 2, 3]
const WHEELS = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] as const
/** The steering column, from the wheel toward the driver. */
const COLUMN = new Vector3(0, 0.4, -1).normalize()
/** Turns of the steering wheel for one of the front wheels. */
const STEERING_RATIO = 2.4
const MOST_STEERING_WHEEL = 1.25

interface PartRest {
  object: Object3D
  position: Vector3
  rotation: Euler
  scale: Vector3
}

/** The car at one quality level. The same car is moved between the garage and the track. */
export class CarModel {
  private readonly wheels: readonly Object3D[]
  private readonly axles: readonly Object3D[]
  private readonly steeringWheel: Object3D
  private readonly topWing: PartRest | null
  private readonly frontWing: PartRest | null
  /** Hub places as the model came, by wheel. */
  private readonly hubs: readonly Vector3[]
  private readonly up = new Vector3()

  private constructor(
    readonly root: Group,
    private readonly body: MeshStandardMaterial,
    private readonly driver: MeshStandardMaterial,
    private readonly rubber: MeshStandardMaterial,
    private readonly look: CarLook,
    private readonly liveries: readonly Texture[],
    private readonly textures: CarTextures,
    private readonly quality: Quality,
  ) {
    this.wheels = WHEELS.map((name) => this.part(name))
    // Leans with its axle, then steers, then rolls.
    for (const wheel of this.wheels) wheel.rotation.order = 'ZYX'
    this.hubs = this.wheels.map((wheel) => wheel.position.clone())
    this.axles = [this.part('axle_front'), this.part('axle_rear')]
    this.steeringWheel = this.part('steering_wheel')
    this.topWing = this.optionalRest('wing_top')
    this.frontWing = this.optionalRest('wing_front')
  }

  private optionalRest(name: string): PartRest | null {
    const object = this.root.getObjectByName(name)
    if (!object) return null
    return { object, position: object.position.clone(), rotation: object.rotation.clone(), scale: object.scale.clone() }
  }

  static async load(quality: Quality, textures: CarTextures): Promise<CarModel> {
    const suffix = quality === 'high' ? '' : '-low'
    const [model, ...liveries] = await loadTogether([
      loadModel(`car${suffix}`),
      ...SCHEMES.map((id) => loadTexture(`livery-${id}`, { colour: true, anisotropy: 8 })),
    ])
    const look = createCarLook()
    const body = createBodyMaterial(liveries[0]!, textures, look, quality)
    const driver = createBodyMaterial(liveries[0]!, textures, look, quality, true)
    const rubber = createTireMaterial(textures, look)
    model.traverse((object) => {
      if (!isMesh(object)) return
      const { geometry } = object
      // three.js would tint the paint with a vertex colour, so give the surface data its own name.
      const surface = geometry.getAttribute('color')
      geometry.deleteAttribute('color')
      geometry.setAttribute('surface', surface)
      ;(object.material as MeshStandardMaterial).dispose()
      object.material = object.name.startsWith('tire') ? rubber : object.name === 'driver' ? driver : body
      object.castShadow = true
      object.receiveShadow = true
    })
    return new CarModel(model, body, driver, rubber, look, liveries, textures, quality)
  }

  /** Another car like this one, in the given paint. It shares the shapes and pictures, so only dispose of its materials. */
  copy(scheme: SchemeId): CarModel {
    const model = this.root.clone(true)
    model.removeFromParent()
    const look = createCarLook()
    const livery = this.liveries[scheme]!
    const body = createBodyMaterial(livery, this.textures, look, this.quality)
    const driver = createBodyMaterial(livery, this.textures, look, this.quality, true)
    const rubber = createTireMaterial(this.textures, look)
    model.traverse((object) => {
      if (!isMesh(object)) return
      object.material = object.name.startsWith('tire') ? rubber : object.name === 'driver' ? driver : body
    })
    return new CarModel(model, body, driver, rubber, look, this.liveries, this.textures, this.quality)
  }

  disposeCopy(): void {
    this.body.dispose()
    this.driver.dispose()
    this.rubber.dispose()
    this.root.removeFromParent()
  }

  part(name: string): Object3D {
    const found = this.root.getObjectByName(name)
    if (!found) throw new Error(`The car has no part named "${name}"`)
    return found
  }

  setScheme(scheme: SchemeId): void {
    this.body.map = this.driver.map = this.liveries[scheme]!
  }

  /** 0 is washed, 1 is caked. */
  setMud(amount: number): void {
    this.look.uMud.value = amount
  }

  /** Which way is up out of the ground here, so the tires flatten against a banked turn too. */
  setGround(up: Vector3): void {
    this.look.uGroundUp.value.copy(up)
  }

  /** Standing on its wheels, with the front ones turned. Positive steers left. */
  stand(steer: number): void {
    this.resetDamage()
    this.wheels.forEach((wheel, i) => {
      wheel.position.copy(this.hubs[i]!)
      wheel.rotation.set(0, i < 2 ? steer : 0, 0)
    })
    this.layAxles()
    this.turnSteeringWheel(steer)
  }

  /** Turns all four wheels, radians. */
  roll(angle: number): void {
    for (const wheel of this.wheels) wheel.rotation.x = angle % (2 * Math.PI)
  }

  /** Puts the car, its wheels and its axles where the simulation says they are. */
  follow(frame: Readonly<CarFrame>, wreck?: Readonly<WreckFrame>): void {
    this.root.position.copy(frame.position as Vector3)
    this.root.quaternion.copy(frame.rotation as Quaternion)
    this.setGround(this.up.set(0, 1, 0).applyQuaternion(this.root.quaternion))
    this.resetDamage()
    this.wheels.forEach((wheel, i) => {
      const { angle, travel } = frame.wheels[i]!
      wheel.position.set(this.hubs[i]!.x, this.hubs[i]!.y + travel, this.hubs[i]!.z)
      wheel.rotation.x = angle % (2 * Math.PI)
      wheel.rotation.y = i < 2 ? frame.steer : 0
    })
    this.layAxles()
    if (wreck && wreck.kind !== 'none') this.applyDamage(wreck)
    this.turnSteeringWheel(frame.steer)
  }

  private resetDamage(): void {
    for (const part of [this.topWing, this.frontWing]) {
      if (!part) continue
      part.object.position.copy(part.position)
      part.object.rotation.copy(part.rotation)
      part.object.scale.copy(part.scale)
    }
  }

  private applyDamage({ kind, crumple }: Readonly<WreckFrame>): void {
    const c = Math.max(0.4, crumple)
    if (kind === 'front') {
      const fr = this.wheels[1]!
      fr.position.z -= 0.16 * c
      fr.position.y += 0.08 * c
      fr.rotation.y += 0.56 * c
      fr.rotation.z -= 0.44 * c
      this.axles[0]!.rotation.z -= 0.24 * c
      if (this.frontWing) {
        this.frontWing.object.rotation.z += 0.34 * c
        this.frontWing.object.rotation.y -= 0.22 * c
        this.frontWing.object.position.y -= 0.05 * c
      }
    } else if (kind === 'rear') {
      const rr = this.wheels[3]!
      rr.position.z -= 0.18 * c
      rr.position.y += 0.1 * c
      rr.rotation.z -= 0.46 * c
      rr.rotation.y -= 0.28 * c
      this.axles[1]!.rotation.z -= 0.26 * c
    } else if (kind === 'flipped') {
      if (this.topWing) {
        this.topWing.object.position.y -= 0.22 * c
        this.topWing.object.scale.y *= 1 - 0.34 * c
        this.topWing.object.rotation.z += 0.28 * c
        this.topWing.object.rotation.x -= 0.14 * c
      }
      if (this.frontWing) {
        this.frontWing.object.rotation.z -= 0.32 * c
        this.frontWing.object.position.y -= 0.06 * c
      }
      this.wheels[1]!.rotation.z -= 0.3 * c
      this.wheels[3]!.rotation.z -= 0.28 * c
    }
  }

  /** Each axle is one solid piece, so it runs straight through its two hubs and both wheels lean with it. */
  private layAxles(): void {
    this.axles.forEach((axle, i) => {
      const left = this.wheels[i * 2]!, right = this.wheels[i * 2 + 1]!
      const slope = (left.position.y - right.position.y) / (left.position.x - right.position.x)
      const atRest = (this.hubs[i * 2]!.y - this.hubs[i * 2 + 1]!.y) / (this.hubs[i * 2]!.x - this.hubs[i * 2 + 1]!.x)
      axle.position.y = right.position.y - right.position.x * slope
      axle.rotation.z = left.rotation.z = right.rotation.z = Math.atan(slope) - Math.atan(atRest)
    })
  }

  private turnSteeringWheel(steer: number): void {
    const turn = Math.min(MOST_STEERING_WHEEL, Math.max(-MOST_STEERING_WHEEL, steer * STEERING_RATIO))
    this.steeringWheel.quaternion.setFromAxisAngle(COLUMN, turn)
    this.look.uHands.value = turn
  }

  dispose(): void {
    this.root.traverse((object) => {
      if (isMesh(object)) object.geometry.dispose()
    })
    this.body.dispose()
    this.driver.dispose()
    this.rubber.dispose()
    for (const livery of this.liveries) livery.dispose()
    this.root.removeFromParent()
  }
}

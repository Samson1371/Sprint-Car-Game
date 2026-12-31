import {
  BackSide, CylinderGeometry, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type Texture, Vector3, type WebGLRenderer,
  type WebGLRenderTarget, CircleGeometry, SphereGeometry,
} from 'three'
import type { Quality } from '../../shared/view'
import { release } from '../render/release'
import { LAMP_COLOUR } from '../shading/common'
import { type Pole, poleStrength } from './poles'
import { createSkyMaterial } from './surfaces'

/** The car stands right under a pole. At full strength its paint and rubber wash out, the way a photo of it would. */
const HELD_BACK = 0.55
/** Metres the strongest light stands to the side of its pole. Dead on, a sharp sliver of light lands on the front left tire and looks like paint. */
const KEY_SHIFT = new Vector3(0, 0, 1.1)

/** Metres from the car to where its lights stand. Only their direction matters. */
const AWAY = 12
const LIGHTS = 3
/** While driving, the strongest pole's shadow on the car is gone by the time another pole is this close to as strong. */
const SHADOW_LEAD = 0.6

/**
 * The three poles that light the car most, as real lights. The baked track doesn't see these.
 * pose() is for the car on its mark. follow() is for a moving car: a pole's light starts from nothing as the pole comes
 * into the three and is back to nothing as it leaves, so no light ever pops.
 */
export class CarLight {
  readonly group = new Group()
  /** Toward each of the three poles. */
  readonly directions: readonly Vector3[] = Array.from({ length: LIGHTS }, () => new Vector3())
  /** The part of all the light here that each pole gives. */
  readonly shares: number[] = [0, 0, 0]
  /** How strongly dirt in the air here is lit. */
  readonly air = { value: 0 }
  /** Strongest first. The first one casts the car's shadow on itself. */
  private readonly lights: readonly DirectionalLight[]
  private readonly key: DirectionalLight
  /** While driving, which pole each place in `directions` belongs to. A pole keeps its place for as long as it counts. */
  private readonly places: (Pole | null)[] = [null, null, null]
  private readonly ranked: { pole: Pole; strength: number }[]

  constructor(poles: readonly Pole[], quality: Quality) {
    this.ranked = poles.map((pole) => ({ pole, strength: 0 }))
    this.lights = this.directions.map(() => {
      const light = new DirectionalLight(LAMP_COLOUR)
      this.group.add(light, light.target)
      return light
    })
    this.key = this.lights[0]!
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024)
    Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 6, far: 18 })
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.012
    // Drawn again only when the car moves.
    this.key.shadow.autoUpdate = false
  }

  /** Lights a car that stands still at this point. */
  pose(at: Vector3): void {
    const total = this.rank(at)
    this.lights.forEach((light, i) => {
      const { pole, strength } = this.ranked[i]!
      this.directions[i]!.copy(pole.position).sub(at).normalize()
      this.shares[i] = (strength / total) * 0.95
      this.shine(light, this.directions[i]!, strength, at)
    })
    this.key.position.add(KEY_SHIFT)
    this.key.shadow.intensity = 1
    this.places.fill(null)
    this.air.value = total * 0.7
    this.refreshShadow()
  }

  /** Lights a moving car. Call every frame. */
  follow(at: Vector3): void {
    const total = this.rank(at)
    const first = this.ranked[0]!.strength, second = this.ranked[1]!.strength, floor = this.ranked[LIGHTS]!.strength
    // What the fading takes away is given back to all three together.
    let three = 0
    for (let i = 0; i < LIGHTS; i++) three += this.ranked[i]!.strength
    const gain = Math.min(1.5, three / Math.max(1e-6, three - LIGHTS * floor))

    this.places.forEach((pole, place) => {
      if (pole && !this.counts(pole)) this.places[place] = null
    })
    for (let i = 0; i < LIGHTS; i++) {
      const { pole, strength } = this.ranked[i]!
      let place = this.places.indexOf(pole)
      if (place < 0) this.places[(place = this.places.indexOf(null))] = pole
      const direction = this.directions[place]!.copy(pole.position).sub(at).normalize()
      this.shares[place] = ((strength - floor) / total) * 0.95
      this.shine(this.lights[i]!, direction, (strength - floor) * gain, at)
    }
    const lead = Math.min(1, (first - second) / (first * SHADOW_LEAD))
    this.key.shadow.intensity = lead * lead * (3 - 2 * lead)
    this.air.value = total * 0.7
    this.refreshShadow()
  }

  refreshShadow(): void {
    this.key.shadow.needsUpdate = true
  }

  dispose(): void {
    this.key.shadow.dispose()
    this.group.removeFromParent()
  }

  /** Sorts the poles by how much light they give here, and returns all of it together. */
  private rank(at: Vector3): number {
    let total = 0
    for (const entry of this.ranked) total += entry.strength = poleStrength(entry.pole, at)
    this.ranked.sort((a, b) => b.strength - a.strength)
    return total
  }

  private counts(pole: Pole): boolean {
    for (let i = 0; i < LIGHTS; i++) if (this.ranked[i]!.pole === pole) return true
    return false
  }

  private shine(light: DirectionalLight, direction: Vector3, strength: number, at: Vector3): void {
    light.intensity = strength * Math.PI * HELD_BACK
    light.target.position.copy(at)
    light.position.copy(at).addScaledVector(direction, AWAY)
  }
}

/** What the paint and chrome reflect: every lamp bank where it really stands, lit clay below, the night sky above. */
export function trackReflections(renderer: WebGLRenderer, poles: readonly Pole[], at: Vector3, sky: Texture): WebGLRenderTarget<Texture> {
  const scene = new Scene()
  const dome = new Mesh(new SphereGeometry(150, 32, 16), createSkyMaterial(sky))
  dome.renderOrder = -1
  scene.add(dome)
  const flat = (colour: Color, side: typeof BackSide | 0 | 2 = 2): MeshBasicMaterial => new MeshBasicMaterial({ color: colour, side })
  for (const pole of poles) {
    const bank = new Mesh(new PlaneGeometry(4.4, 2.2), flat(LAMP_COLOUR.clone().multiplyScalar(42)))
    bank.position.copy(pole.position).sub(at)
    bank.lookAt(0, 0, 0)
    scene.add(bank)
  }
  const ground = new Mesh(new CircleGeometry(70, 32), flat(new Color(0.62, 0.38, 0.235)))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -1.0
  const ring = new Mesh(new CylinderGeometry(60, 60, 7, 24, 1, true), flat(new Color(0.095, 0.075, 0.058), BackSide))
  ring.position.y = 2.5
  scene.add(ground, ring)
  const generator = new PMREMGenerator(renderer)
  try {
    return generator.fromScene(scene, 0, 0.1, 200)
  } finally {
    generator.dispose()
    release(scene)
  }
}

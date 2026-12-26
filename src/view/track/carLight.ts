import {
  BackSide, CylinderGeometry, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type Texture, Vector3, type WebGLRenderer,
  type WebGLRenderTarget, CircleGeometry, SphereGeometry,
} from 'three'
import type { Quality } from '../../shared/view'
import { release } from '../render/release'
import { LAMP_COLOUR } from '../shading/common'
import { type Pole, poleStrength, strongestPoles } from './poles'
import { createSkyMaterial } from './surfaces'

/** The car stands right under a pole. At full strength its paint and rubber wash out, the way a photo of it would. */
const HELD_BACK = 0.55
/** Metres the strongest light stands to the side of its pole. Dead on, a sharp sliver of light lands on the front left tire and looks like paint. */
const KEY_SHIFT = new Vector3(0, 0, 1.1)

/** The three nearest poles as real lights on the car. The baked track doesn't see these. */
export class CarLight {
  readonly group = new Group()
  /** Toward each of the three poles, strongest first. */
  readonly directions: Vector3[]
  /** The part of all the light here that each pole gives. */
  readonly shares: number[]
  readonly keyStrength: number
  private readonly key: DirectionalLight

  constructor(poles: readonly Pole[], at: Vector3, quality: Quality) {
    const near = strongestPoles(poles, at, 3)
    const total = poles.reduce((sum, pole) => sum + poleStrength(pole, at), 0)
    this.directions = near.map((pole) => pole.position.clone().sub(at).normalize())
    this.shares = near.map((pole) => (poleStrength(pole, at) / total) * 0.95)
    this.keyStrength = total * 0.7
    const lights = near.map((pole, i) => {
      const light = new DirectionalLight(LAMP_COLOUR, poleStrength(pole, at) * Math.PI * HELD_BACK)
      light.target.position.copy(at)
      light.position.copy(at).addScaledVector(this.directions[i]!, 12)
      this.group.add(light, light.target)
      return light
    })
    this.key = lights[0]!
    this.key.position.add(KEY_SHIFT)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024)
    Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 6, far: 18 })
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.012
    // The car stands still, so its shadow on itself is drawn once.
    this.key.shadow.autoUpdate = false
    this.key.shadow.needsUpdate = true
  }

  refreshShadow(): void {
    this.key.shadow.needsUpdate = true
  }

  dispose(): void {
    this.key.shadow.dispose()
    this.group.removeFromParent()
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
  const target = generator.fromScene(scene, 0, 0.1, 200)
  generator.dispose()
  release(scene)
  return target
}

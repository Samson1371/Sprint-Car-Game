import type { Group, MeshStandardMaterial, Object3D, Texture, Vector3 } from 'three'
import type { Quality, SchemeId } from '../../shared/view'
import { isMesh, loadModel, loadTexture } from '../render/assets'
import { loadTogether } from '../render/release'
import { type CarLook, type CarTextures, createBodyMaterial, createCarLook, createTireMaterial } from './carMaterial'

const SCHEMES: readonly SchemeId[] = [0, 1, 2]

/** The car at one quality level. The same car is moved between the garage and the track. */
export class CarModel {
  private constructor(
    readonly root: Group,
    private readonly body: MeshStandardMaterial,
    private readonly rubber: MeshStandardMaterial,
    private readonly look: CarLook,
    private readonly liveries: readonly Texture[],
  ) {}

  static async load(quality: Quality, textures: CarTextures): Promise<CarModel> {
    const suffix = quality === 'high' ? '' : '-low'
    const [model, ...liveries] = await loadTogether([
      loadModel(`car${suffix}`),
      ...SCHEMES.map((id) => loadTexture(`livery-${id}`, { colour: true, anisotropy: 8 })),
    ])
    const look = createCarLook()
    const body = createBodyMaterial(liveries[0]!, textures, look, quality)
    const rubber = createTireMaterial(textures, look)
    model.traverse((object) => {
      if (!isMesh(object)) return
      const { geometry } = object
      // three.js would tint the paint with a vertex colour, so give the surface data its own name.
      const surface = geometry.getAttribute('color')
      geometry.deleteAttribute('color')
      geometry.setAttribute('surface', surface)
      ;(object.material as MeshStandardMaterial).dispose()
      object.material = object.name.startsWith('tire') ? rubber : body
      object.castShadow = true
      object.receiveShadow = true
    })
    return new CarModel(model, body, rubber, look, liveries)
  }

  part(name: string): Object3D {
    const found = this.root.getObjectByName(name)
    if (!found) throw new Error(`The car has no part named "${name}"`)
    return found
  }

  setScheme(scheme: SchemeId): void {
    this.body.map = this.liveries[scheme]!
  }

  /** 0 is washed, 1 is caked. */
  setMud(amount: number): void {
    this.look.uMud.value = amount
  }

  /** Which way is up out of the ground here, so the tires flatten against a banked turn too. */
  setGround(up: Vector3): void {
    this.look.uGroundUp.value.copy(up)
  }

  /** Front wheels, in radians. Positive steers left. */
  setSteer(angle: number): void {
    this.part('wheel_fl').rotation.y = angle
    this.part('wheel_fr').rotation.y = angle
  }

  dispose(): void {
    this.root.traverse((object) => {
      if (isMesh(object)) object.geometry.dispose()
    })
    this.body.dispose()
    this.rubber.dispose()
    for (const livery of this.liveries) livery.dispose()
    this.root.removeFromParent()
  }
}

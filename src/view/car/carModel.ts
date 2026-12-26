import { Group, type MeshStandardMaterial, type Object3D, type Texture } from 'three'
import type { Quality, SchemeId } from '../../shared/view'
import { isMesh, loadModel, loadTexture } from '../render/assets'
import { createCarMaterial } from './carMaterial'

const SCHEMES: readonly SchemeId[] = [0, 1, 2]

/** The car at one quality level. The same car is moved between the garage and the track. */
export class CarModel {
  private constructor(
    readonly root: Group,
    private readonly material: ReturnType<typeof createCarMaterial>,
    private readonly liveries: readonly Texture[],
  ) {}

  static async load(quality: Quality, detail: Texture): Promise<CarModel> {
    const suffix = quality === 'high' ? '' : '-low'
    const [model, ...liveries] = await Promise.all([
      loadModel(`car${suffix}`),
      ...SCHEMES.map((id) => loadTexture(`livery-${id}${suffix}`, { colour: true, anisotropy: quality === 'high' ? 8 : 2 })),
    ])
    const material = createCarMaterial(liveries[0]!, detail)
    model.traverse((object) => {
      if (!isMesh(object)) return
      const { geometry } = object
      // three.js would tint the paint with a vertex colour, so give the surface data its own name.
      const surface = geometry.getAttribute('color')
      geometry.deleteAttribute('color')
      geometry.setAttribute('surface', surface)
      ;(object.material as MeshStandardMaterial).dispose()
      object.material = material
      object.castShadow = true
      object.receiveShadow = true
    })
    return new CarModel(model, material, liveries)
  }

  part(name: string): Object3D {
    const found = this.root.getObjectByName(name)
    if (!found) throw new Error(`The car has no part named "${name}"`)
    return found
  }

  setScheme(scheme: SchemeId): void {
    this.material.map = this.liveries[scheme]!
  }

  /** 0 is washed, 1 is caked. */
  setMud(amount: number): void {
    this.material.mud.value = amount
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
    this.material.dispose()
    for (const livery of this.liveries) livery.dispose()
    this.root.removeFromParent()
  }
}

import { CircleGeometry, Mesh, MeshBasicMaterial, type Object3D, type Quaternion, Vector3 } from 'three'
import type { BotFrame } from '../../shared/race'
import type { SchemeId } from '../../shared/view'
import type { CarModel } from '../car/carModel'

const SCHEMES: readonly SchemeId[] = [0, 1, 2, 3]

/** The other cars in a heat race, each in a paint the player's car isn't wearing. */
export class BotCars {
  private readonly cars: { model: CarModel; shade: Mesh }[] = []
  private readonly shadeShape = new CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(1.05, 1, 1.75)
  /** A soft patch under each car. The track's own shadow is drawn for the player's car alone. */
  private readonly shadeColour = new MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  private readonly up = new Vector3()

  constructor(
    private readonly like: CarModel,
    private readonly playerScheme: SchemeId,
  ) {}

  show(bots: readonly BotFrame[], scene: Object3D): void {
    const paints = SCHEMES.filter((scheme) => scheme !== this.playerScheme)
    // A copy takes the car as it stands for its resting shape, so take any damage off first.
    if (this.cars.length < bots.length) this.like.stand(0)
    while (this.cars.length < bots.length) {
      const model = this.like.copy(paints[this.cars.length % paints.length]!)
      model.setMud(0.55)
      this.cars.push({ model, shade: new Mesh(this.shadeShape, this.shadeColour) })
    }
    bots.forEach((bot, i) => {
      const { model, shade } = this.cars[i]!
      if (model.root.parent !== scene) scene.add(model.root, shade)
      model.stand(bot.steer)
      model.root.position.copy(bot.position as Vector3)
      model.root.quaternion.copy(bot.rotation as Quaternion)
      model.setGround(this.up.set(0, 1, 0).applyQuaternion(model.root.quaternion))
      model.roll(bot.roll)
      shade.position.copy(model.root.position).addScaledVector(this.up, 0.03)
      shade.quaternion.copy(model.root.quaternion)
    })
  }

  clear(): void {
    for (const { model, shade } of this.cars.splice(0)) {
      model.disposeCopy()
      shade.removeFromParent()
    }
  }

  dispose(): void {
    this.clear()
    this.shadeShape.dispose()
    this.shadeColour.dispose()
  }
}

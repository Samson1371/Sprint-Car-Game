import { type BufferAttribute, type BufferGeometry, CylinderGeometry, Group, type Material, Mesh, Scene, SphereGeometry, type Texture, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import type { CarFrame, PushRigFrame } from '../../shared/race'
import type { PushVehicle, Quality } from '../../shared/view'
import type { CarModel } from '../car/carModel'
import { Dirt } from '../race/dirt'
import { LampCover } from '../race/lampCover'
import { DRIVER_EYE } from '../race/raceCamera'
import { loadModel, loadTexture, meshNamed } from '../render/assets'
import { loadTogether, release } from '../render/release'
import { CarLight, trackReflections } from './carLight'
import { createBakedMaterial, createGlowMaterial } from '../shading/baked'
import { CarShadow } from '../shading/carShadow'
import { GroundHeight } from './course'
import { createGlare } from './glare'
import { carvePitGates, PitsVisual, removeBakedPickup } from './pits'
import { type Pole, readPoles } from './poles'
import { PushRigVisual } from './pushRig'
import { Roost } from './roost'
import { createClayMaterial, createFenceMaterial, createSkyMaterial, createSoilMaterial, createTreeMaterial } from './surfaces'
import { TrackLights } from './trackLights'
import type { FlagKind } from '../ui/raceFlag'

/** From the ground up to the middle of the car, where its light is worked out. */
const CAR_MIDDLE = 0.8
/** Front wheels turned to the right, against the slide. */
const COUNTER_STEER = -0.42

/** The oval at night, with the car caught sideways in turn one. */
export class TrackScene {
  readonly scene = new Scene()
  /** Where the car stands and how it is turned. Cameras are placed from this. */
  readonly spot = new Group()
  readonly ground: GroundHeight
  private readonly poles: Pole[]
  private readonly time = { value: 0 }
  private readonly shadow: CarShadow
  private readonly light: CarLight
  /** What the paint reflects on the car's mark, and out on a drive. */
  private reflections: Record<'mark' | 'drive', WebGLRenderTarget<Texture>>
  private readonly roost: Roost
  private readonly dirt: Dirt
  private readonly trackLights: TrackLights
  private readonly pitsVisual: PitsVisual
  private readonly pushRig: PushRigVisual
  /** The baked wall and fence, with the pit gates shut and open. */
  private readonly gates: { geometry: BufferGeometry; shut: BufferAttribute | null; open: BufferAttribute | null }[]
  private readonly cover = new LampCover()
  private readonly middle = new Vector3()

  private constructor(
    renderer: WebGLRenderer,
    track: Group,
    private readonly textures: Record<'light' | 'clay' | 'clods' | 'groove' | 'detail' | 'grass' | 'world' | 'fence' | 'trees' | 'sky', Texture>,
    quality: Quality,
  ) {
    this.poles = readPoles(track)
    this.ground = new GroundHeight(['ground_out', 'ground', 'clay'].map((name) => meshNamed(track, name)))
    const mark = track.getObjectByName('spot_car')
    const travelMark = track.getObjectByName('spot_travel')
    if (!mark || !travelMark) throw new Error('The track model has no mark for the car')
    this.spot.position.copy(mark.position)
    this.spot.quaternion.copy(mark.quaternion)
    this.spot.updateMatrixWorld(true)
    const travel = travelMark.position.clone().sub(mark.position).normalize()

    this.shadow = new CarShadow(quality === 'high' ? 1024 : 512)
    this.light = new CarLight(this.poles, quality)
    this.light.pose(this.above(this.spot.position))
    this.reflections = this.reflect(renderer)
    this.scene.environmentIntensity = 1.3

    const dress = (name: string, material: Material, order = 0): void => {
      const mesh = meshNamed(track, name)
      ;(mesh.material as Material).dispose()
      mesh.material = material
      mesh.renderOrder = order
      mesh.matrixAutoUpdate = false
    }
    // Open the two backstretch pit gates through the baked concrete wall and catch fence.
    removeBakedPickup(meshNamed(track, 'props'))
    this.gates = ['props', 'fence'].map((name) => {
      const mesh = meshNamed(track, name)
      const shut = mesh.geometry.index
      carvePitGates(mesh)
      return { geometry: mesh.geometry, shut, open: mesh.geometry.index }
    })

    const soil = createSoilMaterial(textures, this.shadow.uniforms)
    // Big, near things first, so the graphics card can skip what they hide.
    dress('props', createBakedMaterial(textures.world, 0.72), -3)
    const people = createBakedMaterial(textures.world, 0.5, this.time)
    dress('crowd', people, -3)
    dress('crowd_more', people, -3)
    // Half the crowd still fills the stand.
    if (quality === 'low') meshNamed(track, 'crowd_more').removeFromParent()
    dress('clay', createClayMaterial(textures, this.poles, this.shadow.uniforms, quality), -2)
    dress('ground', soil, -1)
    dress('ground_out', soil, -1)
    dress('glow', createGlowMaterial(textures.world), -1)
    dress('fence', createFenceMaterial(textures.fence), 4)

    const sky = new Mesh(new SphereGeometry(1, 24, 12), createSkyMaterial(textures.sky))
    sky.frustumCulled = false
    sky.renderOrder = 1
    const trees = new Mesh(new CylinderGeometry(118, 118, 15, 48, 1, true), createTreeMaterial(textures.trees))
    trees.position.y = 6.2
    trees.renderOrder = 2
    const airLight = { key: this.light.directions[0]!, strength: this.light.air }
    this.roost = new Roost(this.spot, travel, airLight, quality)
    this.dirt = new Dirt(airLight, quality)
    this.trackLights = new TrackLights(this.poles)
    this.pitsVisual = new PitsVisual(this.ground)
    this.pushRig = new PushRigVisual(this.ground)
    this.scene.add(
      track,
      sky,
      trees,
      createGlare(this.poles, quality, this.cover.uniforms),
      this.light.group,
      this.roost.group,
      this.dirt.group,
      this.trackLights.group,
      this.pitsVisual.group,
      this.pushRig.group,
      this.spot,
    )
  }

  static async load(renderer: WebGLRenderer, quality: Quality, shared: { detail: Texture }): Promise<TrackScene> {
    const low = quality === 'low'
    const suffix = low ? '-low' : ''
    const [track, light, clay, clods, groove, grass, world, fence, trees, sky] = await loadTogether([
      loadModel('track'),
      loadTexture(`track-light${suffix}`),
      loadTexture('clay', { repeat: true, anisotropy: low ? 4 : 12 }),
      loadTexture('clods', { repeat: true, anisotropy: low ? 4 : 12 }),
      loadTexture('groove', { repeat: true, anisotropy: low ? 4 : 12 }),
      loadTexture('grass', { colour: true, repeat: true, anisotropy: low ? 2 : 8 }),
      loadTexture(`world${suffix}`, { colour: true, anisotropy: low ? 2 : 8 }),
      loadTexture('fence', { repeat: true, anisotropy: low ? 2 : 8 }),
      loadTexture('trees', { colour: true, repeat: true }),
      loadTexture('sky', { repeat: true }),
    ])
    return new TrackScene(renderer, track, { light, clay, clods, groove, grass, world, fence, trees, sky, detail: shared.detail }, quality)
  }

  /** Puts the car on its mark, sideways, with its shadows drawn. */
  takeCar(renderer: WebGLRenderer, car: CarModel): void {
    car.root.position.copy(this.spot.position)
    car.root.quaternion.copy(this.spot.quaternion)
    car.setGround(new Vector3(0, 1, 0).applyQuaternion(this.spot.quaternion))
    car.stand(COUNTER_STEER)
    car.setMud(0.55)
    this.scene.add(car.root)
    this.scene.environment = this.reflections.mark.texture
    this.light.pose(this.above(this.spot.position))
    this.shadow.draw(renderer, car.root, this.light.directions, this.light.shares)
    this.roost.group.visible = true
    this.dirt.clear()
    this.pushRig.update(null, 'truck', 0)
  }

  /** The player's drive begins, or the car has jumped: everything about it is drawn fresh. */
  startDrive(renderer: WebGLRenderer, car: CarModel, frame: Readonly<CarFrame>, wreck?: Readonly<import('../../shared/race').WreckFrame>): void {
    this.roost.group.visible = false
    this.dirt.clear()
    car.setMud(0.55)
    this.scene.add(car.root)
    this.scene.environment = this.reflections.drive.texture
    car.follow(frame, wreck)
    this.light.follow(this.above(car.root.position))
    this.shadow.draw(renderer, car.root, this.light.directions, this.light.shares)
  }

  drive(renderer: WebGLRenderer, car: CarModel, frame: Readonly<CarFrame>, dt: number, wreck?: Readonly<import('../../shared/race').WreckFrame>): void {
    car.follow(frame, wreck)
    this.light.follow(this.above(car.root.position))
    this.shadow.follow(renderer, car.root, this.light.directions, this.light.shares)
    this.dirt.update(frame, dt)
  }

  updatePitVisuals(rig: Readonly<PushRigFrame> | null, vehicle: PushVehicle, inPits: boolean, dt: number, wreck?: Readonly<import('../../shared/race').WreckFrame>): void {
    this.pushRig.update(rig, vehicle, dt, wreck)
    this.pitsVisual.update(dt, inPits)
  }

  /** What the car hides from its driver. Once for each car, and again after the graphics card has been lost. */
  measureCover(renderer: WebGLRenderer, car: CarModel): void {
    this.cover.draw(renderer, car.root, DRIVER_EYE)
  }

  /** Call for every picture: the car the driver looks out of, or null when the camera is outside it. */
  lookOutOf(car: CarModel | null): void {
    this.cover.from(car?.root ?? null)
  }

  /** After the graphics card has been lost. The car's shadows are drawn when it is put back on its mark. */
  redraw(renderer: WebGLRenderer): void {
    for (const target of Object.values(this.reflections)) target.dispose()
    this.reflections = this.reflect(renderer)
  }

  private reflect(renderer: WebGLRenderer): Record<'mark' | 'drive', WebGLRenderTarget<Texture>> {
    const from = (at: Vector3): WebGLRenderTarget<Texture> => trackReflections(renderer, this.poles, at, this.textures.sky)
    // On a drive the lamps are seen from the middle of the oval: all round the car, each on its true side of the track.
    const reflections = { mark: from(this.above(this.spot.position)), drive: from(new Vector3(0, CAR_MIDDLE, 0)) }
    this.scene.environment = reflections.mark.texture
    return reflections
  }

  private above(ground: Vector3): Vector3 {
    return this.middle.copy(ground).setY(ground.y + CAR_MIDDLE)
  }

  /** The pit gates are shut in a heat race, as the wall is solid there. */
  setPitGates(open: boolean): void {
    for (const gate of this.gates) {
      const index = open ? gate.open : gate.shut
      if (gate.geometry.index !== index) gate.geometry.setIndex(index)
    }
  }

  setFlag(flag: FlagKind, flash: boolean, dt: number): void {
    this.trackLights.update(flag, flash, dt)
  }

  update(dt: number): void {
    this.time.value += dt
    this.roost.update(dt)
  }

  dispose(): void {
    release(this.scene)
    this.shadow.dispose()
    this.light.dispose()
    this.trackLights.dispose()
    this.pitsVisual.dispose()
    this.cover.dispose()
    for (const target of Object.values(this.reflections)) target.dispose()
    const { detail: _shared, ...own } = this.textures
    for (const texture of Object.values(own)) texture.dispose()
  }
}

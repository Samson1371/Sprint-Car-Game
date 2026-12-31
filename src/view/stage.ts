import type { PerspectiveCamera, Texture, WebGLRenderer } from 'three'
import type { RaceFrame } from '../shared/race'
import type { AppState, InputFrame, Quality, SchemeId } from '../shared/view'
import { CarModel } from './car/carModel'
import { BotCars } from './race/botCars'
import { GarageScene } from './garage/garageScene'
import { RaceCamera } from './race/raceCamera'
import { loadTexture } from './render/assets'
import type { Picture } from './render/picture'
import { loadTogether } from './render/release'
import { SHOTS, type ShotId, aim } from './track/shots'
import { TrackScene } from './track/trackScene'

/** Seconds of spray thrown before the first picture, so the dirt is already in the air. */
const HEAD_START = 6

/** Everything in 3D at one quality level: the track, the garage and the car that moves between them. */
export class Stage {
  private place: 'track' | 'garage' | 'race' | null = null
  private scheme: SchemeId | null = null
  private time = 0
  private bots: BotCars | null = null
  private readonly raceCamera: RaceCamera

  private constructor(
    readonly quality: Quality,
    private readonly car: CarModel,
    private readonly track: TrackScene,
    private readonly garage: GarageScene,
    private readonly shared: readonly Texture[],
  ) {
    this.raceCamera = new RaceCamera(track.ground)
  }

  static async load(renderer: WebGLRenderer, quality: Quality): Promise<Stage> {
    const low = quality === 'low'
    const tiling = { repeat: true, anisotropy: low ? 2 : 8 }
    const shared = await loadTogether([
      loadTexture('detail', tiling),
      loadTexture('thrown', tiling),
      loadTexture('mud', tiling),
      loadTexture('metal', tiling),
      loadTexture(low ? 'tire-low' : 'tire', { repeat: true, anisotropy: low ? 4 : 12 }),
      loadTexture('tire-name', { repeat: true, anisotropy: 4 }),
    ])
    const [detail, thrown, mud, metal, tire, tireName] = shared
    const [car, track, garage] = await loadTogether([
      CarModel.load(quality, { detail, thrown, mud, metal, tire, tireName }),
      TrackScene.load(renderer, quality, { detail }),
      GarageScene.load(quality, detail),
    ]).catch((error: unknown) => {
      for (const texture of shared) texture.dispose()
      throw error
    })
    track.update(HEAD_START)
    return new Stage(quality, car, track, garage, shared)
  }

  /** Draws both places once out of sight, so the graphics card builds every shader before the player can ask for it. */
  warmUp(picture: Picture, camera: PerspectiveCamera, state: Readonly<AppState>): void {
    this.setScheme(state.scheme)
    this.track.measureCover(picture.renderer, this.car)
    for (const place of ['garage', 'track'] as const) {
      this.moveCar(picture.renderer, place)
      this.aimAt(camera, place === 'garage' ? 'garage' : 'turn')
      picture.draw(this[place].scene, camera)
    }
  }

  draw(picture: Picture, camera: PerspectiveCamera, state: Readonly<AppState>, input: Readonly<InputFrame>, dt: number, race: Readonly<RaceFrame> | null, flag?: Readonly<{ flag: 'green' | 'yellow' | 'red' | 'white' | 'checkered'; flash: boolean }>): void {
    this.time += dt
    this.setScheme(state.scheme)
    // The trailer keeps the drive waiting, but it is the trailer that is drawn.
    if (race && state.screen !== 'garage') {
      this.drawRace(picture, camera, state, dt, race, flag)
      return
    }
    if (state.screen === 'garage') {
      if (this.place !== 'garage') this.garage.orbit.reset()
      this.moveCar(picture.renderer, 'garage')
      this.garage.orbit.update(input, dt)
      this.aimAt(camera, 'garage')
      picture.draw(this.garage.scene, camera)
      return
    }
    this.clearBots()
    this.track.setPitGates(true)
    this.moveCar(picture.renderer, 'track')
    this.track.lookOutOf(null)
    this.track.setFlag('green', false, dt)
    this.track.update(dt)
    this.aimAt(camera, state.screen === 'track' ? state.camera : state.screen === 'settings' ? 'settings' : 'menu')
    picture.draw(this.track.scene, camera)
  }

  private drawRace(picture: Picture, camera: PerspectiveCamera, state: Readonly<AppState>, dt: number, race: Readonly<RaceFrame>, flag?: Readonly<{ flag: 'green' | 'yellow' | 'red' | 'white' | 'checkered'; flash: boolean }>): void {
    // On the pause screen the race is a still picture.
    const step = state.screen === 'race' ? dt : 0
    let jumped = this.place !== 'race'
    for (const event of race.events) {
      if (event.type === 'reset') jumped = true
      else if (event.type === 'hit') this.raceCamera.hit(event.speed)
    }
    this.track.setPitGates(!race.heat)
    // A new drive or another paint starts the other cars afresh.
    if (jumped || !race.heat) this.clearBots()
    if (race.heat) (this.bots ??= new BotCars(this.car, state.scheme)).show(race.heat.bots, this.track.scene)
    if (jumped) {
      this.raceCamera.cut()
      this.track.startDrive(picture.renderer, this.car, race.car, race.wreck)
      this.place = 'race'
    } else if (step > 0) this.track.drive(picture.renderer, this.car, race.car, step, race.wreck)
    const inPits = race.pit.phase === 'pits' || race.pit.phase === 'parked'
    this.track.updatePitVisuals(race.pit.pushRig, state.settings.pushVehicle, inPits, step, race.wreck)
    this.track.setFlag(flag?.flag ?? 'green', flag?.flash ?? false, step)
    this.track.update(step)
    const lifted = race.pit.phase === 'pushing' || (race.wreck && race.wreck.kind !== 'none')
    this.raceCamera.update(camera, state.raceCamera, race.car, step, lifted, race.wreck?.kind === 'flipped')
    this.track.lookOutOf(state.raceCamera === 'helmet' ? this.car : null)
    picture.draw(this.track.scene, camera)
  }

  /** The graphics card came back empty. Pictures and shapes return by themselves, but anything drawn once has to be drawn again. */
  redraw(renderer: WebGLRenderer): void {
    this.track.redraw(renderer)
    this.track.measureCover(renderer, this.car)
    this.garage.redraw()
    this.place = null
  }

  private clearBots(): void {
    this.bots?.dispose()
    this.bots = null
  }

  dispose(): void {
    this.clearBots()
    this.car.dispose()
    this.track.dispose()
    this.garage.dispose()
    for (const texture of this.shared) texture.dispose()
  }

  private aimAt(camera: PerspectiveCamera, shot: ShotId | 'garage'): void {
    if (shot === 'garage') this.garage.orbit.place(camera)
    else aim(camera, SHOTS[shot], this.track.spot, this.time)
  }

  private setScheme(scheme: SchemeId): void {
    if (scheme === this.scheme) return
    this.car.setScheme(scheme)
    this.scheme = scheme
  }

  private moveCar(renderer: WebGLRenderer, place: 'track' | 'garage'): void {
    if (place === this.place) return
    this[place].takeCar(renderer, this.car)
    this.place = place
  }
}

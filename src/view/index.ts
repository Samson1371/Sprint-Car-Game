import { PerspectiveCamera } from 'three'
import type { RaceFrame } from '../shared/race'
import type { AppState, InputFrame, Intent, View } from '../shared/view'
import { Sound } from './audio/sound'
import { Picture } from './render/picture'
import { StageSwitch } from './stageSwitch'
import { Overlay } from './ui/overlay'

const NO_INPUT: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' }

/** Everything seen and heard. Resolves once the first picture is on screen. */
export async function createView(host: HTMLElement, state: Readonly<AppState>, send: (intent: Intent) => void): Promise<View> {
  const overlay = new Overlay(host, state.buildId, send)
  overlay.setCard('loading')
  let picture: Picture
  try {
    picture = new Picture(host)
  } catch (error) {
    overlay.setCard('no-graphics')
    throw error
  }
  const camera = new PerspectiveCamera()
  let stages: StageSwitch | undefined
  let starting = true
  picture.onLost = () => {
    send({ type: 'goto', screen: 'pause' })
    overlay.setCard('lost')
  }
  picture.onRestored = () => {
    stages?.stage.redraw(picture.renderer)
    overlay.setCard(starting ? 'loading' : null)
  }
  let stagePromise: Promise<StageSwitch> | undefined
  try {
    picture.resize(host.clientWidth, host.clientHeight)
    stagePromise = StageSwitch.start(picture, camera, state, send).then((stage) => {
      stages = stage
      return stage
    })
    ;[stages] = await Promise.all([stagePromise, overlay.ready()])
  } catch (error) {
    overlay.setCard('no-files')
    // The font load can fail while stage creation is still using the renderer.
    // Dispose its eventual result before releasing that renderer.
    if (stagePromise) void stagePromise.then((stage) => stage.dispose(), () => {}).finally(() => picture.dispose())
    else picture.dispose()
    throw error
  }
  const sound = new Sound()
  const activeStages = stages

  let drawn = activeStages.stage.quality
  const draw = (current: Readonly<AppState>, input: Readonly<InputFrame>, dt: number, race: Readonly<RaceFrame> | null): void => {
    sound.update(current.settings.volume, current.screen === 'race' && !picture.lost ? race : null)
    activeStages.update(current)
    overlay.setNotes({ quality: activeStages.note, volume: sound.failed ? 'Some of the sound didn’t load.' : '' })
    const flag = overlay.update(current, input, race, dt)
    if (picture.lost) return
    activeStages.stage.draw(picture, camera, current, input, dt, race, flag)
    drawn = activeStages.stage.quality
  }
  // If High would not download, the app has been told so since `state` was handed over.
  try {
    draw({ ...state, settings: { ...state.settings, quality: activeStages.stage.quality } }, NO_INPUT, 0, null)
    starting = false
    if (!picture.lost) overlay.setCard(null)
  } catch (error) {
    sound.dispose()
    activeStages.dispose()
    picture.dispose()
    overlay.setCard('no-files')
    throw error
  }

  return {
    draw,
    resize: (width, height) => picture.resize(width, height),
    unlockAudio: () => sound.unlock(),
    tearOff: () => overlay.tearOff(),
    stats: () => ({ ...picture.stats(), quality: drawn }),
    dispose() {
      sound.dispose()
      overlay.dispose()
      activeStages.dispose()
      picture.dispose()
    },
  }
}
